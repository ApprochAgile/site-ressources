import { describe, it, expect } from 'vitest';
import { correspond, lireCarte, type DonneesCarte } from './filtres';

const outil: DonneesCarte = {
  type: 'outil', categories: ['serious-game', 'equipe'], badge: 'partageable',
  dureeMin: 30, participantsMin: 8, participantsMax: 30,
};
const doc: DonneesCarte = { type: 'doc', categories: ['methodes'], badge: 'personnel' };

describe('correspond', () => {
  it('laisse tout passer sans filtre', () => {
    expect(correspond(outil, {})).toBe(true);
    expect(correspond(doc, {})).toBe(true);
  });

  it('filtre par type', () => {
    expect(correspond(outil, { type: 'doc' })).toBe(false);
    expect(correspond(doc, { type: 'doc' })).toBe(true);
  });

  it('filtre par catégorie parmi plusieurs', () => {
    expect(correspond(outil, { categorie: 'equipe' })).toBe(true);
    expect(correspond(outil, { categorie: 'retrospective' })).toBe(false);
  });

  it('filtre par badge', () => {
    expect(correspond(doc, { badge: 'partageable' })).toBe(false);
  });

  it('garde un outil dont la durée minimale tient dans la durée max', () => {
    expect(correspond(outil, { dureeMax: 30 })).toBe(true);
    expect(correspond(outil, { dureeMax: 20 })).toBe(false);
  });

  it('exclut les fiches sans durée quand une durée max est demandée', () => {
    expect(correspond(doc, { dureeMax: 60 })).toBe(false);
  });

  it('garde un outil adapté au nombre de participants', () => {
    expect(correspond(outil, { participants: 12 })).toBe(true);
    expect(correspond(outil, { participants: 5 })).toBe(false);
    expect(correspond(outil, { participants: 40 })).toBe(false);
  });
});

describe('correspond avec plusieurs filtres', () => {
  it('combine les filtres en ET', () => {
    expect(correspond(outil, { type: 'outil', categorie: 'equipe', participants: 12 })).toBe(true);
    expect(correspond(outil, { type: 'outil', categorie: 'equipe', participants: 5 })).toBe(false);
    expect(correspond(outil, { type: 'doc', categorie: 'equipe' })).toBe(false);
  });
});

describe('lireCarte', () => {
  it('convertit les data-attributes d\'une carte', () => {
    const dataset = {
      type: 'outil', categories: 'serious-game,equipe', badge: 'partageable',
      dureeMin: '30', participantsMin: '8', participantsMax: '30',
    };
    expect(lireCarte(dataset)).toEqual(outil);
  });

  it('laisse vides les nombres absents', () => {
    expect(lireCarte({ type: 'doc', categories: 'methodes', badge: 'personnel' })).toEqual(doc);
  });

  it('ignore les nombres non finis', () => {
    expect(lireCarte({ type: 'outil', categories: 'a', badge: 'b', dureeMin: 'abc' })).toEqual({
      type: 'outil', categories: ['a'], badge: 'b',
    });
  });

  it('retire les espaces autour des catégories', () => {
    expect(lireCarte({ type: 'doc', categories: 'a, b ,c', badge: 'x' }).categories).toEqual(['a', 'b', 'c']);
  });
});
