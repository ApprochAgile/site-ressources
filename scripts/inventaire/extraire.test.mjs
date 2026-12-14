import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import JSZip from 'jszip';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { extraire } from './extraire.mjs';

let dir;
const zip = async (nom, fichiers) => {
  const z = new JSZip();
  for (const [k, v] of Object.entries(fichiers)) z.file(k, v);
  const p = join(dir, nom);
  writeFileSync(p, await z.generateAsync({ type: 'nodebuffer' }));
  return p;
};
const txt = (nom, contenu) => { const p = join(dir, nom); writeFileSync(p, contenu); return p; };

beforeAll(() => { dir = mkdtempSync(join(tmpdir(), 'extraire-')); });
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('extraire', () => {
  it('docx', async () => {
    const p = await zip('a.docx', { 'word/document.xml': '<w:p><w:t>Bonjour</w:t><w:t>le monde</w:t></w:p>' });
    expect(await extraire(p)).toBe('Bonjour le monde');
  });
  it('pptx, diapos triées par numéro', async () => {
    const p = await zip('a.pptx', {
      'ppt/slides/slide2.xml': '<a:t>Deux</a:t>',
      'ppt/slides/slide10.xml': '<a:t>Dix</a:t>',
      'ppt/slides/slide1.xml': '<a:t>Un</a:t>',
    });
    expect(await extraire(p)).toBe('--- diapo 1 ---\nUn\n--- diapo 2 ---\nDeux\n--- diapo 10 ---\nDix');
  });
  it('xlsx', async () => {
    const p = await zip('a.xlsx', { 'xl/sharedStrings.xml': '<sst><si><t>Cellule</t></si></sst>' });
    expect(await extraire(p)).toBe('Cellule');
  });
  it('entités XML', async () => {
    const p = await zip('e.docx', { 'word/document.xml': '<w:t>a &amp; b &lt;c&gt; &quot;d&quot; &apos;e&apos; &#233; &#x41;</w:t>' });
    expect(await extraire(p)).toBe('a & b <c> "d" \'e\' é A');
  });
  it('html sans scripts ni styles', async () => {
    const p = txt('a.html', '<style>p{}</style><p>Texte <b>gras</b></p><script>x</script>');
    expect(await extraire(p)).toBe('Texte gras');
  });
  it('txt', async () => {
    expect(await extraire(txt('a.txt', 'contenu simple'))).toBe('contenu simple');
  });
  it('rtf', async () => {
    expect(await extraire(txt('a.rtf', '{\\rtf1\\ansi Bonjour \\b monde\\b0 }'))).toBe('Bonjour monde');
  });
  it('format non pris en charge', async () => {
    expect(await extraire(txt('a.key', 'x'))).toBeNull();
  });
  it('limite', async () => {
    const r = await extraire(txt('l.txt', 'x'.repeat(100)), { limite: 10 });
    expect(r).toBe('xxxxxxxxxx\n[… tronqué]');
  });
  it('pdf invalide : null', async () => {
    expect(await extraire(txt('a.pdf', 'pas un pdf'))).toBeNull();
  });
  it('rtf : accents, unicode, paragraphes, groupes ignorés', async () => {
    const r = await extraire(txt('b.rtf', "{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\pard Caf\\'e9 ok\\par Suite\\u233? fin}"));
    expect(r).toContain('Café ok');
    expect(r).not.toContain('Arial');
    expect(r.split('\n')).toContain('Suiteé fin');
  });
  it('rtf : groupe {\\*...} retiré', async () => {
    expect(await extraire(txt('c.rtf', '{\\rtf1 A{\\*\\generator Secret;}B\\tab C}'))).toBe('AB C');
  });
  it('pptx : notes via les relations', async () => {
    const p = await zip('n.pptx', {
      'ppt/slides/slide1.xml': '<a:t>Un</a:t>',
      'ppt/slides/_rels/slide1.xml.rels': '<Relationships><Relationship Id="r1" Target="../notesSlides/notesSlide7.xml" Type="x/notesSlide"/></Relationships>',
      'ppt/notesSlides/notesSlide7.xml': '<a:t>Dire bonjour</a:t>',
      'ppt/slides/slide2.xml': '<a:t>Deux</a:t>',
    });
    expect(await extraire(p)).toBe('--- diapo 1 ---\nUn\n[notes] Dire bonjour\n--- diapo 2 ---\nDeux');
  });
  it('html : entités nommées', async () => {
    expect(await extraire(txt('e.html', '<p>caf&eacute;&nbsp;&agrave; l&rsquo;&eacute;t&eacute;&hellip;</p>'))).toBe('café à l’été…');
  });
});
