import { getCollection } from 'astro:content';

const unescape = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Newest first. Date and URL come from the file name: YYYY-MM-DD-slug. */
export async function getPosts() {
  const posts = (await getCollection('posts')).map((entry) => {
    const [, y, m, d, slug] = entry.id.match(/^(\d{4})-(\d\d)-(\d\d)-(.+)$/)!;
    return { entry, title: unescape(entry.data.title.trim()), path: `${y}/${m}/${d}/${slug}`, date: new Date(`${y}-${m}-${d}T00:00:00Z`) };
  });
  return posts.sort((a, b) => +b.date - +a.date || a.path.localeCompare(b.path));
}

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export const formatDate = (d: Date) => `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
export const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
