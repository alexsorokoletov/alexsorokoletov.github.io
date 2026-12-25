import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
const dist = new URL('../dist', import.meta.url).pathname;
const file = u => dist + decodeURIComponent(u.split(/[?#]/)[0]).replace(/\/$/, '/index.html');
const urls = readFileSync(new URL('./live-urls.txt', import.meta.url), 'utf8').trim().split('\n');
const html = existsSync(dist) ? readdirSync(dist, { recursive: true }).filter(f => f.endsWith('.html')) : [];

test('every live URL still exists', () => {
  assert.deepEqual(urls.filter(u => !existsSync(file(u))), []);
});
test('17 posts are built', () => {
  assert.equal(html.filter(f => /^\d{4}\/\d\d\/\d\d\/[^/]+\/index\.html$/.test(f)).length, 17);
});
test('no Jekyll syntax or trackers are left', () => {
  assert.ok(html.length > 0, 'no build');
  const bad = html.filter(f => /\{%|\{\{\s*(site|page|post)\.|disqus|google-analytics/i.test(readFileSync(`${dist}/${f}`, 'utf8')));
  assert.deepEqual(bad, []);
});
test('internal links and images resolve', () => {
  assert.ok(html.length > 0, 'no build');
  const bad = [];
  for (const f of html) for (const [, u] of readFileSync(`${dist}/${f}`, 'utf8').matchAll(/(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
    const p = file(u);
    if (!existsSync(p)) bad.push(`${f} -> ${u}`);
  }
  assert.deepEqual(bad, []);
});
test('atom feed has all posts', () => {
  assert.equal((readFileSync(`${dist}/atom.xml`, 'utf8').match(/<entry>/g) || []).length, 17);
});
test('font shorthands are valid', () => {
  // A minifier once merged `font-stretch: 88%` into `font:`. Browsers drop that whole rule.
  const files = readdirSync(dist, { recursive: true }).filter(f => /\.(css|html)$/.test(f));
  const bad = files.filter(f => /[{;]font:[^;}]*\d%[^;}]*\d(px|em|rem)/.test(readFileSync(`${dist}/${f}`, 'utf8')));
  assert.deepEqual(bad, []);
});
