import { describe, it, expect } from 'vitest';
import yaml from 'js-yaml';
import { squelette } from './squelette.mjs';

const scan = { id: 'ball-point-game', type: 'outil', titre: 'Ball point game', contient_exclu: false };
const cl = { titre: 'Ball Point Game', categories: ['serious-game', 'equipe'], badge: 'partageable' };
const dossier = 'https://drive.google.com/drive/folders/abc';
const fichier = 'https://drive.google.com/file/d/abc/view';

describe('squelette', () => {
  it('en-tête complet', () => {
    expect(squelette(scan, cl, dossier, '2026-12-15')).toBe([
      '---',
      'titre: "Ball Point Game"',
      'type: outil',
      'categories: [serious-game, equipe]',
      'badge: partageable',
      'resume: ""',
      'niveau: decouverte',
      'ajoute: 2026-12-15',
      `drive: "${dossier}"`,
      '---',
      '',
    ].join('\n'));
  });
  it('titre : guillemets et antislash échappés', () => {
    const t = squelette(scan, { ...cl, titre: 'Le "jeu" \\ test' }, dossier, '2026-12-15');
    expect(t).toContain('titre: "Le \\"jeu\\" \\\\ test"');
  });
  it('titre de repli : celui du scan', () => {
    const { titre, ...sans } = cl;
    expect(squelette(scan, sans, dossier, '2026-12-15')).toContain('titre: "Ball point game"');
  });
  it('pas de ligne drive si le lien est vide', () => {
    expect(squelette(scan, cl, '', '2026-12-15')).not.toContain('drive:');
  });
  it('refuse un dossier quand le contenu est exclu', () => {
    expect(() => squelette({ ...scan, contient_exclu: true }, cl, dossier, '2026-12-15')).toThrow(/dossier/);
  });
  it('accepte un fichier quand le contenu est exclu', () => {
    expect(squelette({ ...scan, contient_exclu: true }, cl, fichier, '2026-12-15')).toContain(`drive: "${fichier}"`);
  });
  it('refuse un id invalide', () => {
    expect(() => squelette({ ...scan, id: '../x' }, cl, dossier, '2026-12-15')).toThrow(/id/);
    expect(() => squelette({ ...scan, id: 'A b' }, cl, dossier, '2026-12-15')).toThrow(/id/);
  });
  it('refuse un classement incomplet', () => {
    expect(() => squelette(scan, { titre: 'X' }, dossier, '2026-12-15')).toThrow(/classement/);
  });
  it('refuse une date invalide', () => {
    expect(() => squelette(scan, cl, dossier, '15/12/2026')).toThrow(/date/);
  });
  it('contenu exclu : seuls les liens /file/d/ sont acceptés', () => {
    expect(() => squelette({ ...scan, contient_exclu: true }, cl, 'https://docs.google.com/document/d/x', '2026-12-15')).toThrow();
  });
  it('refuse catégorie ou type invalides', () => {
    expect(() => squelette(scan, { ...cl, categories: ['a\nb'] }, dossier, '2026-12-15')).toThrow(/catégorie/);
    expect(() => squelette({ ...scan, type: 'x' }, cl, dossier, '2026-12-15')).toThrow(/type/);
  });
  it('titre piégé relu par js-yaml', () => {
    const titre = '- a: b # c\nd\u2028e \\ "q"';
    const entete = squelette(scan, { ...cl, titre }, dossier, '2026-12-15');
    const doc = yaml.load(entete.split('---')[1]);
    expect(doc.titre).toBe('- a: b # c d e \\ "q"');
    expect(doc.categories).toEqual(['serious-game', 'equipe']);
  });
});
