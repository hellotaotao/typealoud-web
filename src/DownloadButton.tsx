import { useEffect, useState } from 'react'
import { homeCopy } from './content/homeCopy'
import { localizedPath, type Locale } from './i18n'
import './DownloadButton.css'
import { detectDownloadPlatform, type DownloadPlatform } from './downloads'
import { useDownload, type DownloadPlacement } from './useDownload'

const downloadPlatforms = {
  macos: { label: 'Download for Mac', name: 'Mac' },
  windows: { label: 'Download for Windows', name: 'Windows' },
  linux: { label: 'Download for Linux', name: 'Linux' },
} as const

function getCurrentDownloadPlatform(): DownloadPlatform | null {
  if (typeof navigator === 'undefined') {
    return null
  }

  const navigatorWithUserAgentData = navigator as Navigator & {
    userAgentData?: { platform?: string; mobile?: boolean }
  }
  const hints = navigatorWithUserAgentData.userAgentData
  if (hints?.mobile) return null

  return detectDownloadPlatform(hints?.platform || navigator.platform, navigator.userAgent, navigator.maxTouchPoints)
}

export default function DownloadButton({ locale, placement, platformsHref = `${localizedPath('home', locale)}#platforms` }: { locale: Locale; placement: DownloadPlacement; platformsHref?: string }) {
  const t = homeCopy(locale)
  const [platform, setPlatform] = useState<DownloadPlatform | null>(null)
  useEffect(() => { setPlatform(getCurrentDownloadPlatform()) }, [])
  const { href, onClick, isResolving } = useDownload(platform, placement)
  const platformDetails = platform ? downloadPlatforms[platform] : null
  const label = t(platformDetails?.label ?? 'Choose your platform')

  return (
    <a
      className="download-button"
      href={platform ? href : platformsHref}
      aria-label={platformDetails ? t(`Download TypeAloud for ${platformDetails.name}`) : undefined}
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
  )
}

