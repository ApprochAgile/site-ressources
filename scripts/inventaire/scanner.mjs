import { existsSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { lireTermesExclus } from '../controle.mjs';
import { slug, estIgnore, estExclu, estLisible, estDoublon, titreDepuisNom } from './regles.mjs';

const nfc = (s) => s.normalize('NFC');
const entreesTriees = (dir) => readdirSync(dir, { withFileTypes: true })
  .filter((e) => !e.isSymbolicLink())
  .map((e) => ({ e, nom: nfc(e.name) }))
  .sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || (a.e.name < b.e.name ? -1 : 1));
const FORMAT = /^[a-z][a-z0-9]{1,6}$/;

/** Fichiers retenus d'un dossier (récursif) ; `exclu` devient vrai si un élément exclu est rencontré. */
function collecter(dirAbs, dirRel, termes, etat) {
  const entrees = entreesTriees(dirAbs);
  const noms = entrees.map((x) => x.nom);
  const fichiers = [];
  for (const { e, nom } of entrees) {
    if (estIgnore(nom) || estDoublon(nom, noms)) continue;
    const rel = `${dirRel}/${nom}`;
    if (estExclu(rel, termes)) { etat.exclu = true; continue; }
    const abs = join(dirAbs, e.name);
    if (e.isDirectory()) fichiers.push(...collecter(abs, rel, termes, etat));
    else fichiers.push({ rel, nom, taille: statSync(abs).size });
  }
  return fichiers;
}

const plusGros = (liste) => liste.reduce((m, f) => (!m || f.taille > m.taille ? f : m), null);

export function scanner(racine, termes = []) {
  const ids = new Map();
  const sortie = [];
  for (const [section, type] of [['Docs', 'doc'], ['Outils et jeux', 'outil']]) {
    const dossier = join(racine, section);
    const entrees = entreesTriees(dossier);
    const noms = entrees.map((x) => x.nom);
    for (const { e, nom } of entrees) {
      if (estIgnore(nom) || estDoublon(nom, noms)) continue;
      const chemin = `${section}/${nom}`;
      if (estExclu(chemin, termes)) continue;
      const abs = join(dossier, e.name);
      const dossierRes = e.isDirectory();
      const etat = { exclu: false };
      const fichiers = dossierRes
        ? collecter(abs, chemin, termes, etat)
        : [{ rel: chemin, nom, taille: statSync(abs).size }];
      const lisibles = fichiers.filter((f) => estLisible(f.nom));
      const principal = dossierRes ? plusGros(lisibles) ?? plusGros(fichiers) : fichiers[0];
      const base = slug(dossierRes ? nom : titreDepuisNom(nom)) || 'sans-titre';
      const n = (ids.get(base) ?? 0) + 1;
      ids.set(base, n);
      sortie.push({
        id: n === 1 ? base : `${base}-${n}`,
        type,
        titre: dossierRes ? nom : titreDepuisNom(nom),
        chemin,
        nature: dossierRes ? 'dossier' : 'fichier',
        fichiers: fichiers.length,
        formats: [...new Set(fichiers.map((f) => extname(f.nom).slice(1).toLowerCase()).filter((x) => FORMAT.test(x)))].sort(),
        lisibles: lisibles.length,
        a_verifier: lisibles.length === 0,
        contient_exclu: etat.exclu,
        fichier_principal: principal ? principal.rel : null,
      });
    }
  }
  return sortie.sort((a, b) => (a.type === b.type ? 0 : a.type === 'doc' ? -1 : 1)
    || a.titre.localeCompare(b.titre, 'fr'));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const sansTermes = args.includes('--sans-termes');
  const [racine, sortieJson] = args.filter((a) => a !== '--sans-termes');
  const erreur = (m) => { console.error(m); process.exit(1); };
  if (!racine || !sortieJson) erreur('Usage : node scripts/inventaire/scanner.mjs <racine> <sortie.json> [--sans-termes]');
  for (const d of ['Docs', 'Outils et jeux']) {
    if (!existsSync(join(racine, d))) erreur(`Dossier introuvable : ${join(racine, d)}`);
  }
  const termes = lireTermesExclus({
    env: process.env,
    fichier: fileURLToPath(new URL('../../termes-exclus.txt', import.meta.url)),
  });
  if (!termes.length && !sansTermes) {
    erreur('Aucun terme exclu trouvé (termes-exclus.txt ou TERMES_EXCLUS). Relancer avec --sans-termes pour scanner sans exclusion.');
  }
  const res = scanner(racine, termes);
  mkdirSync(dirname(sortieJson), { recursive: true });
  writeFileSync(sortieJson, JSON.stringify(res, null, 2), 'utf8');
  const docs = res.filter((r) => r.type === 'doc').length;
  console.log(`✓ ${res.length} ressources (${docs} docs, ${res.length - docs} outils, `
    + `${res.filter((r) => r.a_verifier).length} à vérifier, ${res.filter((r) => r.contient_exclu).length} avec contenu exclu)`);
}
