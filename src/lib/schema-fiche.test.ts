import { describe, it, expect } from 'vitest';
import { schemaFiche } from './schema-fiche';

const outilValide = {
  titre: 'Ball Point Game',
  type: 'outil',
  categories: ['serious-game'],
  badge: 'partageable',
  resume: 'Jeu de balles pour découvrir les itérations.',
  niveau: 'decouverte',
  ajoute: '2026-12-14',
  duree: { min: 30, max: 45 },
  participants: { min: 8, max: 30 },
};

describe('schemaFiche', () => {
  it('accepte une fiche outil complète', () => {
    expect(schemaFiche.safeParse(outilValide).success).toBe(true);
  });

  it('refuse une fiche sans catégorie', () => {
    expect(schemaFiche.safeParse({ ...outilValide, categories: [] }).success).toBe(false);
  });

  it('refuse une catégorie inconnue', () => {
    expect(schemaFiche.safeParse({ ...outilValide, categories: ['cuisine'] }).success).toBe(false);
  });

  it('refuse un badge inconnu', () => {
    expect(schemaFiche.safeParse({ ...outilValide, badge: 'public' }).success).toBe(false);
  });

  it('refuse un résumé de plus de 400 caractères', () => {
    expect(schemaFiche.safeParse({ ...outilValide, resume: 'x'.repeat(401) }).success).toBe(false);
  });

  it('refuse une durée dont le min dépasse le max', () => {
    expect(schemaFiche.safeParse({ ...outilValide, duree: { min: 60, max: 30 } }).success).toBe(false);
  });

  it('refuse un lien Drive qui ne pointe pas vers Google', () => {
    expect(schemaFiche.safeParse({ ...outilValide, drive: 'https://exemple.com/x' }).success).toBe(false);
  });

  it('refuse une URL invalide sans lever d\'exception', () => {
    expect(schemaFiche.safeParse({ ...outilValide, drive: 'pas une url' }).success).toBe(false);
  });

  it('refuse un lien Drive en http', () => {
    expect(schemaFiche.safeParse({ ...outilValide, drive: 'http://drive.google.com/x' }).success).toBe(false);
  });

  it('refuse une date d\'ajout nulle ou numérique', () => {
    expect(schemaFiche.safeParse({ ...outilValide, ajoute: null }).success).toBe(false);
    expect(schemaFiche.safeParse({ ...outilValide, ajoute: 0 }).success).toBe(false);
  });

  it('accepte une date d\'ajout de type Date', () => {
    expect(schemaFiche.safeParse({ ...outilValide, ajoute: new Date('2026-12-14') }).success).toBe(true);
  });

  it('refuse une clé inconnue (faute de frappe)', () => {
    expect(schemaFiche.safeParse({ ...outilValide, particpants: { min: 1, max: 2 } }).success).toBe(false);
  });

  it('refuse une catégorie en double', () => {
    expect(schemaFiche.safeParse({ ...outilValide, categories: ['equipe', 'equipe'] }).success).toBe(false);
  });

  it('accepte une fiche doc avec auteurs', () => {
    const doc = {
      titre: 'The Cynefin Mini-book', type: 'doc', categories: ['methodes'],
      badge: 'partageable', resume: 'Introduction au cadre Cynefin.', niveau: 'decouverte',
      ajoute: '2026-12-14', auteurs: ['Greg Brougham'], annee: 2015, langue: 'en',
    };
    expect(schemaFiche.safeParse(doc).success).toBe(true);
  });
});
