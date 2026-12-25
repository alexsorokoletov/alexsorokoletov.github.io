import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://sorokoletov.com',
  trailingSlash: 'ignore',
  // Astro 7's default also drops spaces between inline elements that sit on separate lines.
  compressHTML: true,
  redirects: { '/page2': '/archive/', '/page3': '/archive/', '/page4': '/archive/' },
});
