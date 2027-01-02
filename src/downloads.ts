import syncedDownloads from './content/downloads.json'
import { localizedPath, type Locale } from './i18n'

export type DownloadPlatform = 'macos' | 'windows' | 'linux'

export type VisitorDevice =
  | { kind: 'desktop'; platform: DownloadPlatform }
  | { kind: 'mobile' }
  | { kind: 'unknown' }

export interface ReleaseAsset {
  name: string
  browser_download_url: string
}

export interface SyncedDownloadManifest {
  version?: string | null
  publishedAt?: string | null
  releaseUrl?: string | null
  platforms?: Partial<Record<DownloadPlatform, { name?: string; url?: string } | null>>
}

export type PackageId =
  | 'macos-dmg'
  | 'windows-exe'
  | 'windows-msi'
  | 'windows-arm64-exe'
  | 'windows-arm64-msi'
  | `linux-${'x64' | 'arm64'}-${'deb' | 'rpm' | 'appimage'}`

export interface ReleasePackage {
  name: string
  url: string
  size: number | null
}

interface FetchResponse {
  ok: boolean
  json: () => Promise<unknown>
}

export type FetchDownloadMeta = (url: string) => Promise<FetchResponse>

export const releasePageUrl = 'https://github.com/hellotaotao/typealoud/releases/latest'
export const releaseDownloadPrefix = 'https://github.com/hellotaotao/typealoud/releases/download/'
export const sourceRepoUrl = 'https://github.com/hellotaotao/typealoud'

// Fixed website entrypoints updated alongside releases.json; Vercel rewrites
// them to /api/download?platform=... so direct links always resolve cleanly.
export const downloadEntryPaths: Record<DownloadPlatform, string> = {
  macos: '/download/mac',
  windows: '/download/windows',
  linux: '/download/linux',
}

// Windows downloads open the Microsoft Store listing: the Store signs its package, so visitors get
// no SmartScreen warning, while our own installer is unsigned. cid names this site as the campaign
// in Partner Center's acquisition reports.
export const windowsStoreId = '9MZ5CCNNNM5D'
export const windowsStoreUrl = `https://apps.microsoft.com/detail/${windowsStoreId}?cid=typealoud-web`

// Set to true to also show a small link to the unsigned installer on the Windows platform card.
export const showWindowsDirectInstaller: boolean = true

// The mainland-China mirror: TypeAloud's release workflow copies each release's
// macOS and Windows installers into this site's /download path, because GitHub
// is slow or unreachable from mainland China. The index names the current files.
export const mirrorIndexUrl = '/download/releases/current.json'
const mirrorBaseUrl = '/download/'

const assetMatchers: Record<DownloadPlatform, RegExp[]> = {
  macos: [/universal\.dmg$/i, /\.dmg$/i],
  windows: [/x64-setup\.exe$/i, /x64_en-US\.msi$/i],
  linux: [/amd64\.AppImage$/i, /\.AppImage$/i, /amd64\.deb$/i, /\.deb$/i],
}

export function getDownloadEntryUrl(platform: DownloadPlatform): string {
  return downloadEntryPaths[platform]
}

export function getDesktopDownloadPageUrl(locale: Locale): string {
  return `https://typealoud.app${localizedPath('download', locale)}`
}

export function detectVisitorDevice(
  platform: string,
  userAgent: string,
  maxTouchPoints = 0,
  userAgentMobile = false,
): VisitorDevice {
  const normalizedPlatform = platform.toLowerCase()
  const normalizedUserAgent = userAgent.toLowerCase()

  // iPadOS can request desktop sites while reporting MacIntel.
  if (
    userAgentMobile ||
    /iphone|ipad|ipod|android|mobile/.test(`${normalizedPlatform} ${normalizedUserAgent}`) ||
    (normalizedPlatform.includes('mac') && maxTouchPoints > 1)
  ) {
    return { kind: 'mobile' }
  }

  // ChromeOS can advertise Linux compatibility without running this desktop installer natively.
  if (/cros|chrome os/.test(`${normalizedPlatform} ${normalizedUserAgent}`)) {
    return { kind: 'unknown' }
  }

  if (normalizedPlatform.includes('mac') || normalizedUserAgent.includes('macintosh')) {
    return { kind: 'desktop', platform: 'macos' }
  }

  if (/arm64|aarch64|armv\d/.test(`${normalizedPlatform} ${normalizedUserAgent}`)) {
    return { kind: 'unknown' }
  }

  if (normalizedPlatform.includes('win') || normalizedUserAgent.includes('windows')) {
    return { kind: 'desktop', platform: 'windows' }
  }

  if (normalizedPlatform.includes('linux') || normalizedUserAgent.includes('linux')) {
    return { kind: 'desktop', platform: 'linux' }
  }

  return { kind: 'unknown' }
}

export function detectDownloadPlatform(
  platform: string,
  userAgent: string,
  maxTouchPoints = 0,
  userAgentMobile = false,
): DownloadPlatform | null {
  const device = detectVisitorDevice(platform, userAgent, maxTouchPoints, userAgentMobile)
  return device.kind === 'desktop' ? device.platform : null
}

export function getCurrentVisitorDevice(): VisitorDevice {
  if (typeof navigator === 'undefined') {
    return { kind: 'unknown' }
  }

  const navigatorWithUserAgentData = navigator as Navigator & {
    userAgentData?: { platform?: string; mobile?: boolean }
  }
  const hints = navigatorWithUserAgentData.userAgentData

  return detectVisitorDevice(
    hints?.platform || navigator.platform,
    navigator.userAgent,
    navigator.maxTouchPoints,
    Boolean(hints?.mobile),
  )
}

export function selectReleaseAsset(
  platform: DownloadPlatform,
  assets: ReleaseAsset[],
): ReleaseAsset | undefined {
  for (const matcher of assetMatchers[platform]) {
    const asset = assets.find(
      (candidate) => !candidate.name.endsWith('.sig') && matcher.test(candidate.name),
    )

    if (asset) {
      return asset
    }
  }

  return undefined
}

export function getSyncedDownloadUrl(
  platform: DownloadPlatform,
  manifest: SyncedDownloadManifest = syncedDownloads,
): string | null {
  const url = manifest?.platforms?.[platform]?.url
  if (typeof url !== 'string' || !url.startsWith(releaseDownloadPrefix)) {
    return null
  }
  return url
}

// Mainland China time zones, including the legacy aliases some systems still
// report. The app orders its own download sources by the same list.
export function isMainlandChinaTimeZone(timeZone: string | undefined): boolean {
  return ['Asia/Shanghai', 'Asia/Chongqing', 'Asia/Chungking', 'Asia/Harbin', 'Asia/Urumqi', 'Asia/Kashgar', 'PRC'].includes(
    timeZone ?? '',
  )
}

function currentTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return undefined
  }
}

async function fetchJson(url: string, fetchImpl: FetchDownloadMeta): Promise<Record<string, unknown> | null> {
  try {
    const response = await fetchImpl(url)
    if (!response.ok) {
      return null
    }

    const body = await response.json()
    return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

async function fetchMirrorAssets(fetchImpl: FetchDownloadMeta): Promise<ReleaseAsset[]> {
  const paths = (await fetchJson(mirrorIndexUrl, fetchImpl))?.paths
  if (!Array.isArray(paths)) {
    return []
  }

  return paths
    .filter((path): path is string => typeof path === 'string' && path.startsWith('releases/') && !path.includes('..'))
    .map((path) => ({ name: path.slice(path.lastIndexOf('/') + 1), browser_download_url: mirrorBaseUrl + path }))
}

async function resolveMirrorDownloadUrl(
  platform: DownloadPlatform,
  fetchImpl: FetchDownloadMeta,
): Promise<string | null> {
  return selectReleaseAsset(platform, await fetchMirrorAssets(fetchImpl))?.browser_download_url ?? null
}

// The installer a visitor picked by hand. In mainland China it comes from the mirror when the
// mirror has that exact file; Linux packages are not mirrored.
export async function resolvePackageUrl(
  file: ReleasePackage,
  { fetchRelease = (url) => fetch(url), timeZone = currentTimeZone() }: Pick<ResolveDownloadTargetOptions, 'fetchRelease' | 'timeZone'> = {},
): Promise<{ url: string; source: 'release' | 'mirror' }> {
  if (isMainlandChinaTimeZone(timeZone)) {
    const copy = (await fetchMirrorAssets(fetchRelease)).find(({ name }) => name === file.name)
    if (copy) return { url: copy.browser_download_url, source: 'mirror' }
  }
  return { url: file.url, source: 'release' }
}

function isValidResolvedTargetUrl(url: unknown): url is string {
  return (
    typeof url === 'string' &&
    (url.startsWith('/download/releases/') || url.startsWith(releaseDownloadPrefix))
  )
}

async function resolveEntryEndpointTarget(
  platform: DownloadPlatform,
  fetchImpl: FetchDownloadMeta,
): Promise<{ url: string; source: 'release' | 'mirror' } | null> {
  const payload = await fetchJson(`${getDownloadEntryUrl(platform)}?format=json`, fetchImpl)
  if (!payload || payload.ok !== true || !isValidResolvedTargetUrl(payload.url)) {
    return null
  }
  const source = payload.source === 'mirror' ? 'mirror' : 'release'
  return { url: payload.url, source }
}

export type DownloadResolution =
  | { ok: true; url: string; source: 'release' | 'mirror' }
  | { ok: false; reason: 'no-matching-asset' }

export interface ResolveDownloadTargetOptions {
  fetchRelease?: FetchDownloadMeta
  timeZone?: string | undefined
  manifest?: SyncedDownloadManifest
  checkEntryEndpoint?: boolean
}

// Resolve a matching installer URL from the release-synced manifest and
// mainland-China mirror without calling the GitHub API on click. When no
// matching package exists, stay on the website so the UI can offer Retry
// and View GitHub Releases explicitly instead of redirecting silently.
export async function resolveDownloadTarget(
  platform: DownloadPlatform,
  {
    fetchRelease = (url) => fetch(url),
    timeZone = currentTimeZone(),
    manifest = syncedDownloads,
    checkEntryEndpoint = false,
  }: ResolveDownloadTargetOptions = {},
): Promise<DownloadResolution> {
  const syncedUrl = getSyncedDownloadUrl(platform, manifest)
  const mainlandChina = isMainlandChinaTimeZone(timeZone)

  if (mainlandChina) {
    const mirrorUrl = await resolveMirrorDownloadUrl(platform, fetchRelease)
    if (mirrorUrl) {
      return { ok: true, url: mirrorUrl, source: 'mirror' }
    }
    if (syncedUrl) {
      return { ok: true, url: syncedUrl, source: 'release' }
    }
    if (checkEntryEndpoint) {
      const entryTarget = await resolveEntryEndpointTarget(platform, fetchRelease)
      if (entryTarget) {
        return { ok: true, ...entryTarget }
      }
    }
    return { ok: false, reason: 'no-matching-asset' }
  }

  if (syncedUrl) {
    return { ok: true, url: syncedUrl, source: 'release' }
  }

  if (checkEntryEndpoint) {
    const entryTarget = await resolveEntryEndpointTarget(platform, fetchRelease)
    if (entryTarget) {
      return { ok: true, ...entryTarget }
    }
  }

  const mirrorUrl = await resolveMirrorDownloadUrl(platform, fetchRelease)
  if (mirrorUrl) {
    return { ok: true, url: mirrorUrl, source: 'mirror' }
  }

  return { ok: false, reason: 'no-matching-asset' }
}

export function parseUnavailableDownloadParam(search: string): DownloadPlatform | null {
  try {
    const value = new URLSearchParams(search).get('download_unavailable')?.toLowerCase()
    if (value === 'macos' || value === 'mac') return 'macos'
    if (value === 'windows' || value === 'win') return 'windows'
    if (value === 'linux') return 'linux'
    return null
  } catch {
    return null
  }
}
