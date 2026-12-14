/** Construit une URL interne en tenant compte du base path (GitHub Pages).
 *  Les chemins de pages doivent se terminer par "/" (trailingSlash: 'always'). */
export function lien(base: string, chemin: string): string {
  const b = base.endsWith('/') ? base : `${base}/`;
  return b + chemin.replace(/^\/+/, '');
}
