import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import JSZip from 'jszip';

const ENTITES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', agrave: 'à', acirc: 'â', ccedil: 'ç',
  icirc: 'î', iuml: 'ï', ocirc: 'ô', ugrave: 'ù', ucirc: 'û', uuml: 'ü',
  Eacute: 'É', Egrave: 'È', Agrave: 'À', Ccedil: 'Ç',
  rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»',
  hellip: '…', ndash: '–', mdash: '—', oelig: 'œ', euro: '€',
};
const decoder = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] !== '#') return ENTITES[e] ?? ENTITES[e.toLowerCase()] ?? m;
  const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  try { return String.fromCodePoint(n); } catch { return m; }
});

/** Texte des balises `balise` (ex. w:t), un paragraphe par ligne, balises d'un paragraphe séparées par une espace. */
function texteXml(xml, balise, fin) {
  const re = new RegExp(`<${balise}(?:\\s[^>]*)?>([^<]*)</${balise}>`, 'g');
  return xml.split(fin)
    .map((p) => [...p.matchAll(re)].map((m) => m[1]).join(' ').trim())
    .filter(Boolean)
    .map(decoder)
    .join('\n');
}

const lireZip = (chemin) => JSZip.loadAsync(readFileSync(chemin));
const lireEntree = (zip, nom) => zip.file(nom).async('string');

async function docx(chemin) {
  const zip = await lireZip(chemin);
  return texteXml(await lireEntree(zip, 'word/document.xml'), 'w:t', '</w:p>');
}

async function pptx(chemin) {
  const zip = await lireZip(chemin);
  const diapos = Object.keys(zip.files)
    .map((nom) => ({ nom, n: /^ppt\/slides\/slide(\d+)\.xml$/.exec(nom)?.[1] }))
    .filter((d) => d.n)
    .sort((a, b) => a.n - b.n);
  const blocs = [];
  for (const { nom, n } of diapos) {
    blocs.push(`--- diapo ${Number(n)} ---`, texteXml(await lireEntree(zip, nom), 'a:t', '</a:p>'));
    const rels = zip.file(`ppt/slides/_rels/slide${n}.xml.rels`);
    const cible = rels && /Target="[^"]*\/(notesSlide\d+\.xml)"/.exec(await rels.async('string'))?.[1];
    const notes = cible && zip.file(`ppt/notesSlides/${cible}`);
    const texte = notes && texteXml(await notes.async('string'), 'a:t', '</a:p>');
    if (texte) blocs.push(`[notes] ${texte}`);
  }
  return blocs.filter(Boolean).join('\n');
}

async function xlsx(chemin) {
  const zip = await lireZip(chemin);
  if (!zip.file('xl/sharedStrings.xml')) return '';
  return texteXml(await lireEntree(zip, 'xl/sharedStrings.xml'), 't', '</si>');
}

function html(chemin) {
  const brut = readFileSync(chemin, 'utf8')
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ');
  return decoder(brut).replace(/\s+/g, ' ').trim();
}

const GROUPES_IGNORES = /^\{(?:\\\*|\\(?:fonttbl|colortbl|stylesheet|info)(?![a-z]))/;

function retirerGroupes(rtf) {
  let sortie = '';
  for (let i = 0; i < rtf.length; i++) {
    if (rtf[i] === '{' && GROUPES_IGNORES.test(rtf.slice(i, i + 16))) {
      for (let prof = 0; i < rtf.length; i++) {
        if (rtf[i] === '\\') i++;
        else if (rtf[i] === '{') prof++;
        else if (rtf[i] === '}' && --prof === 0) break;
      }
    } else sortie += rtf[i];
  }
  return sortie;
}

function rtf(chemin) {
  const cp1252 = new TextDecoder('windows-1252');
  return retirerGroupes(readFileSync(chemin, 'latin1'))
    .replace(/\\u(-?\d+)(?:\?|\\'[0-9a-f]{2})?/gi, (_, n) => String.fromCharCode(Number(n) < 0 ? Number(n) + 65536 : Number(n)))
    .replace(/\\'([0-9a-f]{2})/gi, (_, h) => cp1252.decode(Uint8Array.of(parseInt(h, 16))))
    .replace(/\\(?:par|line)(?![a-z]) ?/g, '\n')
    .replace(/\\tab(?![a-z]) ?/g, ' ')
    .replace(/\\[a-z]+-?\d* ?/gi, '')
    .replace(/[{}]/g, '')
    .split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').trim();
}

const PAGES_MAX = 50;
const LOT = 5;

async function pdf(chemin, limite) {
  const { getDocumentProxy, extractText } = await import('unpdf');
  const buf = readFileSync(chemin);
  const doc = await getDocumentProxy(new Uint8Array(buf.buffer, buf.byteOffset, buf.length));
  try {
    const total = Math.min(doc.numPages, PAGES_MAX);
    let texte = '';
    for (let debut = 1; debut <= total && texte.length < limite; debut += LOT) {
      const pages = Array.from({ length: Math.min(LOT, total - debut + 1) }, (_, i) => debut + i);
      const { text } = await extractText(doc, { pages, mergePages: true });
      texte += `${text}\n`;
    }
    return texte.replace(/[ \t]+\n/g, '\n').trim();
  } finally {
    await (doc.destroy ?? doc.cleanup)?.call(doc);
  }
}

const LECTEURS = {
  '.pdf': pdf, '.docx': docx, '.pptx': pptx, '.xlsx': xlsx,
  '.html': html, '.htm': html, '.rtf': rtf,
  '.txt': (c) => readFileSync(c, 'utf8').trim(),
};

/** Texte d'un support, ou null si le format n'est pas pris en charge ou illisible. */
export async function extraire(chemin, { limite = 20000 } = {}) {
  const lecteur = LECTEURS[extname(chemin).toLowerCase()];
  if (!lecteur) return null;
  let texte;
  try {
    texte = await lecteur(chemin, limite);
  } catch (e) {
    if (process.env.DEBUG_EXTRAIRE) console.error(e);
    return null;
  }
  return texte.length > limite ? `${texte.slice(0, limite)}\n[… tronqué]` : texte;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [chemin, limite] = process.argv.slice(2);
  if (!chemin) {
    console.error('Usage : node scripts/inventaire/extraire.mjs "<fichier>" [limite]');
    process.exit(1);
  }
  const t = await extraire(chemin, Number(limite) > 0 ? { limite: Number(limite) } : {});
  console.log(t ?? '(format non lisible)');
}
