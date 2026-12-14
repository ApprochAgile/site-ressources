import { existsSync, readFileSync } from 'node:fs';

/**
 * Termes exclus : variable TERMES_EXCLUS (séparateur « | »), sinon fichier local
 * (un terme par ligne, « # » = commentaire), sinon liste vide. Jamais versionnés.
 */
export function lireTermesExclus({ env = {}, fichier } = {}) {
  if (env.TERMES_EXCLUS) {
    return env.TERMES_EXCLUS.split('|').map((t) => t.trim()).filter(Boolean);
  }
  if (fichier && existsSync(fichier)) {
    return readFileSync(fichier, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
  }
  return [];
}

/** Renvoie la liste des problèmes d'une page HTML (vide si conforme). */
export function controlerPage(html, termesExclus = [], { base = '/' } = {}) {
  const problemes = [];
  if (!/<meta\s+name="robots"\s+content="noindex, nofollow"/i.test(html)) {
    problemes.push('balise noindex absente');
  }
  const bas = html.toLowerCase();
  for (const terme of termesExclus) {
    if (bas.includes(terme.toLowerCase())) problemes.push(`contenu exclu : « ${terme} »`);
  }
  const prefixe = base.endsWith('/') ? base : `${base}/`;
  const vus = new Set();
  for (const [, url] of html.matchAll(/\b(?:href|src)="(\/[^"]*)"/g)) {
    if (url.startsWith('//') || url.startsWith(prefixe) || vus.has(url)) continue;
    vus.add(url);
    problemes.push(`lien sans base : ${url}`);
  }
  return problemes;
}

/**
 * Contrôle indépendant des schémas Mermaid d'une fiche : compare les blocs
 * ```mermaid du Markdown source aux schémas (<svg id="mermaid-…">) du HTML produit.
 */
export function controlerFiche(markdown, html) {
  const problemes = [];
  const fences = (markdown.match(/^```mermaid\s*$/gm) ?? []).length;
  const svg = (html.match(/<svg[^>]*\sid="mermaid-/g) ?? []).length;
  if (svg < fences) problemes.push(`schémas Mermaid manquants : ${svg}/${fences}`);
  if (html.includes('language-mermaid') || html.includes('class="mermaid"')) {
    problemes.push('bloc Mermaid non rendu');
  }
  return problemes;
}
