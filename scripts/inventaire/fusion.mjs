import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

// Copie de src/lib/categories.ts (un .mjs ne peut pas importer du .ts) ; un test vérifie l'égalité.
export const IDS_CATEGORIES = [
  'retrospective', 'ice-breaker', 'serious-game', 'ideation',
  'produit', 'equipe', 'facilitation', 'methodes',
];

const COLONNES = ['id', 'type', 'titre', 'categories', 'badge', 'a_verifier', 'fichiers', 'formats', 'drive', 'chemin', 'remarques'];
const EXT_GOOGLE = /\.(gdoc|gsheet|gslides)$/i;

const norm = (s) => s.normalize('NFC').trim();

const AMBIGU = Symbol('ambigu');

// Retourne { url, ambigu }.
function trouverLien(index, cle) {
  if (!cle) return { url: '', ambigu: false };
  const k = norm(cle);
  const entree = index.get(k) ?? index.get(k.replace(EXT_GOOGLE, ''));
  if (entree === AMBIGU) return { url: '', ambigu: true };
  return { url: entree?.url ?? '', ambigu: false };
}

export function fusionner(scan, drive, classement = {}) {
  const index = new Map();
  for (const [k, v] of Object.entries(drive)) {
    const n = norm(k);
    index.set(n, index.has(n) ? AMBIGU : v);
  }
  return scan.map((r) => {
    const c = classement[r.id] ?? {};
    const remarques = [];
    let lien = '';
    if (r.contient_exclu && !r.fichier_principal) {
      remarques.push('fichier principal absent (contenu exclu)');
    } else {
      const res = trouverLien(index, r.contient_exclu ? r.fichier_principal : r.chemin);
      lien = res.url;
      if (res.ambigu) remarques.push('lien Drive ambigu');
      else if (!lien) remarques.push('lien Drive introuvable');
    }
    const categories = c.categories ?? [];
    for (const x of categories) if (!IDS_CATEGORIES.includes(x)) remarques.push(`catégorie inconnue : ${x}`);
    if (c.remarques) remarques.push(c.remarques);
    return {
      id: r.id,
      type: r.type,
      titre: c.titre ?? r.titre,
      categories,
      badge: c.badge ?? '',
      a_verifier: r.a_verifier,
      fichiers: r.fichiers,
      formats: r.formats,
      drive: lien,
      chemin: r.chemin,
      remarques: remarques.join(' ; '),
      classee: Boolean(classement[r.id]),
    };
  });
}

function cellule(v) {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function versCsv(rows) {
  const lignes = rows.map((r) => COLONNES.map((col) => {
    if (col === 'categories' || col === 'formats') return cellule(r[col].join(', '));
    if (col === 'a_verifier') return r.a_verifier ? 'oui' : '';
    return cellule(r[col]);
  }).join(';'));
  return '﻿' + [COLONNES.join(';'), ...lignes].join('\r\n') + '\r\n';
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [fScan, fDrive, fClassement, fSortie] = process.argv.slice(2);
  if (!fScan || !fDrive || !fSortie) {
    console.error('Usage : node scripts/inventaire/fusion.mjs <scan.json> <drive.json> <classement.json> <sortie.csv>');
    process.exit(1);
  }
  const lire = (f) => {
    try {
      return JSON.parse(readFileSync(f, 'utf8'));
    } catch (e) {
      console.error(`Lecture impossible de ${f} : ${e.message}`);
      process.exit(1);
    }
  };
  const classement = fClassement && existsSync(fClassement) ? lire(fClassement) : {};
  if (classement === null || typeof classement !== 'object' || Array.isArray(classement)) {
    console.error(`${fClassement} doit contenir un objet JSON`);
    process.exit(1);
  }
  const rows = fusionner(lire(fScan), lire(fDrive), classement);
  mkdirSync(dirname(fSortie), { recursive: true });
  writeFileSync(fSortie, versCsv(rows), 'utf8');
  const avec = rows.filter((r) => r.drive).length;
  console.log(`✓ ${rows.length} lignes, ${avec} avec lien Drive, ${rows.length - avec} sans lien, ${rows.filter((r) => r.classee).length} classées`);
}
