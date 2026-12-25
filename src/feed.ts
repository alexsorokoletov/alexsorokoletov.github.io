import type { APIContext } from 'astro';
import { escapeXml, getPosts } from './posts';

/** Atom feed, served at both /atom.xml and /feed.xml like the Jekyll site. Entry ids match the old ones. */
export async function feed({ site, url }: APIContext) {
  const base = site!.origin;
  const posts = await getPosts();
  const entries = posts.map((p) => `<entry><title>${escapeXml(p.title)}</title><link href="${base}/${p.path}/"/><updated>${p.date.toISOString()}</updated><id>${base}/${p.path}</id><content type="html">${escapeXml(p.entry.rendered?.html ?? '')}</content></entry>`);
  return new Response(`<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"><title>Alex Sorokoletov Notes</title><link href="${base}${url.pathname}" rel="self"/><link href="${base}/"/><updated>${posts[0].date.toISOString()}</updated><id>${base}</id><author><name>Alex Sorokoletov</name></author>
${entries.join('\n')}
</feed>`, { headers: { 'Content-Type': 'application/atom+xml' } });
}
