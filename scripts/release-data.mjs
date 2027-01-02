import { RELEASE_DOWNLOAD_PREFIX, selectReleaseAsset } from '../download/handler.js';

export const repository = 'hellotaotao/typealoud';
const releaseBase = `https://github.com/${repository}/releases/tag/`;
const placeholder = /^(?:下载下方的\s*\.dmg\s*安装。?|下载对应平台的安装包。?|Download the installer for your platform\.?)$/i;

export function normalizeReleases(records) {
  if (!Array.isArray(records)) throw new Error('GitHub releases response must be an array');
  const seen = new Set();
  return records.filter(record => !record.draft && !record.prerelease).map(record => {
    const version = record.tag_name;
    if (typeof version !== 'string' || !/^v?\d+\.\d+\.\d+$/.test(version)) throw new Error(`Invalid release version: ${version}`);
    if (seen.has(version)) throw new Error(`Duplicate release: ${version}`);
    seen.add(version);
    for (const name of ['published_at', 'updated_at']) {
      if (typeof record[name] !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(record[name]) || !Number.isFinite(Date.parse(record[name]))) {
        throw new Error(`Invalid ${name} for ${version}`);
      }
    }
    if (record.html_url !== `${releaseBase}${version}`) throw new Error(`Unexpected release URL for ${version}`);
    if (record.body != null && typeof record.body !== 'string') throw new Error(`Invalid notes for ${version}`);
    const body = record.body ?? '';
    return { version, publishedAt: record.published_at, updatedAt: record.updated_at, url: record.html_url, body,
      notesStatus: !body.trim() || placeholder.test(body.trim()) ? 'missing' : 'available' };
  }).sort((a,b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || b.version.localeCompare(a.version, 'en', {numeric:true}));
}

export async function fetchAllReleases({fetchImpl = fetch, token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN} = {}) {
  const releases = [];
  for (let page = 1; page <= 100; page++) {
    const response = await fetchImpl(`https://api.github.com/repos/${repository}/releases?per_page=100&page=${page}`, {
      headers: { Accept:'application/vnd.github+json', 'X-GitHub-Api-Version':'2022-11-28', ...(token ? {Authorization:`Bearer ${token}`} : {}) },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`GitHub releases HTTP ${response.status}; existing snapshot left unchanged`);
    const records = await response.json();
    if (!Array.isArray(records)) throw new Error('Invalid GitHub releases response');
    if (records.length === 0) return releases;
    releases.push(...records);
  }
  throw new Error('Release pagination exceeded 100 pages; refusing a partial snapshot');
}

export function changedReleases(before, after) {
  const previous = new Map(before.map(record => [record.version, record]));
  return after.filter(record => JSON.stringify(record) !== JSON.stringify(previous.get(record.version)));
}

export function validateSnapshotUpdate(before, after) {
  const current = new Map(after.map(record => [record.version,record]));
  for (const record of before) {
    const next = current.get(record.version);
    if (!next) throw new Error(`Previously published release ${record.version} is missing; review removal manually`);
    if (record.notesStatus === 'available' && next.notesStatus !== 'available') throw new Error(`Published notes regressed for ${record.version}; keeping the previous snapshot`);
  }
}

// Every installer a person might pick by hand, for the download page. Tauri names the ARM64
// AppImage and rpm "aarch64", and the deb and Windows installers "arm64".
const packageMatchers = {
  'macos-dmg': /_universal\.dmg$/,
  'windows-exe': /_x64-setup\.exe$/,
  'windows-msi': /_x64_en-US\.msi$/,
  'windows-arm64-exe': /_arm64-setup\.exe$/,
  'windows-arm64-msi': /_arm64_en-US\.msi$/,
  'linux-x64-deb': /_amd64\.deb$/,
  'linux-x64-rpm': /\.x86_64\.rpm$/,
  'linux-x64-appimage': /_amd64\.AppImage$/,
  'linux-arm64-deb': /_arm64\.deb$/,
  'linux-arm64-rpm': /\.aarch64\.rpm$/,
  'linux-arm64-appimage': /_aarch64\.AppImage$/,
};

function listPackages(assets) {
  return Object.fromEntries(Object.entries(packageMatchers).flatMap(([id, matcher]) => {
    const asset = assets.find(({ name }) => matcher.test(name));
    return asset ? [[id, { name: asset.name, url: asset.browser_download_url, size: asset.size ?? null }]] : [];
  }));
}

export function extractLatestDownloads(records) {
  const normalized = normalizeReleases(records);
  if (!normalized.length) return null;

  const latest = normalized[0];
  const rawLatest = records.find(record => !record.draft && !record.prerelease && record.tag_name === latest.version);
  const rawAssets = Array.isArray(rawLatest?.assets) ? rawLatest.assets : [];
  const validAssets = rawAssets.filter(
    asset =>
      asset &&
      typeof asset.name === 'string' &&
      typeof asset.browser_download_url === 'string' &&
      asset.browser_download_url.startsWith(RELEASE_DOWNLOAD_PREFIX),
  );

  const pick = platform => {
    const match = selectReleaseAsset(platform, validAssets);
    return match ? { name: match.name, url: match.browser_download_url } : null;
  };

  return {
    version: latest.version,
    publishedAt: latest.publishedAt,
    releaseUrl: latest.url,
    platforms: {
      macos: pick('macos'),
      windows: pick('windows'),
      linux: pick('linux'),
    },
    packages: listPackages(validAssets),
  };
}
