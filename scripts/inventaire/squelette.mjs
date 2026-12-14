import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname } from 'node:path';
import { trouverLienPour } from './fusion.mjs';

const guillemets = (s) => `"${String(s).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** En-tête YAML d'une fiche, depuis l'entrée du scan, son classement et son lien Drive. */
export function squelette(entree, classement, lienDrive, date) {
  if (!/^[a-z0-9-]+$/.test(entree.id ?? '')) throw new Error(`id invalide : ${entree.id}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`date invalide : ${date}`);
  if (!['outil', 'doc'].includes(entree.type)) throw new Error(`type invalide : ${entree.type}`);
  if (!classement?.categories?.length || !classement.badge) throw new Error(`classement incomplet pour ${entree.id}`);
  if (classement.categories.some((c) => !/^[a-z0-9-]+$/.test(c))) throw new Error(`catégorie invalide pour ${entree.id}`);
  if (entree.contient_exclu && lienDrive && !lienDrive.includes('/file/d/')) {
    throw new Error(`${entree.id} : contenu exclu, seul un lien vers un fichier (/file/d/) est accepté, pas un dossier`);
  }
  const lignes = [
    '---',
    `titre: ${guillemets(classement.titre ?? entree.titre)}`,
    `type: ${entree.type}`,
    `categories: [${classement.categories.join(', ')}]`,
    `badge: ${classement.badge}`,
    'resume: ""',
    'niveau: decouverte',
    `ajoute: ${date}`,
  ];
  if (lienDrive) lignes.push(`drive: ${guillemets(lienDrive)}`);
  lignes.push('---', '');
  return lignes.join('\n');
}

const dateLocale = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const ecrire = args.includes('--ecrire');
  const forcer = args.includes('--forcer');
  const [id] = args.filter((a) => !a.startsWith('--'));
  const erreur = (m) => { console.error(m); process.exit(1); };
  if (!id) erreur('Usage : node scripts/inventaire/squelette.mjs <id> [--ecrire] [--forcer]');
  const lire = (nom) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../docs/inventaire/${nom}.json`, import.meta.url)), 'utf8'));
  const scan = lire('scan');
  const entree = scan.find((r) => r.id === id);
  if (!entree) erreur(`id inconnu dans le scan : ${id}`);
  const classement = lire('classement')[id];
  if (!classement) erreur(`id absent du classement : ${id}`);
  const { url, remarque } = trouverLienPour(entree, lire('drive'));
  if (remarque) console.error(`Attention : ${remarque}`);
  let entete;
  try {
    entete = squelette(entree, classement, url, dateLocale());
  } catch (e) {
    erreur(e.message);
  }
  if (!ecrire) {
    process.stdout.write(entete);
  } else {
    const cible = fileURLToPath(new URL(`../../src/content/fiches/${id}.md`, import.meta.url));
    mkdirSync(dirname(cible), { recursive: true });
    try {
      writeFileSync(cible, `${entete}\n`, { encoding: 'utf8', flag: forcer ? 'w' : 'wx' });
    } catch (e) {
      if (e.code === 'EEXIST') erreur(`${cible} existe déjà (--forcer pour écraser)`);
      throw e;
    }
    console.log(`✓ ${cible}`);
  }
}
