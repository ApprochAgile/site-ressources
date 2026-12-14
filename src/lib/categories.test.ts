import { describe, it, expect } from 'vitest';
import { CATEGORIES, IDS_CATEGORIES, categorie } from './categories';

describe('categories', () => {
  it('définit les 8 catégories de la spec', () => {
    expect(IDS_CATEGORIES).toEqual([
      'retrospective', 'ice-breaker', 'serious-game', 'ideation',
      'produit', 'equipe', 'facilitation', 'methodes',
    ]);
  });

  it('donne un nom et une couleur hexadécimale à chaque catégorie', () => {
    for (const id of IDS_CATEGORIES) {
      expect(CATEGORIES[id].nom.length).toBeGreaterThan(0);
      expect(CATEGORIES[id].couleur).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it('retrouve une catégorie par son identifiant', () => {
    expect(categorie('retrospective').nom).toBe('Rétrospective');
  });
});
