import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeReleases, fetchAllReleases, changedReleases, validateSnapshotUpdate, extractLatestDownloads } from './release-data.mjs';

const item = (tag = 'v1.2.0', body = '## Fixes\n- Keeps saved audio.') => ({
  tag_name: tag, body, html_url: `https://github.com/hellotaotao/typealoud/releases/tag/${tag}`,
  published_at: '2026-09-01T10:00:00Z', updated_at: '2026-09-02T10:00:00Z', draft: false, prerelease: false,
});

test('normalizes published versions, preserves exact source body and filters non-stable releases', () => {
  const source = item();
  const result = normalizeReleases([source, {...item('v1.3.0'), draft: true}, {...item('v2.0.0'), prerelease: true}]);
  assert.equal(result.length, 1);
  assert.deepEqual(result[0], {version:'v1.2.0', publishedAt:source.published_at, updatedAt:source.updated_at, url:source.html_url, body:source.body, notesStatus:'available'});
});
test('sorts by publication date with numeric version tie-break, not lexical order', () => {
  assert.deepEqual(normalizeReleases([item('v1.9.0'), item('v1.15.0')]).map(x => x.version), ['v1.15.0','v1.9.0']);
});
test('keeps legacy tags and marks empty/placeholder notes honestly', () => {
  const records = normalizeReleases([item('1.0.67'), item('v1.3.3','下载下方的 .dmg 安装。'), item('v1.3.4','下载对应平台的安装包。'),item('v1.3.5','')]);
  assert.equal(records.filter(x => x.notesStatus === 'missing').length, 3);
  assert.ok(records.some(x => x.version === '1.0.67'));
});
test('rejects malformed metadata and duplicate releases before writing content', () => {
  for (const bad of [{...item(), published_at: null}, {...item(), html_url:'javascript:alert(1)'}, item('not-a-release'), {...item(), body:123}]) {
    assert.throws(() => normalizeReleases([bad]));
  }
  assert.throws(() => normalizeReleases([item(), item()]));
});
test('paginates until empty and propagates an API failure rather than returning partial history', async () => {
  const urls = [];
  const mockFetch = async url => { urls.push(url); return {ok:true,json:async()=>urls.length === 1 ? [item()] : []}; };
  assert.equal((await fetchAllReleases({fetchImpl:mockFetch})).length,1);
  assert.match(urls[1], /page=2/);
  let count = 0;
  await assert.rejects(fetchAllReleases({fetchImpl:async()=> ++count === 1 ? {ok:true,json:async()=>[item()]} : {ok:false,status:503}}), /503/);
});
test('detects body edits even when a version already exists', () => {
  const before = normalizeReleases([item()]);
  const after = normalizeReleases([item('v1.2.0','## Fixes\n- Revised note.')]);
  assert.equal(changedReleases(before,after).length,1);
  assert.equal(changedReleases(before,before).length,0);
});
test('refuses accidental history loss and replacement of good notes by placeholders', () => {
  const before = normalizeReleases([item()]);
  assert.throws(() => validateSnapshotUpdate(before, []), /missing/i);
  assert.throws(() => validateSnapshotUpdate(before, normalizeReleases([item('v1.2.0','')])), /notes/i);
  assert.doesNotThrow(() => validateSnapshotUpdate(before,before));
});
test('extracts synced installer URLs from the latest published release only', () => {
  const asset = (name, url = `https://github.com/hellotaotao/typealoud/releases/download/v1.25.1/${name}`) => ({
    name,
    browser_download_url: url,
  });
  const older = {
    ...item('v1.24.0'),
    published_at: '2026-12-01T10:00:00Z',
    assets: [asset('TypeAloud_1.24.0_universal.dmg', 'https://github.com/hellotaotao/typealoud/releases/download/v1.24.0/TypeAloud_1.24.0_universal.dmg')],
  };
  const latest = {
    ...item('v1.25.1'),
    published_at: '2026-12-04T14:59:48Z',
    assets: [
      asset('TypeAloud_1.25.1_universal.dmg.sig'),
      asset('TypeAloud_1.25.1_universal.dmg'),
      asset('TypeAloud_1.25.1_x64-setup.exe'),
      asset('TypeAloud_1.25.1_x64_en-US.msi'),
      asset('TypeAloud_1.25.1_amd64.AppImage.sig'),
      asset('TypeAloud_1.25.1_amd64.AppImage'),
    ],
  };
  const draftNewer = {
    ...item('v1.26.0'),
    published_at: '2026-12-08T10:00:00Z',
    draft: true,
    assets: [asset('TypeAloud_1.26.0_universal.dmg')],
  };

  assert.deepEqual(extractLatestDownloads([older, draftNewer, latest]), {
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
    packages: {
      'macos-dmg': { name: 'TypeAloud_1.25.1_universal.dmg', url: 'https://github.com/hellotaotao/typealoud/releases/download/v1.25.1/TypeAloud_1.25.1_universal.dmg', size: null },
      'windows-exe': { name: 'TypeAloud_1.25.1_x64-setup.exe', url: 'https://github.com/hellotaotao/typealoud/releases/download/v1.25.1/TypeAloud_1.25.1_x64-setup.exe', size: null },
      'windows-msi': { name: 'TypeAloud_1.25.1_x64_en-US.msi', url: 'https://github.com/hellotaotao/typealoud/releases/download/v1.25.1/TypeAloud_1.25.1_x64_en-US.msi', size: null },
      'linux-x64-appimage': { name: 'TypeAloud_1.25.1_amd64.AppImage', url: 'https://github.com/hellotaotao/typealoud/releases/download/v1.25.1/TypeAloud_1.25.1_amd64.AppImage', size: null },
    },
  });
});

test('lists x64 and ARM64 packages under the names Tauri gives them, never a signature', () => {
  const names = {
    'windows-exe': 'TypeAloud_1.31.0_x64-setup.exe',
    'windows-msi': 'TypeAloud_1.31.0_x64_en-US.msi',
    'windows-arm64-exe': 'TypeAloud_1.31.0_arm64-setup.exe',
    'windows-arm64-msi': 'TypeAloud_1.31.0_arm64_en-US.msi',
    'linux-x64-deb': 'TypeAloud_1.31.0_amd64.deb',
    'linux-x64-rpm': 'TypeAloud-1.31.0-1.x86_64.rpm',
    'linux-x64-appimage': 'TypeAloud_1.31.0_amd64.AppImage',
    'linux-arm64-deb': 'TypeAloud_1.31.0_arm64.deb',
    'linux-arm64-rpm': 'TypeAloud-1.31.0-1.aarch64.rpm',
    'linux-arm64-appimage': 'TypeAloud_1.31.0_aarch64.AppImage',
  };
  const assets = Object.values(names).reverse().flatMap(name => [`${name}.sig`, name]).map(name => ({
    name, size: 5, browser_download_url: `https://github.com/hellotaotao/typealoud/releases/download/v1.31.0/${name}`,
  }));
  const { packages, platforms } = extractLatestDownloads([{...item('v1.31.0'), assets}]);
  assert.deepEqual(Object.fromEntries(Object.entries(packages).map(([id, { name }]) => [id, name])), names);
  assert.equal(platforms.linux.name, names['linux-x64-appimage']);
  assert.equal(platforms.windows.name, names['windows-exe']);
});
