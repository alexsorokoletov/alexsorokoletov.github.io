import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://sorokoletov.com',
  trailingSlash: 'ignore',
  // Astro 7's default also drops spaces between inline elements that sit on separate lines.
  compressHTML: true,
  // The CSS minifier merges font-stretch percentages into an invalid `font` shorthand.
  vite: { build: { cssMinify: false } },
  redirects: { '/page2': '/archive/', '/page3': '/archive/', '/page4': '/archive/' },
});
