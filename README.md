# sorokoletov.com

Astro, static, on Cloudflare Workers. The Cloudflare GitHub app builds every branch as a preview and deploys `master`.

```sh
pnpm install
pnpm dev       # local preview
pnpm build     # build, then check every live URL, link, image and feed
pnpm preview   # serve dist the way Cloudflare does
```

- `src/pages/index.astro`, `src/styles/home.css`, `src/scripts/agent.js`: the home page
- `src/content/posts/YYYY-MM-DD-slug.md`: posts, served at `/YYYY/MM/DD/slug/`
- `tests/live-urls.txt`: URLs that must never break
