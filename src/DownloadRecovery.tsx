import { homeCopy, type HomeCopyKey } from './content/homeCopy'
import type { DownloadPlatform } from './downloads'
import type { Locale } from './i18n'

const unavailableMessageByPlatform: Record<DownloadPlatform, HomeCopyKey> = {
  macos: 'No matching Mac installer is available right now.',
  windows: 'No matching Windows installer is available right now.',
  linux: 'No matching Linux installer is available right now.',
}

export default function DownloadRecovery({
  locale,
  platform,
  isResolving,
  releasePageUrl,
  onRetry,
  onOpenGitHubReleases,
}: {
  locale: Locale
  platform: DownloadPlatform
  isResolving: boolean
  releasePageUrl: string
  onRetry: () => void
  onOpenGitHubReleases: () => void
}) {
  const t = homeCopy(locale)

  return (
    <div className="download-recovery" role="status" aria-live="polite">
      <p className="download-recovery-message">{t(unavailableMessageByPlatform[platform])}</p>
      <div className="download-recovery-actions">
        <button
          type="button"
          className="download-recovery-retry"
          onClick={onRetry}
          disabled={isResolving}
        >
          {isResolving ? t('Retrying…') : t('Retry')}
        </button>
        <a
          className="download-recovery-link"
          href={releasePageUrl}
          onClick={onOpenGitHubReleases}
        >
          {t('View GitHub Releases')}
        </a>
      </div>
    </div>
  )
}
