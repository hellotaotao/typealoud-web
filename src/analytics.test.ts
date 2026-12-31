import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AnalyticsEvents,
  trackCopyDesktopLink,
  trackEvent,
  trackGitHubReleasesOpen,
  trackInstallerDownload,
  trackMicrosoftStoreOpen,
  trackPlatformPickerOpen,
} from './analytics'

describe('trackEvent and download-flow analytics', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('queues a Vercel Web Analytics custom event', () => {
    const va = vi.fn()
    vi.stubGlobal('window', { va })
    trackEvent('Download', { platform: 'macos', placement: 'hero' })
    expect(va).toHaveBeenCalledWith('event', { name: 'Download', data: { platform: 'macos', placement: 'hero' } })
  })

  it('separates platform picker open, installer jump, Microsoft Store jump, and GitHub releases jump into distinct events', () => {
    const va = vi.fn()
    vi.stubGlobal('window', { va })

    trackPlatformPickerOpen({ placement: 'hero', device: 'unknown', source: 'button' })
    trackInstallerDownload({ platform: 'macos', placement: 'hero', source: 'release' })
    trackMicrosoftStoreOpen({ placement: 'hero' })
    trackGitHubReleasesOpen({ platform: 'macos', placement: 'platforms', reason: 'no-match' })
    trackCopyDesktopLink({ placement: 'hero' })

    expect(va.mock.calls).toEqual([
      ['event', { name: AnalyticsEvents.openPlatformPicker, data: { placement: 'hero', device: 'unknown', source: 'button' } }],
      ['event', { name: AnalyticsEvents.downloadInstaller, data: { platform: 'macos', placement: 'hero', source: 'release' } }],
      ['event', { name: 'Open Microsoft Store', data: { platform: 'windows', placement: 'hero' } }],
      ['event', { name: AnalyticsEvents.openGitHubReleases, data: { platform: 'macos', placement: 'platforms', reason: 'no-match' } }],
      ['event', { name: AnalyticsEvents.copyDesktopLink, data: { placement: 'hero' } }],
    ])
  })

  it('sends the same click to Google Analytics under a valid event name', () => {
    const gtag = vi.fn()
    vi.stubGlobal('window', { gtag, va: () => { throw new Error('blocked') } })

    trackInstallerDownload({ platform: 'macos', placement: 'hero', source: 'release' })
    trackMicrosoftStoreOpen({ placement: 'hero' })

    expect(gtag.mock.calls).toEqual([
      ['event', 'download_installer', { platform: 'macos', placement: 'hero', click_source: 'release' }],
      ['event', 'open_microsoft_store', { platform: 'windows', placement: 'hero' }],
    ])
  })

  it('does nothing when the analytics queue is missing', () => {
    vi.stubGlobal('window', {})
    expect(() => trackEvent('Download')).not.toThrow()
  })

  it('swallows errors from the analytics script', () => {
    vi.stubGlobal('window', { va: () => { throw new Error('blocked') } })
    expect(() => trackEvent('Download')).not.toThrow()
  })
})
