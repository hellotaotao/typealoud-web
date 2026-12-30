import { useEffect, useRef, useState } from 'react'
import { trackCopyDesktopLink, trackPlatformPickerOpen } from './analytics'
import { homeCopy } from './content/homeCopy'
import { localizedPath, type Locale } from './i18n'
import './DownloadButton.css'
import {
  getDesktopDownloadPageUrl,
  type DownloadPlatform,
  type VisitorDevice,
} from './downloads'
import DownloadRecovery from './DownloadRecovery'
import { copyTextToClipboard, useDownload, useVisitorDevice, type DownloadPlacement } from './useDownload'

const downloadPlatforms = {
  macos: { label: 'Download for Mac', shortLabel: 'Download for Mac', accessibleLabel: 'Download TypeAloud for Mac' },
  windows: { label: 'Get it from Microsoft Store', shortLabel: 'Microsoft Store', accessibleLabel: 'Get TypeAloud for Windows from Microsoft Store' },
  linux: { label: 'Download for Linux', shortLabel: 'Download for Linux', accessibleLabel: 'Download TypeAloud for Linux' },
} as const

export default function DownloadButton({
  locale,
  placement,
  platformsHref = `${localizedPath('home', locale)}#platforms`,
  initialDevice,
  initialNoMatch = false,
}: {
  locale: Locale
  placement: DownloadPlacement
  platformsHref?: string
  initialDevice?: VisitorDevice
  initialNoMatch?: boolean
}) {
  const t = homeCopy(locale)
  const device = useVisitorDevice(initialDevice)
  const platform: DownloadPlatform | null = device.kind === 'desktop' ? device.platform : null
  const {
    href,
    onClick,
    isResolving,
    noMatch,
    retry,
    onOpenGitHubReleases,
    releasePageUrl,
  } = useDownload(platform, placement, {
    platformsHref,
    deviceKind: device.kind,
    initialNoMatch,
  })

  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const desktopUrl = getDesktopDownloadPageUrl(locale)

  const handleCopyDesktopLink = async () => {
    trackCopyDesktopLink({ placement })
    const copied = await copyTextToClipboard(desktopUrl)
    setCopyStatus(copied ? 'copied' : 'failed')

    if (copied && typeof window !== 'undefined') {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopyStatus('idle')
      }, 3000)
    }
  }

  if (device.kind === 'mobile') {
    return (
      <div className="download-control download-control-mobile">
        <button
          type="button"
          className="download-button download-button-copy"
          onClick={handleCopyDesktopLink}
        >
          <svg className="download-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 15 15 9M11 6l1.5-1.5a4.2 4.2 0 0 1 6 6L17 12M13 18l-1.5 1.5a4.2 4.2 0 0 1-6-6L7 12" />
          </svg>
          <span>{t(copyStatus === 'copied' ? 'Desktop download link copied' : 'Copy desktop download link')}</span>
        </button>
        {placement !== 'header' && (
          <div className="download-mobile-note">
            <p className="download-desktop-only">
              {t('TypeAloud is for desktop computers only (macOS, Windows, Linux).')}
            </p>
            <p className="download-mobile-feedback" role="status" aria-live="polite">
              {copyStatus === 'copied'
                ? t('Link copied. Open it on your computer to download.')
                : copyStatus === 'failed'
                  ? `${t('Could not copy automatically. Copy this link:')} ${desktopUrl}`
                  : null}
            </p>
            <a
              className="download-manual-platforms"
              href={platformsHref}
              onClick={() => trackPlatformPickerOpen({
                placement,
                device: 'mobile',
                source: 'manual-picker',
              })}
            >
              {t('Choose a platform manually')}
            </a>
          </div>
        )}
      </div>
    )
  }

  const platformDetails = platform ? downloadPlatforms[platform] : null
  // The header has no room for the full Store label at narrow desktop widths.
  const label = t(platformDetails?.[placement === 'header' ? 'shortLabel' : 'label'] ?? 'Choose your platform')

  return (
    <div className="download-control">
      <a
        className="download-button"
        href={href}
        aria-label={platformDetails ? t(platformDetails.accessibleLabel) : undefined}
        aria-busy={isResolving || undefined}
        onClick={onClick}
      >
        {platform === 'macos' ? (
          <img src="/apple-logo.png" alt="" width="26" height="27" />
        ) : (
          <svg className="download-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3v12m0 0 5-5m-5 5-5-5M5 21h14" />
          </svg>
        )}
        <span>{isResolving ? t('Preparing download…') : label}</span>
      </a>
      {platform && noMatch && (
        <DownloadRecovery
          locale={locale}
          platform={platform}
          isResolving={isResolving}
          releasePageUrl={releasePageUrl}
          onRetry={retry}
          onOpenGitHubReleases={onOpenGitHubReleases}
        />
      )}
    </div>
  )
}
