import { extname } from 'node:path';

const LISIBLES = new Set(['.pdf', '.docx', '.pptx', '.xlsx', '.xlsm', '.odp', '.rtf', '.txt', '.html', '.md', '.png', '.jpg', '.jpeg', '.svg']);

export function slug(texte) {
  return texte
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function estIgnore(nom) {
  return /^Icon_/.test(nom) || /^\.DS_Store/.test(nom) || nom.startsWith('~$')
    || nom.toLowerCase() === 'desktop.ini' || nom === '_old';
}

export function estExclu(chemin, termes) {
  const bas = chemin.normalize('NFC').toLowerCase();
  return termes.some((t) => bas.includes(t.normalize('NFC').toLowerCase()));
}

export function estLisible(nom) {
  return LISIBLES.has(extname(nom).toLowerCase());
}

export function estDoublon(nom, voisins) {
  const m = nom.match(/^(.*)\(\d+\)(\.[^.]+)?$/);
  if (!m) return false;
  return voisins.includes(`${m[1].trimEnd()}${m[2] ?? ''}`);
}

export function titreDepuisNom(nom) {
  const ext = extname(nom);
  const base = /^\.[a-z][a-z0-9]{0,7}$/i.test(ext) ? nom.slice(0, -ext.length) : nom;
  return base.replace(/ _ /g, ' : ').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
}
