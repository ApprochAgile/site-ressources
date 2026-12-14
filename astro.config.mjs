import { defineConfig } from 'astro/config';
import rehypeMermaid from 'rehype-mermaid';

// En CI, BASE_PATH vaut "/<nom-du-depot>" ; en local, le site est servi à la racine.
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  trailingSlash: 'always',
  output: 'static',
  markdown: {
    syntaxHighlight: { type: 'shiki', excludeLangs: ['mermaid'] },
    rehypePlugins: [[rehypeMermaid, { strategy: 'inline-svg' }]],
  },
});
