import { describe, it, expect } from 'vitest';
import { lien } from './lien';

describe('lien', () => {
  it('fonctionne avec une base racine', () => {
    expect(lien('/', 'catalogue/')).toBe('/catalogue/');
  });

  it('ajoute le slash manquant de la base', () => {
    expect(lien('/site-ressources', 'catalogue/')).toBe('/site-ressources/catalogue/');
  });

  it('ne double pas les slashs', () => {
    expect(lien('/site-ressources/', '/fiches/x/')).toBe('/site-ressources/fiches/x/');
  });

  it('renvoie la base pour un chemin vide', () => {
    expect(lien('/site-ressources', '')).toBe('/site-ressources/');
  });

  it('conserve la query string', () => {
    expect(lien('/site-ressources', 'catalogue/?categorie=x')).toBe('/site-ressources/catalogue/?categorie=x');
  });
});
