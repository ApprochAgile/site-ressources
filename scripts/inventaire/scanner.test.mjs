import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanner } from './scanner.mjs';

let racine;
let res;
const par = (id) => res.find((r) => r.id === id);

function creer(chemin, contenu = 'x') {
  const complet = join(racine, chemin);
  mkdirSync(join(complet, '..'), { recursive: true });
  writeFileSync(complet, contenu);
}

beforeAll(() => {
  racine = mkdtempSync(join(tmpdir(), 'inventaire-'));
  creer('Docs/Livre_un.pdf');
  creer('Docs/.DS_Store');
  creer('Outils et jeux/Jeu A/regles.pdf');
  creer('Outils et jeux/Jeu A/Icon_');
  creer('Outils et jeux/Jeu A/~$regles.pptx');
  creer('Outils et jeux/Jeu B/source.key');
  creer('Outils et jeux/Persona/modele.pptx');
  creer('Outils et jeux/Persona/Exemple Projet X/secret.pdf');
  creer('Outils et jeux/Vide/Icon_');
  creer('Outils et jeux/fiche.html');
  creer('Outils et jeux/fiche(1).html');
  creer('Outils et jeux/Dossier Projet X/a.pdf');
  creer('Outils et jeux/Jeu C/a.pdf');
  creer('Outils et jeux/Jeu-C/a.pdf');
  res = scanner(racine, ['Projet X']);
});

afterAll(() => rmSync(racine, { recursive: true, force: true }));

describe('scanner', () => {
  it('liste les bonnes ressources', () => {
    expect(res.map((r) => r.id).sort()).toEqual(
      ['fiche', 'jeu-a', 'jeu-b', 'jeu-c', 'jeu-c-2', 'livre-un', 'persona', 'vide'],
    );
    expect(res.some((r) => r.chemin.includes('fiche(1)'))).toBe(false);
  });
  it('décrit un doc', () => {
    expect(par('livre-un')).toMatchObject({
      type: 'doc', titre: 'Livre un', nature: 'fichier', fichiers: 1, formats: ['pdf'],
    });
  });
  it('ignore les fichiers système', () => {
    expect(par('jeu-a')).toMatchObject({ fichiers: 1, a_verifier: false, type: 'outil', nature: 'dossier' });
  });
  it('marque à vérifier si rien de lisible', () => {
    expect(par('jeu-b')).toMatchObject({ formats: ['key'], a_verifier: true });
  });
  it('garde une ressource contenant un sous-dossier exclu', () => {
    const p = par('persona');
    expect(p).toMatchObject({ fichiers: 1, contient_exclu: true });
    expect(p.fichier_principal.endsWith('modele.pptx')).toBe(true);
  });
  it('garde un dossier vide à vérifier', () => {
    expect(par('vide')).toMatchObject({ fichiers: 0, a_verifier: true });
  });
  it('suffixe les ids en collision', () => {
    expect(par('jeu-c').chemin).toBe('Outils et jeux/Jeu C');
    expect(par('jeu-c-2').chemin).toBe('Outils et jeux/Jeu-C');
  });
});
