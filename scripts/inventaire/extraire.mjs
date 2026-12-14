import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import JSZip from 'jszip';

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decoder = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => {
  if (e[0] !== '#') return ENTITES[e.toLowerCase()];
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

function rtf(chemin) {
  return readFileSync(chemin, 'latin1')
    .replace(/\\[a-z]+-?\d* ?/gi, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function pdf(chemin) {
  const { getDocumentProxy, extractText } = await import('unpdf');
  const doc = await getDocumentProxy(new Uint8Array(readFileSync(chemin)));
  const { text } = await extractText(doc, { mergePages: true });
  return text.replace(/[ \t]+\n/g, '\n').trim();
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
    texte = await lecteur(chemin);
  } catch {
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
  const t = await extraire(chemin, limite ? { limite: Number(limite) } : {});
  console.log(t ?? '(format non lisible)');
}
