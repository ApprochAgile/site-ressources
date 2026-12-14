import { describe, it, expect } from 'vitest';
import { slug, estIgnore, estExclu, estLisible, estDoublon, titreDepuisNom } from './regles.mjs';

describe('slug', () => {
  it('normalise accents, espaces et ponctuation', () => {
    expect(slug('Rétrospective happy salmon')).toBe('retrospective-happy-salmon');
    expect(slug("Banque d_ateliers")).toBe('banque-d-ateliers');
    expect(slug('Agilopark (partagé avec X)')).toBe('agilopark-partage-avec-x');
    expect(slug('  --Le plus petit pas!!  ')).toBe('le-plus-petit-pas');
  });
});

describe('estIgnore', () => {
  it('ignore les fichiers système et brouillons', () => {
    for (const n of ['Icon_', 'Icon_(1)', '.DS_Store', '.DS_Store 2', '~$Présentation.pptx', 'desktop.ini', '_old']) {
      expect(estIgnore(n)).toBe(true);
    }
  });
  it('garde les fichiers normaux', () => {
    expect(estIgnore('Ball point game.pptx')).toBe(false);
    expect(estIgnore('_Outils Talenco')).toBe(false);
  });
});

describe('estExclu', () => {
  const termes = ['Projet X', 'ClientSecret'];
  it('détecte un terme dans le chemin, sans tenir compte de la casse', () => {
    expect(estExclu('Persona/Exemple projet x/fiche.pdf', termes)).toBe(true);
  });
  it('laisse passer un chemin sans terme', () => {
    expect(estExclu('Persona/Template.pptx', termes)).toBe(false);
  });
  it('ne refuse rien sans termes', () => {
    expect(estExclu('n importe quoi', [])).toBe(false);
  });
});

describe('estLisible', () => {
  it('reconnaît les formats lisibles, insensible à la casse', () => {
    expect(estLisible('a.pdf')).toBe(true);
    expect(estLisible('photo.JPG')).toBe(true);
    expect(estLisible('cartes.pptx')).toBe(true);
  });
  it('refuse les formats non lisibles', () => {
    for (const n of ['a.key', 'b.ai', 'c.psd', 'd.xmind', 'e.gdoc', 'f.ppt', 'g.mp4', 'sans-extension']) {
      expect(estLisible(n)).toBe(false);
    }
  });
});

describe('estDoublon', () => {
  it('repère "nom(1).ext" quand "nom.ext" existe', () => {
    const voisins = ['OPEN SERIOUS GAME.html', 'OPEN SERIOUS GAME(1).html'];
    expect(estDoublon('OPEN SERIOUS GAME(1).html', voisins)).toBe(true);
    expect(estDoublon('OPEN SERIOUS GAME.html', voisins)).toBe(false);
  });
  it('garde "nom(1).ext" sans original', () => {
    expect(estDoublon('rapport(1).pdf', ['rapport(1).pdf'])).toBe(false);
  });
});

describe('titreDepuisNom', () => {
  it('retire l\'extension et remplace _ par une espace', () => {
    expect(titreDepuisNom('Guide de survie aux réunions.pdf')).toBe('Guide de survie aux réunions');
    expect(titreDepuisNom('Rework_-_Réussir_autrement.pdf')).toBe('Rework - Réussir autrement');
    expect(titreDepuisNom('Ball point game')).toBe('Ball point game');
  });
});

describe('titreDepuisNom (extensions et séparateurs)', () => {
  it('retire les extensions Google et convertit " _ "', () => {
    expect(titreDepuisNom('Banque d_ateliers.gsheet')).toBe('Banque d ateliers');
    expect(titreDepuisNom('Scrum _ Le guide.pdf')).toBe('Scrum : Le guide');
  });
});

describe('estExclu (Unicode)', () => {
  it('compare en NFC', () => {
    const nfd = 'Exemple Projet́ X'.normalize('NFD');
    expect(estExclu(nfd, ['Projet́ X'.normalize('NFC')])).toBe(true);
    expect(estExclu('Projé X'.normalize('NFD'), ['Projé X'])).toBe(true);
  });
});
