// Writes the files Cloudflare reads beside the built site: the redirects vercel.json declares, and
// response headers. Run after `npm run build` (npm run build:cloudflare).
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { sitePages } from './site-pages.mjs';

export function redirectsFile(redirects) {
  // Vercel drops a trailing slash before it matches; here each rule needs both spellings.
  // The rule with a pattern sends model files to R2, which worker/index.js already serves itself.
  return redirects.filter(({ source }) => !source.includes(':')).flatMap(({ source, destination, permanent }) =>
    [source, `${source}/`].map((from) => `${from} ${destination} ${permanent ? 308 : 307}\n`)).join('');
}

// Cloudflare sends /page/ and /page.html to /page itself, but as a temporary redirect. These URLs
// have always answered with a permanent one, which is what search engines should keep seeing.
export function pageSpellings(paths) {
  return paths.flatMap((path) => path === '/'
    ? ['/index.html / 308\n']
    : [`${path}/ ${path} 308\n`, `${path}.html ${path} 308\n`]).join('');
}

export const HEADERS_FILE = `/assets/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable

https://:worker.:account.workers.dev/*
  X-Robots-Tag: noindex
`;

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { redirects } = JSON.parse(await readFile('vercel.json', 'utf8'));
  await writeFile('dist/_redirects', redirectsFile(redirects) + pageSpellings(sitePages.map(({ path }) => path)));
  await writeFile('dist/_headers', HEADERS_FILE);
  console.log('Cloudflare: redirects and header rules written');
}
