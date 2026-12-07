import { describe, expect, it } from 'vitest'
import {
  detectDownloadPlatform,
  detectVisitorDevice,
  getDesktopDownloadPageUrl,
  getDownloadEntryUrl,
  isMainlandChinaTimeZone,
  mirrorIndexUrl,
  parseUnavailableDownloadParam,
  resolveDownloadTarget,
  selectReleaseAsset,
} from './downloads'

const releaseAssets = [
  {
    name: 'SayType_1.8.5_universal.dmg.sig',
    browser_download_url: 'https://example.com/macos-signature',
  },
  {
    name: 'SayType_1.8.5_universal.dmg',
    browser_download_url: 'https://example.com/macos',
  },
  {
    name: 'SayType_1.8.5_x64_en-US.msi',
    browser_download_url: 'https://example.com/windows-msi',
  },
  {
    name: 'SayType_1.8.5_x64-setup.exe',
    browser_download_url: 'https://example.com/windows',
  },
  {
    name: 'SayType_1.8.5_amd64.AppImage.sig',
    browser_download_url: 'https://example.com/linux-signature',
  },
  {
    name: 'SayType_1.8.5_amd64.AppImage',
    browser_download_url: 'https://example.com/linux',
  },
]

const syncedManifest = {
  version: 'v1.25.1',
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
}

describe('download platform and device detection', () => {
  it('detects supported desktop operating systems', () => {
    expect(detectDownloadPlatform('MacIntel', 'Mozilla/5.0 (Macintosh)')).toBe('macos')
    expect(detectDownloadPlatform('Win32', 'Mozilla/5.0 (Windows NT 10.0)')).toBe('windows')
    expect(detectDownloadPlatform('Linux x86_64', 'Mozilla/5.0 (X11; Linux x86_64)')).toBe('linux')
  })

  it('classifies mobile phones and tablets separately from unknown desktops', () => {
    expect(detectVisitorDevice('iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS)')).toEqual({ kind: 'mobile' })
    expect(
      detectVisitorDevice(
        'MacIntel',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Mobile/15E148',
      ),
    ).toEqual({ kind: 'mobile' })
    expect(detectVisitorDevice('Linux armv8l', 'Mozilla/5.0 (Linux; Android 15)')).toEqual({ kind: 'mobile' })
    expect(detectVisitorDevice('MacIntel', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 5)).toEqual({
      kind: 'mobile',
    })
    expect(detectVisitorDevice('Win32', 'Mozilla/5.0 (Windows NT 10.0)', 0, true)).toEqual({ kind: 'mobile' })

    expect(detectDownloadPlatform('iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS)')).toBeNull()
    expect(detectDownloadPlatform('MacIntel', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 5)).toBeNull()
  })

  it('shows the picker for ChromeOS, unsupported ARM desktops, and unknown browsers', () => {
    expect(detectVisitorDevice('Linux x86_64', 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)')).toEqual({
      kind: 'unknown',
    })
    expect(detectVisitorDevice('Chrome OS', 'Mozilla/5.0 (X11; Linux x86_64)')).toEqual({ kind: 'unknown' })
    expect(detectVisitorDevice('', 'Unknown')).toEqual({ kind: 'unknown' })
    expect(detectVisitorDevice('Linux aarch64', 'Mozilla/5.0 (X11; Linux aarch64)')).toEqual({ kind: 'unknown' })
    expect(detectVisitorDevice('Win32', 'Mozilla/5.0 (Windows NT 10.0; ARM64)')).toEqual({ kind: 'unknown' })
  })
})

describe('fixed entrypoints and desktop download page urls', () => {
  it('returns fixed website entrypoints per desktop platform', () => {
    expect(getDownloadEntryUrl('macos')).toBe('/download/mac')
    expect(getDownloadEntryUrl('windows')).toBe('/download/windows')
    expect(getDownloadEntryUrl('linux')).toBe('/download/linux')
  })

  it('builds localized desktop download page urls', () => {
    expect(getDesktopDownloadPageUrl('en')).toBe('https://typealoud.app/#platforms')
    expect(getDesktopDownloadPageUrl('zh')).toBe('https://typealoud.app/zh#platforms')
  })

  it('parses ?download_unavailable query parameter safely', () => {
    expect(parseUnavailableDownloadParam('?download_unavailable=macos')).toBe('macos')
    expect(parseUnavailableDownloadParam('?download_unavailable=windows')).toBe('windows')
    expect(parseUnavailableDownloadParam('?download_unavailable=linux')).toBe('linux')
    expect(parseUnavailableDownloadParam('?download_unavailable=other')).toBeNull()
  })
})

describe('release asset selection and synced target resolution', () => {
  it.each([
    ['macos', 'https://example.com/macos'],
    ['windows', 'https://example.com/windows'],
    ['linux', 'https://example.com/linux'],
  ] as const)('selects the preferred %s installer', (platform, expectedUrl) => {
    expect(selectReleaseAsset(platform, releaseAssets)?.browser_download_url).toBe(expectedUrl)
  })

  it('resolves non-mainland visitors from the synced release manifest with zero fetches', async () => {
    const calls: string[] = []
    const fetchRelease = async (url: string) => {
      calls.push(url)
      return { ok: false, json: async () => ({}) }
    }

    await expect(
      resolveDownloadTarget('macos', {
        fetchRelease,
        timeZone: 'Australia/Adelaide',
        manifest: syncedManifest,
      }),
    ).resolves.toEqual({
      ok: true,
      url: syncedManifest.platforms.macos.url,
      source: 'release',
    })
    expect(calls).toEqual([])
  })

  it('returns no-matching-asset instead of silently redirecting to GitHub when nothing matches', async () => {
    const fetchRelease = async () => ({ ok: false, json: async () => ({}) })

    await expect(
      resolveDownloadTarget('linux', {
        fetchRelease,
        timeZone: 'Australia/Adelaide',
        manifest: { version: 'v1.25.1', platforms: { linux: null } },
      }),
    ).resolves.toEqual({
      ok: false,
      reason: 'no-matching-asset',
    })
  })

  it('checks the fixed entry endpoint on retry when the local manifest has no matching asset', async () => {
    const calls: string[] = []
    const fetchRelease = async (url: string) => {
      calls.push(url)
      if (url === '/download/linux?format=json') {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            platform: 'linux',
            url: syncedManifest.platforms.linux.url,
            source: 'release',
          }),
        }
      }
      return { ok: false, json: async () => ({}) }
    }

    await expect(
      resolveDownloadTarget('linux', {
        fetchRelease,
        timeZone: 'Australia/Adelaide',
        manifest: { version: 'v1.25.1', platforms: { linux: null } },
        checkEntryEndpoint: true,
      }),
    ).resolves.toEqual({
      ok: true,
      url: syncedManifest.platforms.linux.url,
      source: 'release',
    })
    expect(calls).toEqual(['/download/linux?format=json'])
  })
})

describe('mainland China mirror', () => {
  const mirrorIndex = {
    tag: 'v1.25.1',
    paths: [
      'releases/v1.25.1/TypeAloud_1.25.1_universal.dmg',
      'releases/v1.25.1/TypeAloud_1.25.1_x64-setup.exe',
      'releases/v1.25.1/TypeAloud_1.25.1_x64_en-US.msi',
      'releases/v1.25.1/TypeAloud_universal.app.tar.gz',
    ],
  }
  const serve = (calls: string[], mirror: unknown) => async (url: string) => {
    calls.push(url)
    const body = url === mirrorIndexUrl ? mirror : undefined
    return { ok: body !== undefined, json: async () => body }
  }

  it('recognises mainland time zones only', () => {
    for (const timeZone of ['Asia/Shanghai', 'Asia/Urumqi', 'PRC']) {
      expect(isMainlandChinaTimeZone(timeZone)).toBe(true)
    }
    for (const timeZone of ['Asia/Hong_Kong', 'Asia/Taipei', 'Australia/Adelaide', 'UTC', undefined]) {
      expect(isMainlandChinaTimeZone(timeZone)).toBe(false)
    }
  })

  it('serves mainland visitors from the mirror without calling GitHub API', async () => {
    const calls: string[] = []
    const fetchRelease = serve(calls, mirrorIndex)

    await expect(
      resolveDownloadTarget('macos', { fetchRelease, timeZone: 'Asia/Shanghai', manifest: syncedManifest }),
    ).resolves.toEqual({
      ok: true,
      url: '/download/releases/v1.25.1/TypeAloud_1.25.1_universal.dmg',
      source: 'mirror',
    })
    await expect(
      resolveDownloadTarget('windows', { fetchRelease, timeZone: 'Asia/Shanghai', manifest: syncedManifest }),
    ).resolves.toEqual({
      ok: true,
      url: '/download/releases/v1.25.1/TypeAloud_1.25.1_x64-setup.exe',
      source: 'mirror',
    })
    expect(calls).toEqual([mirrorIndexUrl, mirrorIndexUrl])
  })

  it('falls back to synced release installer for Linux or when the mirror is unavailable', async () => {
    const calls: string[] = []
    await expect(
      resolveDownloadTarget('linux', {
        fetchRelease: serve(calls, mirrorIndex),
        timeZone: 'Asia/Shanghai',
        manifest: syncedManifest,
      }),
    ).resolves.toEqual({
      ok: true,
      url: syncedManifest.platforms.linux.url,
      source: 'release',
    })
    expect(calls).toEqual([mirrorIndexUrl])

    await expect(
      resolveDownloadTarget('macos', {
        fetchRelease: serve([], undefined),
        timeZone: 'Asia/Shanghai',
        manifest: syncedManifest,
      }),
    ).resolves.toEqual({
      ok: true,
      url: syncedManifest.platforms.macos.url,
      source: 'release',
    })
  })

  it.each([null, {}, { paths: 'x' }, { paths: [7, '../evil.dmg', 'runtime/x.dmg'] }])(
    'ignores a malformed mirror index and stays on the site when no synced URL exists',
    async (index) => {
      await expect(
        resolveDownloadTarget('macos', {
          fetchRelease: serve([], index),
          timeZone: 'Asia/Shanghai',
          manifest: { version: 'v1.25.1', platforms: { macos: null } },
        }),
      ).resolves.toEqual({ ok: false, reason: 'no-matching-asset' })
    },
  )
})
