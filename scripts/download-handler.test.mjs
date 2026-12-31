import assert from 'node:assert/strict';
import test from 'node:test';
import { createDownloadHandler, RELEASE_PAGE_URL } from '../download/handler.js';

const sampleManifest = {
  version: 'v1.25.1',
  publishedAt: '2026-12-04T14:59:48Z',
  releaseUrl: 'https://github.com/hellotaotao/typealoud/releases/tag/v1.25.1',
  platforms: {
    macos: {
      name: 'TypeAloud_1.25.1_universal.dmg',
      url: 'https://github.com/hellotaotao/typealoud/releases/download/v1.25.1/TypeAloud_1.25.1_universal.dmg',
    },
    windows: {
      name: 'TypeAloud_1.25.1_x64-setup.exe',
      url: 'https://github.com/hellotaotao/typealoud/releases/download/v1.25.1/TypeAloud_1.25.1_x64-setup.exe',
    },
    linux: {
      name: 'TypeAloud_1.25.1_amd64.AppImage',
      url: 'https://github.com/hellotaotao/typealoud/releases/download/v1.25.1/TypeAloud_1.25.1_amd64.AppImage',
    },
  },
};

const mirrorIndex = {
  tag: 'v1.25.1',
  paths: [
    'releases/v1.25.1/TypeAloud_1.25.1_universal.dmg',
    'releases/v1.25.1/TypeAloud_1.25.1_x64-setup.exe',
  ],
};

test('redirects desktop entrypoints to synced release installers without calling upstream APIs', async () => {
  let fetches = 0;
  const handle = createDownloadHandler({
    manifest: sampleManifest,
    fetchImpl: async () => {
      fetches += 1;
      return new Response('unexpected', { status: 500 });
    },
  });

  for (const [slug, expectedUrl] of [
    ['/download/mac', sampleManifest.platforms.macos.url],
    ['/download/macos', sampleManifest.platforms.macos.url],
    ['/download/windows', sampleManifest.platforms.windows.url],
    ['/download/linux', sampleManifest.platforms.linux.url],
  ]) {
    const response = await handle(new Request(`https://typealoud.app${slug}`));
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), expectedUrl);
  }
  assert.equal(fetches, 0);
});

test('prefers mainland China mirror for CN visitors and falls back to synced installer for Linux', async () => {
  const handle = createDownloadHandler({
    manifest: sampleManifest,
    fetchImpl: async (url) => {
      assert.equal(url, 'https://models.typealoud.app/releases/current.json');
      return Response.json(mirrorIndex);
    },
  });

  const macRes = await handle(
    new Request('https://typealoud.app/download/mac', {
      headers: { 'x-vercel-ip-country': 'CN' },
    }),
  );
  assert.equal(macRes.status, 302);
  assert.equal(macRes.headers.get('location'), '/download/releases/v1.25.1/TypeAloud_1.25.1_universal.dmg');

  const linuxRes = await handle(
    new Request('https://typealoud.app/download/linux', {
      headers: { 'x-vercel-ip-country': 'CN' },
    }),
  );
  assert.equal(linuxRes.status, 302);
  assert.equal(linuxRes.headers.get('location'), sampleManifest.platforms.linux.url);
});

test('stays on the website instead of redirecting to GitHub when no matching asset exists', async () => {
  const emptyManifest = {
    version: 'v1.25.1',
    platforms: { macos: null, windows: null, linux: null },
  };
  const handle = createDownloadHandler({
    manifest: emptyManifest,
    fetchImpl: async () => new Response('not found', { status: 404 }),
  });

  const enRes = await handle(new Request('https://typealoud.app/download/linux'));
  assert.equal(enRes.status, 302);
  assert.equal(enRes.headers.get('location'), '/?download_unavailable=linux#platforms');

  const zhRes = await handle(
    new Request('https://typealoud.app/download/windows', {
      headers: { 'accept-language': 'zh-CN,zh;q=0.9' },
    }),
  );
  assert.equal(zhRes.status, 302);
  assert.equal(zhRes.headers.get('location'), '/zh?download_unavailable=windows#platforms');

  const jsonRes = await handle(new Request('https://typealoud.app/download/mac?format=json'));
  assert.equal(jsonRes.status, 404);
  assert.deepEqual(await jsonRes.json(), {
    ok: false,
    platform: 'macos',
    reason: 'no-matching-asset',
    releasePageUrl: RELEASE_PAGE_URL,
  });
});

test('supports HEAD, rejects non-GET/HEAD methods, and returns 404 for unknown platforms', async () => {
  const handle = createDownloadHandler({ manifest: sampleManifest });

  const headRes = await handle(new Request('https://typealoud.app/download/mac', { method: 'HEAD' }));
  assert.equal(headRes.status, 302);
  assert.equal(await headRes.text(), '');

  const postRes = await handle(new Request('https://typealoud.app/download/mac', { method: 'POST' }));
  assert.equal(postRes.status, 405);

  const unknownRes = await handle(new Request('https://typealoud.app/download/android'));
  assert.equal(unknownRes.status, 404);
});
