import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DownloadButton from './DownloadButton'
import { AnalyticsEvents } from './analytics'
import { windowsStoreUrl } from './downloads'
import { executeDownloadAction } from './useDownload'

describe('DownloadButton states', () => {
  it('renders platform picker link when device is unknown', () => {
    const html = renderToStaticMarkup(<DownloadButton locale="zh" placement="hero" />)
    expect(html).toContain('href="/zh#platforms"')
    expect(html).toContain('选择下载平台')
    expect(html).not.toContain('复制电脑下载页链接')
  })

  it('renders fixed website entrypoints for Mac and Linux desktops', () => {
    expect(
      renderToStaticMarkup(
        <DownloadButton locale="en" placement="hero" initialDevice={{ kind: 'desktop', platform: 'macos' }} />,
      ),
    ).toContain('href="/download/mac"')

    expect(
      renderToStaticMarkup(
        <DownloadButton locale="en" placement="hero" initialDevice={{ kind: 'desktop', platform: 'linux' }} />,
      ),
    ).toContain('href="/download/linux"')
  })

  it('sends Windows desktops to the Microsoft Store from every placement', () => {
    for (const placement of ['header', 'hero', 'download-section', 'landing-hero', 'landing-cta'] as const) {
      for (const [locale, label, name] of [
        ['en', placement === 'header' ? 'Microsoft Store' : 'Get it from Microsoft Store', 'Get TypeAloud for Windows from Microsoft Store'],
        ['zh', placement === 'header' ? '微软商店' : '从微软商店安装', '从微软商店安装 Windows 版 TypeAloud'],
      ] as const) {
        const html = renderToStaticMarkup(
          <DownloadButton locale={locale} placement={placement} initialDevice={{ kind: 'desktop', platform: 'windows' }} initialNoMatch />,
        )
        expect(html).toContain(`href="${windowsStoreUrl}"`)
        expect(html).toContain(`<span>${label}</span>`)
        expect(html).toContain(`aria-label="${name}"`)
        expect(html).not.toContain('/download/windows')
        expect(html).not.toContain('download-recovery')
      }
    }
  })

  it('stays on the site and offers Retry and View GitHub Releases when no matching package exists', () => {
    const enHtml = renderToStaticMarkup(
      <DownloadButton
        locale="en"
        placement="hero"
        initialDevice={{ kind: 'desktop', platform: 'linux' }}
        initialNoMatch
      />,
    )
    expect(enHtml).toContain('No matching Linux installer is available right now.')
    expect(enHtml).toContain('Retry')
    expect(enHtml).toContain('View GitHub Releases')
    expect(enHtml).toContain('href="https://github.com/hellotaotao/typealoud/releases/latest"')

    const zhHtml = renderToStaticMarkup(
      <DownloadButton
        locale="zh"
        placement="hero"
        initialDevice={{ kind: 'desktop', platform: 'macos' }}
        initialNoMatch
      />,
    )
    expect(zhHtml).toContain('暂未找到匹配的 Mac 安装包。')
    expect(zhHtml).toContain('重试')
    expect(zhHtml).toContain('查看 GitHub 发布页')
  })

  it('renders desktop-only note, copy-link CTA, and manual platform picker on mobile', () => {
    const zhHtml = renderToStaticMarkup(
      <DownloadButton
        locale="zh"
        placement="hero"
        platformsHref="#platforms"
        initialDevice={{ kind: 'mobile' }}
      />,
    )
    expect(zhHtml).toContain('复制电脑下载页链接')
    expect(zhHtml).toContain('TypeAloud 仅支持电脑（macOS、Windows、Linux）。')
    expect(zhHtml).toContain('手动选择平台')
    expect(zhHtml).toContain('href="#platforms"')

    const enHtml = renderToStaticMarkup(
      <DownloadButton
        locale="en"
        placement="download-section"
        platformsHref="#platforms"
        initialDevice={{ kind: 'mobile' }}
      />,
    )
    expect(enHtml).toContain('Copy desktop download link')
    expect(enHtml).toContain('TypeAloud is for desktop computers only (macOS, Windows, Linux).')
    expect(enHtml).toContain('Choose a platform manually')
  })
})

describe('executeDownloadAction event separation', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('tracks Download Installer and navigates only when a matching package resolves', async () => {
    const va = vi.fn()
    vi.stubGlobal('window', { va })
    const navigate = vi.fn()

    const result = await executeDownloadAction({
      platform: 'macos',
      placement: 'hero',
      resolve: async () => ({ ok: true, url: 'https://github.com/hellotaotao/typealoud/releases/download/v1.25.1/TypeAloud_1.25.1_universal.dmg', source: 'release' }),
      navigate,
    })

    expect(result.ok).toBe(true)
    expect(navigate).toHaveBeenCalledOnce()
    expect(va).toHaveBeenCalledWith('event', {
      name: AnalyticsEvents.downloadInstaller,
      data: { platform: 'macos', placement: 'hero', source: 'release' },
    })
  })

  it('does not navigate or emit a download event when no matching package exists', async () => {
    const va = vi.fn()
    vi.stubGlobal('window', { va })
    const navigate = vi.fn()

    const result = await executeDownloadAction({
      platform: 'linux',
      placement: 'platforms',
      resolve: async () => ({ ok: false, reason: 'no-matching-asset' }),
      navigate,
    })

    expect(result).toEqual({ ok: false, reason: 'no-matching-asset' })
    expect(navigate).not.toHaveBeenCalled()
    expect(va).not.toHaveBeenCalled()
  })
})
