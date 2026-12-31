export const RELEASE_PAGE_URL = 'https://github.com/hellotaotao/typealoud/releases/latest';
export const RELEASE_DOWNLOAD_PREFIX = 'https://github.com/hellotaotao/typealoud/releases/download/';
// The R2 bucket with TypeAloud's own copies of installers, models and engine archives.
export const MIRROR_BASE_URL = 'https://models.typealoud.app';

export const PLATFORM_SLUGS = {
  macos: 'mac',
  windows: 'windows',
  linux: 'linux',
};

const assetMatchers = {
  macos: [/universal\.dmg$/i, /\.dmg$/i],
  windows: [/x64-setup\.exe$/i, /\.exe$/i, /\.msi$/i],
  linux: [/amd64\.AppImage$/i, /\.AppImage$/i, /amd64\.deb$/i, /\.deb$/i],
};

export function normalizePlatformSlug(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'mac' || normalized === 'macos') return 'macos';
  if (normalized === 'windows' || normalized === 'win') return 'windows';
  if (normalized === 'linux') return 'linux';
  return null;
}

export function selectReleaseAsset(platform, assets) {
  const matchers = assetMatchers[platform];
  if (!matchers || !Array.isArray(assets)) return undefined;

  for (const matcher of matchers) {
    const asset = assets.find((candidate) => {
      if (!candidate || typeof candidate.name !== 'string') return false;
      const url = candidate.browser_download_url ?? candidate.url;
      if (typeof url !== 'string') return false;
      return !candidate.name.endsWith('.sig') && matcher.test(candidate.name);
    });

    if (asset) {
      return asset;
    }
  }

  return undefined;
}

export function selectMirrorPath(platform, index) {
  const paths = index?.paths;
  if (!Array.isArray(paths)) return null;

  const assets = paths
    .filter((path) => typeof path === 'string' && path.startsWith('releases/') && !path.includes('..'))
    .map((path) => ({
      name: path.slice(path.lastIndexOf('/') + 1),
      url: path,
    }));

  return selectReleaseAsset(platform, assets)?.url ?? null;
}

export function getSyncedPlatformUrl(manifest, platform) {
  const url = manifest?.platforms?.[platform]?.url;
  if (typeof url !== 'string' || !url.startsWith(RELEASE_DOWNLOAD_PREFIX)) {
    return null;
  }
  return url;
}

function preferChineseFallback(request, url) {
  const localeParam = url.searchParams.get('locale');
  if (localeParam === 'zh') return true;
  if (localeParam === 'en') return false;
  const acceptLanguage = request.headers.get('accept-language')?.toLowerCase() ?? '';
  return /\bzh\b/.test(acceptLanguage);
}

async function resolveMirrorTarget(platform, { mirrorBaseUrl, fetchImpl, timeoutMs, manifest }) {
  try {
    const response = await fetchImpl(`${mirrorBaseUrl}/releases/current.json`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    const index = await response.json();
    const path = selectMirrorPath(platform, index);
    if (!path) return null;
    return {
      url: `/download/${path}`,
      source: 'mirror',
      version: typeof index?.tag === 'string' ? index.tag : manifest?.version ?? null,
    };
  } catch {
    return null;
  }
}

export function createDownloadHandler({
  manifest,
  mirrorBaseUrl = MIRROR_BASE_URL,
  fetchImpl = fetch,
  releasePageUrl = RELEASE_PAGE_URL,
  timeoutMs = 2500,
  // Each host names the visitor's country its own way; worker/index.js passes Cloudflare's.
  countryOf = (request) => request.headers.get('x-vercel-ip-country'),
}) {
  return async function handleDownload(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return Response.json({ error: 'method_not_allowed' }, { status: 405 });
    }

    const url = new URL(request.url);
    const pathSegment = url.pathname.split('/').filter(Boolean).pop() ?? '';
    const platform = normalizePlatformSlug(url.searchParams.get('platform') ?? pathSegment);

    if (!platform) {
      return Response.json({ error: 'unknown_platform' }, { status: 404 });
    }

    const formatJson = url.searchParams.get('format') === 'json';
    const preferMirror =
      countryOf(request)?.toUpperCase() === 'CN' ||
      url.searchParams.get('mirror') === '1';

    const syncedUrl = getSyncedPlatformUrl(manifest, platform);
    let target = null;

    if (preferMirror) {
      target = await resolveMirrorTarget(platform, { mirrorBaseUrl, fetchImpl, timeoutMs, manifest });
      if (!target && syncedUrl) {
        target = { url: syncedUrl, source: 'release', version: manifest?.version ?? null };
      }
    } else if (syncedUrl) {
      target = { url: syncedUrl, source: 'release', version: manifest?.version ?? null };
    } else {
      target = await resolveMirrorTarget(platform, { mirrorBaseUrl, fetchImpl, timeoutMs, manifest });
    }

    if (target) {
      const cacheHeaders = {
        'Cache-Control': 'public, max-age=60, s-maxage=60',
        Vary: 'x-vercel-ip-country',
      };

      if (formatJson) {
        return Response.json(
          {
            ok: true,
            platform,
            url: target.url,
            source: target.source,
            version: target.version,
          },
          { status: 200, headers: cacheHeaders },
        );
      }

      return new Response(null, {
        status: 302,
        headers: {
          ...cacheHeaders,
          Location: target.url,
        },
      });
    }

    if (formatJson) {
      return Response.json(
        {
          ok: false,
          platform,
          reason: 'no-matching-asset',
          releasePageUrl,
        },
        {
          status: 404,
          headers: { 'Cache-Control': 'no-store' },
        },
      );
    }

    const basePath = preferChineseFallback(request, url) ? '/zh' : '/';
    return new Response(null, {
      status: 302,
      headers: {
        'Cache-Control': 'no-store',
        Location: `${basePath}?download_unavailable=${platform}#platforms`,
      },
    });
  };
}
