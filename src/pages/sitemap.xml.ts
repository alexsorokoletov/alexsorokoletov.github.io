import type { APIContext } from 'astro';
import { getPosts } from '../posts';

export async function GET({ site }: APIContext) {
  const paths = ['', 'about/', 'archive/', 'links/', 'eat/', ...(await getPosts()).map((p) => `${p.path}/`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${site!.origin}/${p}</loc></url>`).join('')}</urlset>`);
}
