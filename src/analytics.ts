// Custom events for Vercel Web Analytics. index.html loads the insights script
// and defines a window.va queue, so calls made before the script loads are kept.
// Same wire format as track() in @vercel/analytics.
type EventData = Record<string, string>

declare global {
  interface Window {
    va?: (command: 'event', payload: { name: string; data?: EventData }) => void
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

export function trackEvent(name: string, data?: EventData): void {
  try {
    window.va?.('event', { name, data })
  } catch {
    // Analytics must never block a download.
  }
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
