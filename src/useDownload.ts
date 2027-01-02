import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { trackInstallerDownload, trackGitHubReleasesOpen, trackMicrosoftStoreOpen, trackPlatformPickerOpen } from './analytics'
import {
  getCurrentVisitorDevice,
  getDownloadEntryUrl,
  getSyncedDownloadUrl,
  releasePageUrl,
  resolveDownloadTarget,
  windowsStoreUrl,
  type DownloadPlatform,
  type DownloadResolution,
  type VisitorDevice,
} from './downloads'

export function useVisitorDevice(initialDevice?: VisitorDevice): VisitorDevice {
  const [device, setDevice] = useState<VisitorDevice>(initialDevice ?? { kind: 'unknown' })

  useEffect(() => {
    if (initialDevice) {
      setDevice(initialDevice)
      return
    }
    setDevice(getCurrentVisitorDevice())
  }, [initialDevice])

  return device
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to legacy textarea copy.
    }
  }

  if (typeof document === 'undefined' || !document.body) {
    return false
  }

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  textarea.style.pointerEvents = 'none'
  document.body.appendChild(textarea)
  textarea.select()

  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    document.body.removeChild(textarea)
  }
}

// Where a download link sits on the page, reported with download-flow events so
// placements can be compared. The page path is recorded by Web Analytics itself.
export type DownloadPlacement = 'header' | 'hero' | 'download-section' | 'platforms' | 'landing-hero' | 'landing-cta' | 'download-page'

export interface UseDownloadOptions {
  platformsHref?: string
  deviceKind?: VisitorDevice['kind']
  initialNoMatch?: boolean
  // Fetch the Windows installer instead of opening the Microsoft Store.
  directInstaller?: boolean
}

export async function executeDownloadAction({
  platform,
  placement,
  isRetry = false,
  resolve = (targetPlatform, retry) => resolveDownloadTarget(targetPlatform, { checkEntryEndpoint: retry }),
  navigate = (url) => window.location.assign(url),
}: {
  platform: DownloadPlatform
  placement: DownloadPlacement
  isRetry?: boolean
  resolve?: (platform: DownloadPlatform, isRetry: boolean) => Promise<DownloadResolution>
  navigate?: (url: string) => void
}): Promise<DownloadResolution> {
  const result = await resolve(platform, isRetry)
  if (result.ok) {
    trackInstallerDownload({
      platform,
      placement,
      source: result.source,
    })
    navigate(result.url)
    return result
  }

  return result
}

// Link props that start the synced installer for a platform through its fixed
// website entrypoint (/download/mac, /download/linux), open the Microsoft Store
// for Windows, or lead to the platform picker when no desktop platform is known.
export function useDownload(
  platform: DownloadPlatform | null,
  placement: DownloadPlacement,
  options: UseDownloadOptions = {},
) {
  const { platformsHref = '#platforms', deviceKind = platform ? 'desktop' : 'unknown', initialNoMatch = false, directInstaller = false } = options
  const opensStore = platform === 'windows' && !directInstaller
  const [isResolving, setIsResolving] = useState(false)
  const [noMatch, setNoMatch] = useState(initialNoMatch)
  const busyRef = useRef(false)

  useEffect(() => {
    setNoMatch(initialNoMatch)
  }, [initialNoMatch, platform])

  const href = opensStore ? windowsStoreUrl : platform ? getDownloadEntryUrl(platform) : platformsHref

  const startDownload = async (isRetry: boolean) => {
    if (!platform || busyRef.current) {
      return
    }

    busyRef.current = true
    setIsResolving(true)
    try {
      const result = await executeDownloadAction({
        platform,
        placement,
        isRetry,
      })
      setNoMatch(!result.ok)
    } finally {
      busyRef.current = false
      setIsResolving(false)
    }
  }

  const onClick = async (event: MouseEvent<HTMLAnchorElement>) => {
    if (!platform) {
      trackPlatformPickerOpen({
        placement,
        device: deviceKind,
        source: 'button',
      })
      return
    }

    // A plain link: the browser opens the Store page itself, in a new tab on modified clicks.
    if (opensStore) {
      trackMicrosoftStoreOpen({ placement })
      return
    }

    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      // Modified clicks navigate directly to /download/<slug> in a new tab/window.
      // Only count as an installer jump if we know a synced asset exists; otherwise
      // /download/<slug> returns to the site with ?download_unavailable=<platform>.
      if (getSyncedDownloadUrl(platform)) {
        trackInstallerDownload({ platform, placement, source: 'entry' })
      }
      return
    }

    event.preventDefault()
    await startDownload(false)
  }

  const retry = () => {
    void startDownload(true)
  }

  const onOpenGitHubReleases = () => {
    trackGitHubReleasesOpen({
      platform: platform ?? 'all',
      placement,
      reason: 'no-match',
    })
  }

  return {
    href,
    onClick,
    isResolving,
    // The Store link does not depend on a matching installer.
    noMatch: noMatch && !opensStore,
    retry,
    onOpenGitHubReleases,
    releasePageUrl,
  }
}
