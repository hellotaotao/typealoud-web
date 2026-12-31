// The Cloudflare build of the site. Pages, assets and the redirects in dist/_redirects are served
// from static assets without running this script; only what matches no file arrives here.
import { createDownloadHandler, normalizePlatformSlug } from '../download/handler.js';
import manifest from '../src/content/downloads.json';
import { serveObject } from './objects.js';

const INDEX_KEY = 'releases/current.json';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname.startsWith('/download/')) {
      const key = decodeKey(pathname.slice('/download/'.length));
      if (key === null) return new Response('Bad request\n', { status: 400 });
      if (normalizePlatformSlug(key)) {
        return createDownloadHandler({
          manifest,
          countryOf: (incoming) => incoming.cf?.country,
          // The mirror's index is in the bucket this Worker already holds.
          fetchImpl: async () => {
            const index = await env.DOWNLOADS.get(INDEX_KEY);
            return index ? new Response(index.body) : new Response(null, { status: 404 });
          },
        })(request);
      }
      return serveObject(request, env.DOWNLOADS, key);
    }

    // AI polish is not set up on this host yet. The app treats anything but 200 as "insert the
    // unpolished text", which is also what the Vercel deployment answers without its store.
    if (pathname === '/v1/polish') {
      return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }

    return new Response('The page could not be found\n', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  },
};

function decodeKey(path) {
  try {
    return decodeURIComponent(path);
  } catch {
    return null;
  }
}
