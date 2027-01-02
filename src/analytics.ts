// Custom events for Google Analytics and Vercel Web Analytics. index.html loads
// both scripts and defines the window.gtag and window.va queues, so calls made
// before a script loads are kept. Vercel's Hobby plan drops custom events, so
// Google Analytics is the record to read.
type EventData = Record<string, string>

declare global {
  interface Window {
    va?: (command: 'event', payload: { name: string; data?: EventData }) => void
    gtag?: (command: 'event', name: string, params?: EventData) => void
  }
}

export const AnalyticsEvents = {
  openPlatformPicker: 'Open Platform Picker',
  downloadInstaller: 'Download Installer',
  openMicrosoftStore: 'Open Microsoft Store',
  openGitHubReleases: 'Open GitHub Releases',
  copyDesktopLink: 'Copy Desktop Link',
  openVoicely: 'Open Voicely',
  openMoreApps: 'Open More Apps',
} as const

// Google Analytics event names allow only letters, digits and underscores, and
// `source` is a reserved campaign field there, so it is sent as `click_source`.
function toGoogleEvent(name: string, data: EventData = {}): [string, EventData] {
  const { source, ...params } = data
  if (source) params.click_source = source
  return [name.toLowerCase().replace(/[^a-z0-9]+/g, '_'), params]
}

export function trackEvent(name: string, data?: EventData): void {
  // Analytics must never block a download, and one failing must not stop the other.
  try {
    window.va?.('event', { name, data })
  } catch { /* ignored */ }
  try {
    window.gtag?.('event', ...toGoogleEvent(name, data))
  } catch { /* ignored */ }
}

export function trackPlatformPickerOpen(data: {
  placement: string
  device: string
  source: string
}): void {
  trackEvent(AnalyticsEvents.openPlatformPicker, data)
}

export function trackInstallerDownload(data: {
  platform: string
  placement: string
  source: 'release' | 'mirror' | 'entry'
  // Which installer, when the visitor picked one by hand on the download page.
  package?: string
}): void {
  trackEvent(AnalyticsEvents.downloadInstaller, data)
}

// Windows downloads leave for the Microsoft Store, so they are counted apart from installer downloads.
export function trackMicrosoftStoreOpen(data: { placement: string }): void {
  trackEvent(AnalyticsEvents.openMicrosoftStore, { platform: 'windows', ...data })
}

export function trackGitHubReleasesOpen(data: {
  platform: string
  placement: string
  reason: 'no-match' | 'manual'
}): void {
  trackEvent(AnalyticsEvents.openGitHubReleases, data)
}

export function trackCopyDesktopLink(data: { placement: string }): void {
  trackEvent(AnalyticsEvents.copyDesktopLink, data)
}

// Clicks on the Voicely recommendation near the bottom of the home page.
export function trackVoicelyOpen(data: { target: 'app-store' | 'website'; locale: string }): void {
  trackEvent(AnalyticsEvents.openVoicely, data)
}

// Clicks on the footer link to the hub page listing the developer's other apps.
export function trackMoreAppsOpen(data: { locale: string }): void {
  trackEvent(AnalyticsEvents.openMoreApps, data)
}
