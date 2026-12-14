import { z } from 'astro/zod';
import { IDS_CATEGORIES } from './categories';

const intervalle = z
  .object({ min: z.number().int().positive(), max: z.number().int().positive() })
  .refine((v) => v.min <= v.max, { message: 'min doit être inférieur ou égal à max' });

const urlGoogle = (hote: RegExp) =>
  z.string().url().refine(
    (u) => {
      try {
        const url = new URL(u);
        return url.protocol === 'https:' && hote.test(url.hostname);
      } catch {
        return false;
      }
    },
    { message: 'hôte non autorisé' },
  );

export const schemaFiche = z.object({
  titre: z.string().min(1),
  type: z.enum(['outil', 'doc']),
  categories: z.array(z.enum(IDS_CATEGORIES)).min(1)
    .refine((a) => new Set(a).size === a.length, { message: 'catégorie en double' }),
  badge: z.enum(['partageable', 'personnel']),
  resume: z.string().min(1).max(400),
  niveau: z.enum(['decouverte', 'pratique']),
  ajoute: z.union([z.date(), z.string().date()]).pipe(z.coerce.date()),
  drive: urlGoogle(/^(drive|docs)\.google\.com$/).optional(),
  notebooklm: urlGoogle(/^notebooklm\.google\.com$/).optional(),
  // outils
  duree: intervalle.optional(),
  participants: intervalle.optional(),
  materiel: z.array(z.string()).optional(),
  presentiel: z.boolean().optional(),
  distanciel: z.boolean().optional(),
  // docs
  auteurs: z.array(z.string()).optional(),
  annee: z.number().int().optional(),
  langue: z.enum(['fr', 'en']).optional(),
  ou_se_procurer: z.string().optional(),
}).strict();

export type Fiche = z.infer<typeof schemaFiche>;
