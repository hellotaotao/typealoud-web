import { useState, type MouseEvent } from 'react'
import { trackEvent } from './analytics'
import { getFallbackDownloadUrl, releasePageUrl, resolveLatestDownloadUrl, type DownloadPlatform } from './downloads'

// Where a download link sits on the page, reported with the Download event so
// buttons can be compared. The page path is recorded by Web Analytics itself.
export type DownloadPlacement = 'header' | 'hero' | 'download-section' | 'platforms' | 'landing-hero' | 'landing-cta'

// Link props that start the newest installer for a platform. The href is the
// release page, so the link still works without JavaScript or with a modifier key.
export function useDownload(platform: DownloadPlatform | null, placement: DownloadPlacement) {
  const [isResolving, setIsResolving] = useState(false)
  const href = platform ? getFallbackDownloadUrl(platform) : releasePageUrl

  const onClick = async (event: MouseEvent<HTMLAnchorElement>) => {
    // Every click counts, including ones that open the release page in a new tab.
    if (!isResolving) {
      trackEvent('Download', { platform: platform ?? 'unknown', placement })
    }

    if (
      !platform ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }

    event.preventDefault()
    if (isResolving) {
      return
    }

    setIsResolving(true)
    try {
      const downloadUrl = await resolveLatestDownloadUrl(platform)
      window.location.assign(downloadUrl)
    } finally {
      // An installer download may leave this document open.
      setIsResolving(false)
    }
  }

  return { href, onClick, isResolving }
}
