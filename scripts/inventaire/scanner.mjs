import { readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { lireTermesExclus } from '../controle.mjs';
import { slug, estIgnore, estExclu, estLisible, estDoublon, titreDepuisNom } from './regles.mjs';

const trier = (noms) => [...noms].sort((a, b) => a.localeCompare(b, 'fr'));

/** Fichiers retenus d'un dossier (récursif) ; `exclu` devient vrai si un élément exclu est rencontré. */
function collecter(dirAbs, dirRel, termes, etat) {
  const entrees = readdirSync(dirAbs, { withFileTypes: true });
  const noms = entrees.map((e) => e.name);
  const fichiers = [];
  for (const e of entrees) {
    if (estIgnore(e.name) || estDoublon(e.name, noms)) continue;
    const rel = `${dirRel}/${e.name}`;
    if (estExclu(rel, termes)) { etat.exclu = true; continue; }
    const abs = join(dirAbs, e.name);
    if (e.isDirectory()) fichiers.push(...collecter(abs, rel, termes, etat));
    else fichiers.push({ rel, nom: e.name, taille: statSync(abs).size });
  }
  return fichiers;
}

const plusGros = (liste) => liste.reduce((m, f) => (!m || f.taille > m.taille ? f : m), null);

export function scanner(racine, termes = []) {
  const ids = new Map();
  const sortie = [];
  for (const [section, type] of [['Docs', 'doc'], ['Outils et jeux', 'outil']]) {
    const dossier = join(racine, section);
    const entrees = readdirSync(dossier, { withFileTypes: true });
    const noms = entrees.map((e) => e.name);
    for (const nom of trier(noms)) {
      const e = entrees.find((x) => x.name === nom);
      if (estIgnore(nom) || estDoublon(nom, noms)) continue;
      const chemin = `${section}/${nom}`;
      if (estExclu(chemin, termes)) continue;
      const abs = join(dossier, nom);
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
        formats: [...new Set(fichiers.map((f) => extname(f.nom).slice(1).toLowerCase()).filter(Boolean))].sort(),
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
  const [racine, sortieJson] = process.argv.slice(2);
  const termes = lireTermesExclus({ env: process.env, fichier: 'termes-exclus.txt' });
  const res = scanner(racine, termes);
  mkdirSync(dirname(sortieJson), { recursive: true });
  writeFileSync(sortieJson, JSON.stringify(res, null, 2), 'utf8');
  const docs = res.filter((r) => r.type === 'doc').length;
  console.log(`✓ ${res.length} ressources (${docs} docs, ${res.length - docs} outils, `
    + `${res.filter((r) => r.a_verifier).length} à vérifier, ${res.filter((r) => r.contient_exclu).length} avec contenu exclu)`);
}
