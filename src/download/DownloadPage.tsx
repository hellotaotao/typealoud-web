import { type MouseEvent, type ReactNode } from 'react'
import syncedDownloads from '../content/downloads.json'
import { localizedPath, type Locale } from '../i18n'
import { releasePageUrl, resolvePackageUrl, windowsStoreUrl, type PackageId, type ReleasePackage } from '../downloads'
import { trackGitHubReleasesOpen, trackInstallerDownload, trackMicrosoftStoreOpen } from '../analytics'
import SiteHeader from '../SiteHeader'
import DownloadButton from '../DownloadButton'
import GuideLinks from '../landing/GuideLinks'
import MoreAppsLink from '../MoreAppsLink'
import '../updates/UpdatesPage.css'
import '../landing/LandingPage.css'
import './DownloadPage.css'

const packages: Partial<Record<PackageId, ReleasePackage>> = syncedDownloads.packages
const placement = 'download-page'
const linuxFormats = [
  { id: 'deb', label: 'deb', command: (name: string) => `sudo apt install ./${name}` },
  { id: 'rpm', label: 'rpm', command: (name: string) => `sudo dnf install ./${name}` },
  { id: 'appimage', label: 'AppImage', command: (name: string) => `chmod +x ${name}\n./${name}` },
] as const
const linuxProcessors = [
  { id: 'x64', uname: 'x86_64' },
  { id: 'arm64', uname: 'aarch64' },
] as const

function PackageLink({ id, children }: { id: PackageId; children: ReactNode }) {
  const file = packages[id]
  if (!file) return null

  const onClick = async (event: MouseEvent<HTMLAnchorElement>) => {
    const platform = id.split('-')[0]
    // Modified clicks keep the browser's own behaviour, such as opening a new tab.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      trackInstallerDownload({ platform, placement, source: 'release', package: id })
      return
    }
    event.preventDefault()
    const { url, source } = await resolvePackageUrl(file)
    trackInstallerDownload({ platform, placement, source, package: id })
    window.location.assign(url)
  }

  return (
    <a className="package-link" href={file.url} onClick={onClick}>
      <span>{children}</span>
      {file.size && <small>{Math.round(file.size / 1e6)} MB</small>}
    </a>
  )
}

export default function DownloadPage({ locale = 'en' }: { locale?: Locale }) {
  const zh = locale === 'zh'
  const home = localizedPath('home', locale)
  const version = syncedDownloads.version.replace(/^v/, '')
  // A fixed time zone keeps the prerendered date and the visitor's the same.
  const released = new Date(syncedDownloads.publishedAt).toLocaleDateString(zh ? 'zh-CN' : 'en-GB', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
  const windowsArm = Boolean(packages['windows-arm64-exe'])
  const processors = linuxProcessors.filter(({ id }) => linuxFormats.some((format) => packages[`linux-${id}-${format.id}`]))

  return (
    <div className="updates-shell landing-shell" lang={zh ? 'zh-CN' : 'en'}>
      <a className="updates-skip" href="#main">{zh ? '跳至正文' : 'Skip to content'}</a>
      <SiteHeader locale={locale} page="download" />
      <main id="main" tabIndex={-1}>
        <section className="updates-hero landing-hero" aria-labelledby="download-page-title">
          <h1 id="download-page-title">{zh ? '下载 TypeAloud' : 'Download TypeAloud'}</h1>
          <p>{zh ? '适用于 macOS、Windows 和 Linux。免费，无需账号。' : 'For macOS, Windows and Linux. Free, no account needed.'}</p>
          <div className="landing-actions">
            <DownloadButton locale={locale} placement={placement} platformsHref="#platforms" />
          </div>
          <p className="download-version">
            <strong>{zh ? `最新版本 ${version}` : `Latest version ${version}`}</strong>
            <span>{released}</span>
            <a href={localizedPath('changelog', locale)}>{zh ? '更新内容' : 'What’s new'}</a>
          </p>
          <nav className="download-jump" aria-label={zh ? '选择系统' : 'Choose a system'}>
            <a href="#macos">macOS</a>
            <a href="#windows">Windows</a>
            <a href="#linux">Linux</a>
            <a href="#after-install">{zh ? '开始使用' : 'Get started'}</a>
          </nav>
        </section>
        <div className="landing-body download-body" id="platforms">
          <section className="landing-section" id="macos" aria-labelledby="macos-title">
            <h2 id="macos-title">macOS</h2>
            <p>{zh ? '支持 Apple 芯片和 Intel。本地转写需要 macOS 13.3 或更高版本。' : 'For Apple silicon and Intel. On-device transcription requires macOS 13.3 or later.'}</p>
            <div className="package-list"><PackageLink id="macos-dmg">{zh ? '下载 Mac 版（.dmg）' : 'Download for Mac (.dmg)'}</PackageLink></div>
            <ol>
              <li>{zh ? '打开下载的 .dmg，把 TypeAloud 拖进“应用程序”。' : 'Open the .dmg and drag TypeAloud into Applications.'}</li>
              <li>{zh ? '打开 TypeAloud，按提示授予“麦克风”和“辅助功能”权限。' : 'Open TypeAloud and grant Microphone and Accessibility access when prompted.'}</li>
            </ol>
          </section>

          <section className="landing-section" id="windows" aria-labelledby="windows-title">
            <h2 id="windows-title">Windows</h2>
            <h3>{zh ? '微软商店（推荐）' : 'Microsoft Store (recommended)'}</h3>
            <p>{zh ? '支持 Intel、AMD 和 ARM 处理器。需要 Windows 10 1809 或更高版本。通过商店自动更新。' : 'For Intel, AMD and ARM PCs. Requires Windows 10 version 1809 or later. Updates through the Store.'}</p>
            <div className="package-list">
              <a className="package-link" href={windowsStoreUrl} onClick={() => trackMicrosoftStoreOpen({ placement })}><span>{zh ? '从微软商店安装' : 'Get it from Microsoft Store'}</span></a>
            </div>
            <h3>{zh ? '安装包' : 'Direct installers'}</h3>
            <p>{windowsArm
              ? (zh ? '.msi 适用于企业部署。' : 'Use the .msi for managed deployment.')
              : (zh ? '支持 Intel 和 AMD 处理器，ARM 电脑请从微软商店安装。.msi 适用于企业部署。' : 'For Intel and AMD PCs; on ARM, use the Microsoft Store. Use the .msi for managed deployment.')}</p>
            {windowsArm && <h4>{zh ? 'x64（Intel、AMD）' : 'x64 (Intel, AMD)'}</h4>}
            <div className="package-list">
              <PackageLink id="windows-exe">{zh ? '安装程序（.exe）' : 'Installer (.exe)'}</PackageLink>
              <PackageLink id="windows-msi">{zh ? 'MSI 包（.msi）' : 'MSI package (.msi)'}</PackageLink>
            </div>
            {windowsArm && (
              <>
                <h4>ARM64</h4>
                <div className="package-list">
                  <PackageLink id="windows-arm64-exe">{zh ? '安装程序（.exe）' : 'Installer (.exe)'}</PackageLink>
                  <PackageLink id="windows-arm64-msi">{zh ? 'MSI 包（.msi）' : 'MSI package (.msi)'}</PackageLink>
                </div>
              </>
            )}
            <p>{zh ? '安装包未经代码签名。如果出现 SmartScreen 提示，请点击“更多信息”，再点击“仍要运行”。' : 'These installers are not code-signed. If SmartScreen appears, select More info, then Run anyway.'}</p>
          </section>

          <section className="landing-section" id="linux" aria-labelledby="linux-title">
            <h2 id="linux-title">Linux</h2>
            <p>{zh ? '实验性支持，目前仅在虚拟机中测试过。' : 'Experimental. Tested only in virtual machines so far.'}</p>
            {processors.length > 1 && (
              <p>{zh ? <>在终端运行 <code>uname -m</code> 可查看处理器类型：<code>x86_64</code> 对应 x64，<code>aarch64</code> 对应 ARM64。</> : <>To check your processor, run <code>uname -m</code> in a terminal: <code>x86_64</code> is x64, <code>aarch64</code> is ARM64.</>}</p>
            )}
            <ul>
              <li><strong>deb</strong>{zh ? '：Ubuntu、Debian、Linux Mint 等。' : ': Ubuntu, Debian, Linux Mint and similar.'}</li>
              <li><strong>rpm</strong>{zh ? '：Fedora 等。' : ': Fedora and similar.'}</li>
              <li><strong>AppImage</strong>{zh ? '：其他发行版，无需安装。' : ': other distributions, no installation needed.'}</li>
            </ul>
            {processors.map(({ id: processor, uname }) => (
              <div key={processor}>
                <h3>{processor === 'x64' ? (zh ? 'x64（Intel、AMD）' : 'x64 (Intel, AMD)') : 'ARM64'} <code>{uname}</code></h3>
                <div className="package-list">
                  {linuxFormats.map(({ id, label }) => <PackageLink key={id} id={`linux-${processor}-${id}`}>{label}</PackageLink>)}
                </div>
                <details className="install-commands">
                  <summary>{zh ? '安装命令' : 'Install commands'}</summary>
                  <p>{zh ? '在下载文件夹中打开终端并运行：' : 'Open a terminal in your downloads folder and run:'}</p>
                  {linuxFormats.map(({ id, label, command }) => {
                    const file = packages[`linux-${processor}-${id}`]
                    return file && <div key={id}><strong>{label}</strong><pre tabIndex={0}><code>{command(file.name)}</code></pre></div>
                  })}
                </details>
              </div>
            ))}
            <h3>{zh ? '系统要求' : 'System requirements'}</h3>
            <ul>
              <li>{zh ? '桌面：X11，或 GNOME 48 及以上的 Wayland（Ubuntu 25.10 起）。Ubuntu 24.04 请在登录界面右下角的齿轮里选“Ubuntu on Xorg”。' : 'Desktop: X11, or Wayland with GNOME 48 or later (Ubuntu 25.10 and up). On Ubuntu 24.04, choose “Ubuntu on Xorg” from the gear menu on the sign-in screen.'}</li>
              <li>{zh ? `本地转写：x64 需要 Ubuntu 22.04、Debian 12 或更新的系统${processors.length > 1 ? '；ARM64 需要 Ubuntu 24.04、Debian 13 或更新的系统' : ''}。` : `On-device transcription: Ubuntu 22.04, Debian 12 or newer on x64${processors.length > 1 ? '; Ubuntu 24.04, Debian 13 or newer on ARM64' : ''}.`}</li>
              <li>{zh ? 'Wayland：首次使用时，在系统弹出的第二个授权窗口中打开“允许远程交互”，然后点击“分享”。' : 'Wayland: on first use, turn on Allow Remote Interaction in the second system dialog, then select Share.'}</li>
              <li>{zh ? <>AppImage 提示缺少 FUSE 时，在命令末尾加上 <code>--appimage-extract-and-run</code>。</> : <>If the AppImage says FUSE is missing, add <code>--appimage-extract-and-run</code> to the end of the command.</>}</li>
            </ul>
          </section>

          <section className="landing-section" id="after-install" aria-labelledby="after-title">
            <h2 id="after-title">{zh ? '开始使用' : 'Get started'}</h2>
            <ol>
              <li>{zh ? '首次打开时，按引导下载语音模型（约 1 GB）。下载完成后即可离线使用。' : 'On first launch, follow the guide to download the speech model (about 1 GB). After that, dictation works offline.'}</li>
              <li>{zh ? '按住快捷键说话，松开后文字出现在光标处。默认快捷键：Mac 为右 Command，Windows 为 Ctrl+Win，Linux 为 Ctrl+Shift（Wayland 为 Ctrl+Shift+空格）。' : 'Hold the dictation key, speak, and release; the text appears at your cursor. Defaults: right Command on a Mac, Ctrl+Win on Windows, Ctrl+Shift on Linux (Ctrl+Shift+Space on Wayland).'}</li>
            </ol>
            <p>
              {zh ? '更新内容与历史版本：' : 'Release notes and older versions: '}
              <a href={localizedPath('changelog', locale)}>{zh ? '更新日志' : 'changelog'}</a>{zh ? '、' : ', '}
              <a href={releasePageUrl} onClick={() => trackGitHubReleasesOpen({ platform: 'all', placement, reason: 'manual' })}>GitHub Releases</a>{zh ? '。' : '.'}
            </p>
          </section>
        </div>
      </main>
      <GuideLinks locale={locale} />
      <footer className="updates-footer"><a href={home} className="updates-brand">TypeAloud</a><p>{zh ? '你的声音，留在你的设备上。' : 'Your voice. On your device.'}</p><a href={localizedPath('privacy', locale)}>{zh ? '隐私政策' : 'Privacy policy'}</a><MoreAppsLink locale={locale} /></footer>
    </div>
  )
}
