import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { pageSpellings, redirectsFile } from './cloudflare-assets.mjs';
import { parseRange, serveObject } from '../worker/objects.js';

const uploaded = new Date('2026-12-30T15:00:00Z');
function bucket(files) {
  const describe = (key) => files[key] && {
    size: files[key].body.length, etag: 'abc', httpEtag: '"abc"', uploaded,
    writeHttpMetadata: (headers) => headers.set('Content-Type', files[key].type),
  };
  return {
    head: async (key) => describe(key) ?? null,
    get: async (key, { range, onlyIf } = {}) => {
      if (!files[key]) return null;
      if (onlyIf && onlyIf.etagMatches !== 'abc') return describe(key);
      const { offset = 0, length = files[key].body.length } = range ?? {};
      return { ...describe(key), body: files[key].body.slice(offset, offset + length) };
    },
  };
}
const store = bucket({
  'models/a.gguf': { body: '0123456789', type: 'application/octet-stream' },
  'latest.json': { body: '{}', type: 'application/json' },
});
const ask = (key, headers = {}, method = 'GET') =>
  serveObject(new Request(`https://typealoud.app/download/${key}`, { method, headers }), store, key);

test('a whole file carries its size, a download name and an ETag', async () => {
  const response = await ask('models/a.gguf');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-length'), '10');
  assert.equal(response.headers.get('accept-ranges'), 'bytes');
  assert.equal(response.headers.get('content-disposition'), 'attachment; filename="a.gguf"');
  assert.equal(await response.text(), '0123456789');
  assert.equal((await ask('latest.json')).headers.get('content-disposition'), null);
});

test('a resumed download gets exactly the missing bytes', async () => {
  for (const [range, body, contentRange] of [
    ['bytes=4-', '456789', 'bytes 4-9/10'],
    ['bytes=0-', '0123456789', 'bytes 0-9/10'],
    ['bytes=2-3', '23', 'bytes 2-3/10'],
    ['bytes=8-99', '89', 'bytes 8-9/10'],
    ['bytes=-3', '789', 'bytes 7-9/10'],
  ]) {
    const response = await ask('models/a.gguf', { range });
    assert.equal(response.status, 206, range);
    assert.equal(response.headers.get('content-range'), contentRange);
    assert.equal(response.headers.get('content-length'), String(body.length));
    assert.equal(await response.text(), body);
  }
});

test('a range past the end is refused, an unusual one is ignored', async () => {
  const past = await ask('models/a.gguf', { range: 'bytes=10-' });
  assert.equal(past.status, 416);
  assert.equal(past.headers.get('content-range'), 'bytes */10');
  assert.equal((await ask('models/a.gguf', { range: 'bytes=0-1,4-5' })).status, 200);
  assert.equal(parseRange('bytes=5-2'), null);
  assert.equal(parseRange('bytes=-'), null);
  assert.equal(parseRange(null), null);
});

test('a file that changed since the first part is sent whole', async () => {
  assert.equal((await ask('models/a.gguf', { range: 'bytes=4-', 'if-range': '"old"' })).status, 200);
  assert.equal((await ask('models/a.gguf', { range: 'bytes=4-', 'if-range': '"abc"' })).status, 206);
});

test('unchanged, missing and HEAD requests send no body', async () => {
  assert.equal((await ask('latest.json', { 'if-none-match': 'W/"abc"' })).status, 304);
  assert.equal((await ask('nope.zip')).status, 404);
  const head = await ask('models/a.gguf', {}, 'HEAD');
  assert.equal(head.headers.get('content-length'), '10');
  assert.equal(await head.text(), '');
  assert.equal((await ask('latest.json', {}, 'POST')).status, 405);
});

test('every vercel.json page redirect reaches Cloudflare as a permanent one, with and without a slash', () => {
  const { redirects } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const lines = redirectsFile(redirects).trim().split('\n');
  assert.equal(lines.length, redirects.filter(({ permanent }) => permanent).length * 2);
  assert.ok(lines.every((line) => line.endsWith(' 308')));
  assert.ok(lines.includes('/zh/typeless-pricing/ /zh/typeless-alternative 308'));
});

test('other spellings of a page lead to it permanently', () => {
  assert.equal(pageSpellings(['/', '/zh']), '/index.html / 308\n/zh/ /zh 308\n/zh.html /zh 308\n');
});
