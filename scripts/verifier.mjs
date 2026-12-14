import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { controlerFiche, controlerPage, lireTermesExclus } from './controle.mjs';

const RACINE = 'dist';
const FICHES = 'src/content/fiches';

function pagesHtml(dossier) {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (nom === 'pagefind') return [];
    if (statSync(chemin).isDirectory()) return pagesHtml(chemin);
    return nom.endsWith('.html') ? [chemin] : [];
  });
}

if (!existsSync(RACINE)) {
  console.error('✗ dist/ introuvable : lancer npm run build');
  process.exit(1);
}

const termes = lireTermesExclus({ env: process.env, fichier: 'termes-exclus.txt' });
if (termes.length === 0) {
  console.warn('⚠ aucun terme exclu configuré (TERMES_EXCLUS ou termes-exclus.txt)');
}

const base = process.env.BASE_PATH ?? '/';
const pages = pagesHtml(RACINE);
let erreurs = 0;
for (const page of pages) {
  for (const p of controlerPage(readFileSync(page, 'utf8'), termes, { base })) {
    console.error(`✗ ${page} : ${p}`);
    erreurs++;
  }
}

const NOM_FICHE = /^[a-z0-9-]+\.md$/;
for (const nom of readdirSync(FICHES)) {
  if (statSync(join(FICHES, nom)).isDirectory() || !NOM_FICHE.test(nom)) {
    console.error(`✗ nom de fiche invalide (attendu a-z, 0-9, tirets) : ${nom}`);
    erreurs++;
  }
}

const fiches = readdirSync(FICHES).filter((nom) => NOM_FICHE.test(nom));
for (const nom of fiches) {
  const id = nom.slice(0, -'.md'.length);
  const page = join(RACINE, 'fiches', id, 'index.html');
  if (!existsSync(page)) {
    console.error(`✗ ${page} : page de fiche absente`);
    erreurs++;
    continue;
  }
  const markdown = readFileSync(join(FICHES, nom), 'utf8');
  for (const p of controlerFiche(markdown, readFileSync(page, 'utf8'))) {
    console.error(`✗ ${page} : ${p}`);
    erreurs++;
  }
}

if (pages.length === 0) {
  console.error('✗ aucune page trouvée dans dist/ : lancer npm run build');
  process.exit(1);
}
if (erreurs > 0) process.exit(1);
console.log(`✓ ${pages.length} pages et ${fiches.length} fiches contrôlées, aucun problème`);
