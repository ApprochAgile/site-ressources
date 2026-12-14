export interface DonneesCarte {
  type: string;
  categories: string[];
  badge: string;
  dureeMin?: number;
  participantsMin?: number;
  participantsMax?: number;
}

export interface Filtres {
  type?: string;
  categorie?: string;
  badge?: string;
  dureeMax?: number;
  participants?: number;
}

export function correspond(c: DonneesCarte, f: Filtres): boolean {
  if (f.type && c.type !== f.type) return false;
  if (f.categorie && !c.categories.includes(f.categorie)) return false;
  if (f.badge && c.badge !== f.badge) return false;
  if (f.dureeMax !== undefined) {
    if (c.dureeMin === undefined || c.dureeMin > f.dureeMax) return false;
  }
  if (f.participants !== undefined) {
    if (c.participantsMin === undefined || c.participantsMax === undefined) return false;
    if (f.participants < c.participantsMin || f.participants > c.participantsMax) return false;
  }
  return true;
}

function nombre(v: string | undefined): number | undefined {
  if (v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/** Lit les data-attributes posés par Carte.astro. */
export function lireCarte(d: Record<string, string | undefined>): DonneesCarte {
  const carte: DonneesCarte = {
    type: d.type ?? '',
    categories: (d.categories ?? '').split(',').map((c) => c.trim()).filter(Boolean),
    badge: d.badge ?? '',
  };
  const dureeMin = nombre(d.dureeMin);
  const participantsMin = nombre(d.participantsMin);
  const participantsMax = nombre(d.participantsMax);
  if (dureeMin !== undefined) carte.dureeMin = dureeMin;
  if (participantsMin !== undefined) carte.participantsMin = participantsMin;
  if (participantsMax !== undefined) carte.participantsMax = participantsMax;
  return carte;
}
