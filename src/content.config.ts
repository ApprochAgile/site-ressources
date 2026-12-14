import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { schemaFiche } from './lib/schema-fiche';

const fiches = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/fiches' }),
  schema: schemaFiche,
});

export const collections = { fiches };
