import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fusionner, versCsv, IDS_CATEGORIES } from './fusion.mjs';

const base = {
  id: 'a', type: 'outil', titre: 'A', chemin: 'Outils et jeux/A', nature: 'dossier',
  fichiers: 2, formats: ['pdf', 'pptx'], lisibles: 2, a_verifier: false,
  contient_exclu: false, fichier_principal: 'Outils et jeux/A/x.pdf',
};

describe('fusionner', () => {
  it('lien direct', () => {
    const [r] = fusionner([base], { 'Outils et jeux/A': { url: 'https://d/1' } }, {});
    expect(r.drive).toBe('https://d/1');
    expect(r.remarques).toBe('');
  });
  it('lien via fichier principal si contient_exclu', () => {
    const [r] = fusionner([{ ...base, contient_exclu: true }],
      { 'Outils et jeux/A': { url: 'https://d/dossier' }, 'Outils et jeux/A/x.pdf': { url: 'https://d/fichier' } }, {});
    expect(r.drive).toBe('https://d/fichier');
  });
  it('normalise NFC et trim', () => {
    const [r] = fusionner([{ ...base, chemin: 'Outils et jeux/\u00e9te' }],
      { 'Outils et jeux/e\u0301te ': { url: 'https://d/2' } }, {});
    expect(r.drive).toBe('https://d/2');
  });
  it('.gdoc local = titre Drive sans extension', () => {
    const [r] = fusionner([{ ...base, nature: 'fichier', chemin: 'Docs/Note.gdoc' }],
      { 'Docs/Note': { url: 'https://d/3' } }, {});
    expect(r.drive).toBe('https://d/3');
  });
  it('lien introuvable', () => {
    const [r] = fusionner([base], {}, {});
    expect(r.drive).toBe('');
    expect(r.remarques).toContain('lien Drive introuvable');
  });
  it('classement remplace le titre', () => {
    const [r] = fusionner([base], { 'Outils et jeux/A': { url: 'u' } },
      { a: { titre: 'Nouveau', categories: ['retrospective'], badge: 'partageable', remarques: 'ok' } });
    expect(r.titre).toBe('Nouveau');
    expect(r.categories).toEqual(['retrospective']);
    expect(r.badge).toBe('partageable');
    expect(r.remarques).toBe('ok');
  });
  it('catégorie inconnue', () => {
    const [r] = fusionner([base], { 'Outils et jeux/A': { url: 'u' } },
      { a: { categories: ['zzz'], badge: 'personnel' } });
    expect(r.remarques).toContain('catégorie inconnue : zzz');
  });
});

describe('sécurité', () => {
  it('clés Drive ambiguës', () => {
    const [r] = fusionner([base], {
      'Outils et jeux/A': { url: 'u1' }, 'Outils et jeux/A ': { url: 'u2' },
    }, {});
    expect(r.drive).toBe('');
    expect(r.remarques).toContain('lien Drive ambigu');
  });
  it('contenu exclu sans fichier principal : pas de repli sur le dossier', () => {
    const [r] = fusionner([{ ...base, contient_exclu: true, fichier_principal: null }],
      { 'Outils et jeux/A': { url: 'https://d/dossier' } }, {});
    expect(r.drive).toBe('');
    expect(r.remarques).toContain('fichier principal absent (contenu exclu)');
  });
  it('neutralise les formules CSV', () => {
    const csv = versCsv(fusionner([{ ...base, titre: '=1+1' }], { 'Outils et jeux/A': { url: 'u' } }, {}));
    expect(csv).toContain(";'=1+1;");
  });
});

describe('versCsv', () => {
  it('BOM, séparateur, CRLF, échappement', () => {
    const rows = fusionner([{ ...base, titre: 'A;B "x"', a_verifier: true }],
      { 'Outils et jeux/A': { url: 'u' } }, {});
    const csv = versCsv(rows);
    expect(csv.startsWith('\uFEFFid;type;titre;categories;badge;a_verifier;fichiers;formats;drive;chemin;remarques\r\n')).toBe(true);
    expect(csv).toContain('"A;B ""x"""');
    expect(csv).toContain(';oui;2;pdf, pptx;u;');
    expect(csv.endsWith('\r\n')).toBe(true);
  });
});

describe('catégories', () => {
  it('identiques à src/lib/categories.ts', () => {
    const src = readFileSync('src/lib/categories.ts', 'utf8');
    const bloc = src.slice(src.indexOf('{'), src.indexOf('} as const'));
    const cles = [...bloc.matchAll(/^\s*(?:'([^']+)'|(\w+)):\s*\{/gm)].map((m) => m[1] ?? m[2]);
    expect(IDS_CATEGORIES).toEqual(cles);
  });
});
