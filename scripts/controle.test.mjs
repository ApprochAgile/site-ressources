import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { controlerPage, controlerFiche, lireTermesExclus } from './controle.mjs';

const ok = '<html><head><meta name="robots" content="noindex, nofollow"></head><body>Ball Point Game</body></html>';

describe('controlerPage', () => {
  it('accepte une page conforme', () => {
    expect(controlerPage(ok)).toEqual([]);
  });

  it('signale une page sans noindex', () => {
    expect(controlerPage('<html><body>x</body></html>')).toContain('balise noindex absente');
  });

  it('signale un contenu exclu, sans tenir compte de la casse', () => {
    const page = ok.replace('Ball Point Game', 'projet x');
    expect(controlerPage(page, ['Projet X'])).toContain('contenu exclu : « Projet X »');
  });

  it('signale un second terme exclu', () => {
    expect(controlerPage(ok.replace('Ball', 'ClientSecret'), ['Projet X', 'ClientSecret'])).toContain(
      'contenu exclu : « ClientSecret »',
    );
  });

  it('ne signale rien sans liste de termes', () => {
    expect(controlerPage(ok.replace('Ball', 'ClientSecret'))).toEqual([]);
  });
});

describe('controlerPage : base path', () => {
  const avec = (corps) => ok.replace('Ball Point Game', corps);

  it('accepte les liens commençant par la base', () => {
    const page = avec('<a href="/site/fiches/a/">a</a><img src="/site/x.png">');
    expect(controlerPage(page, [], { base: '/site' })).toEqual([]);
  });

  it('signale un lien sans base, une seule fois par url', () => {
    const page = avec('<a href="/fiches/a/">a</a><a href="/fiches/a/">b</a>');
    expect(controlerPage(page, [], { base: '/site/' })).toEqual(['lien sans base : /fiches/a/']);
  });

  it('ignore les liens protocole-relatif', () => {
    const page = avec('<a href="//cdn.example.com/x">x</a>');
    expect(controlerPage(page, [], { base: '/site/' })).toEqual([]);
  });

  it('avec la base / tout est accepté', () => {
    const page = avec('<a href="/fiches/a/">a</a><script src="/x.js"></script>');
    expect(controlerPage(page)).toEqual([]);
    expect(controlerPage(page, [], { base: '/' })).toEqual([]);
  });
});

describe('lireTermesExclus', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'termes-'));
  const fichier = join(dossier, 'termes.txt');
  writeFileSync(fichier, '# commentaire\nProjet X\n\n  ClientSecret  \n');

  it('lit la variable d\'environnement (séparateur |, espaces et vides ignorés)', () => {
    expect(lireTermesExclus({ env: { TERMES_EXCLUS: ' A | B ||C ' }, fichier })).toEqual(['A', 'B', 'C']);
  });

  it('lit le fichier local sinon (commentaires et lignes vides ignorés)', () => {
    expect(lireTermesExclus({ env: {}, fichier })).toEqual(['Projet X', 'ClientSecret']);
  });

  it('renvoie une liste vide si ni variable ni fichier', () => {
    expect(lireTermesExclus({ env: {}, fichier: join(dossier, 'absent.txt') })).toEqual([]);
  });
});

describe('controlerFiche', () => {
  const md = 'Intro\n\n```mermaid\ngraph TD\nA-->B\n```\n';

  it('accepte une fiche dont le schéma est rendu', () => {
    expect(controlerFiche(md, '<main><svg id="mermaid-0"></svg></main>')).toEqual([]);
  });

  it('signale un schéma manquant', () => {
    expect(controlerFiche(md, '<main>rien</main>')).toContain('schémas Mermaid manquants : 0/1');
  });

  it('ne compte pas un svg quelconque comme un schéma', () => {
    expect(controlerFiche(md, '<main><svg></svg></main>')).toContain('schémas Mermaid manquants : 0/1');
  });

  it('signale un bloc Mermaid non rendu', () => {
    const html = '<svg id="mermaid-0"></svg><pre><code class="language-mermaid">graph TD</code></pre>';
    expect(controlerFiche(md, html)).toContain('bloc Mermaid non rendu');
  });

  it('accepte un Markdown sans Mermaid', () => {
    expect(controlerFiche('Juste du texte', '<main>texte</main>')).toEqual([]);
  });
});
