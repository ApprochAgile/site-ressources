export const CATEGORIES = {
  retrospective: { nom: 'Rétrospective', couleur: '#E4572E' },
  'ice-breaker': { nom: 'Ice-breaker et énergiseur', couleur: '#F3A712' },
  'serious-game': { nom: 'Serious game', couleur: '#3A6EA5' },
  ideation: { nom: 'Idéation et créativité', couleur: '#9B5DE5' },
  produit: { nom: 'Produit et priorisation', couleur: '#2A9D8F' },
  equipe: { nom: 'Équipe et management', couleur: '#D1495B' },
  facilitation: { nom: 'Facilitation', couleur: '#6A994E' },
  methodes: { nom: 'Méthodes', couleur: '#5C677D' },
} as const;

export type IdCategorie = keyof typeof CATEGORIES;

export const IDS_CATEGORIES = Object.keys(CATEGORIES) as [IdCategorie, ...IdCategorie[]];

export function categorie(id: IdCategorie) {
  return CATEGORIES[id];
}
