import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App, { WindowsDirectInstaller } from './App'
import { windowsStoreUrl } from './downloads'

describe('TypeAloud launch page', () => {
  it('links to product updates from the header and mobile-visible footer', () => {
    const html = renderToStaticMarkup(<App />)
    expect(html.match(/href="\/updates"/g)).toHaveLength(2)
    expect(html.match(/<footer[\s\S]*?<\/footer>/)?.[0]).toContain('href="/updates"')
  })

  for (const locale of ['en', 'zh'] as const) {
    it(`shows the Open Source Alternatives listing badge on the ${locale} home page`, () => {
      const html = renderToStaticMarkup(<App locale={locale} />)
      expect(html).toContain('<a href="https://www.opensourcealternatives.to"><img src="https://www.opensourcealternatives.to/badge-osa.svg"')
    })
  }

  for (const locale of ['en', 'zh'] as const) {
    it(`links the featured ${locale} guides from the page body and the roundup from the header`, () => {
      const html = renderToStaticMarkup(<App locale={locale} />)
      const main = html.match(/<main\b[\s\S]*?<\/main>/)?.[0] ?? ''
      const prefix = locale === 'zh' ? '/zh/' : '/'
      const featured = locale === 'zh'
        ? ['best-dictation-apps-mac', 'best-chinese-voice-input-mac', 'chinese-english-dictation', 'offline-dictation-mac']
        : ['best-dictation-apps-mac', 'chinese-english-dictation', 'offline-dictation-mac', 'free-dictation-mac']
      for (const id of featured) expect(main).toContain(`href="${prefix}${id}"`)
      expect(main).toContain('href="#guides"')
      expect(html).toContain('id="guides"')
      expect(html.match(/<header\b[\s\S]*?<\/header>/)?.[0]).toContain(`href="${prefix}best-dictation-apps-mac"`)
    })
  }

  for (const locale of ['en', 'zh'] as const) {
    it(`recommends Voicely below the ${locale} page body with tagged links`, () => {
      const html = renderToStaticMarkup(<App locale={locale} />)
      const promo = html.match(/<aside class="more-app"[\s\S]*?<\/aside>/)?.[0] ?? ''
      expect(promo).toContain('href="https://apps.apple.com/app/id6746871154?pt=127887805&amp;ct=typealoud-web&amp;mt=8"')
      const site = locale === 'zh' ? 'https://voicely.taotao.au/zh-hans/' : 'https://voicely.taotao.au/'
      expect(promo).toContain(`href="${site}?utm_source=typealoud&amp;utm_medium=referral"`)
      expect(html.indexOf(promo)).toBeGreaterThan(html.indexOf('</main>'))
    })
  }

  for (const locale of ['en', 'zh'] as const) {
    it(`links the ${locale} home footer to the other apps with a referral tag`, () => {
      const footer = renderToStaticMarkup(<App locale={locale} />).match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? ''
      const lang = locale === 'zh' ? 'lang=zh&amp;' : ''
      expect(footer).toContain(`href="https://taotao.au/?${lang}utm_source=typealoud&amp;utm_medium=referral"`)
    })
  }

  it('renders the local-first hero and primary path', () => {
    const html = renderToStaticMarkup(<App />)

    expect(html).toContain('Local transcription.')
    expect(html).toContain('No account · No subscription · Works offline after model download')
    expect(html).toContain('No subscription.')
    expect(html).toContain('Optional cloud transcription · Bring your own API key.')
    expect(html).toContain('Hold. Speak. Release.')
    expect(html).not.toContain('Download for Mac')
    expect(html).toContain('Choose your platform')
    expect(html).toContain('href="#platforms"')
    expect(html).toContain('id="platforms"')
    expect(html).toContain('All platforms')
    expect(html).toContain('href="/download/mac"')
    expect(html).toContain(`href="${windowsStoreUrl}"`)
    expect(html).toContain('href="/download/linux"')
    expect(html).toContain('href="#workflow"')
  })

  for (const locale of ['en', 'zh'] as const) {
    it(`sends the ${locale} Windows card to the Microsoft Store and drops the unsigned-installer note`, () => {
      const card = renderToStaticMarkup(<App locale={locale} />).match(/<li class="platform-card platform-windows[\s\S]*?<\/li>/)?.[0] ?? ''
      expect(card).toContain(`href="${windowsStoreUrl}"`)
      const note = card.match(/<p class="platform-caveat">([^<]*)<\/p>/)?.[1]
      expect(note).toBe(locale === 'zh' ? '通过微软商店安装和更新。' : 'Installs and updates through Microsoft Store.')
    })

    it(`keeps an optional ${locale} direct installer link that says it is unsigned`, () => {
      const html = renderToStaticMarkup(<WindowsDirectInstaller locale={locale} />)
      expect(html).toContain('href="/download/windows"')
      expect(html).toContain('SmartScreen')
    })
  }

  it('uses the real brand, product, and waveform assets', () => {
    const html = renderToStaticMarkup(<App />)

    expect(html).toContain('src="/typealoud-icon.png"')
    expect(html).toContain('src="/typealoud-waveform.webp"')
  })

  it('uses full-scene artwork with product detail in the hero', () => {
    const html = renderToStaticMarkup(<App />)
    const hero = html.match(/<section class="hero-section illustrated-hero"[\s\S]*?<\/section>/)?.[0] ?? ''
    expect(hero).toContain('src="/typealoud-home-hero.webp"')
    expect(hero).toContain('width="1904" height="826"')
    expect(hero).toContain('class="hero-product-peek"')
    expect(hero).toContain('class="dictation-demo"')
  })

  it('shows the any-app illustration before capabilities', () => {
    const html = renderToStaticMarkup(<App />)
    const product = html.match(/<section class="product-section"[\s\S]*?<\/section>/)?.[0] ?? ''
    const scenePosition = product.indexOf('class="ill apps-scene"')
    expect(scenePosition).toBeGreaterThan(-1)
    expect(product.indexOf('class="capability-list"')).toBeGreaterThan(scenePosition)
    expect(product).not.toContain('typealoud-app-settings.png')
  })

  it('has no layout preview controls', () => {
    const html = renderToStaticMarkup(<App />)
    expect(html).not.toContain('preview-toolbar')
    expect(html).not.toContain('?preview=')
  })

  it('keeps navigation and download actions accessible', () => {
    const html = renderToStaticMarkup(<App />)

    expect(html).toContain('aria-label="Primary navigation"')
    expect(html).toContain('aria-label="Download TypeAloud for Mac"')
    expect(html).toContain('href="/download/mac"')
    expect(html).toContain(`href="${windowsStoreUrl}"`)
    expect(html).toContain('href="/download/linux"')
    expect(html).toContain(
      'href="https://github.com/hellotaotao/typealoud/releases/latest"',
    )
    expect(html).toContain('aria-labelledby="workflow-title"')
    expect(html).toContain('aria-labelledby="privacy-title"')
  })

  it('explains recovery and practical desktop controls', () => {
    const html = renderToStaticMarkup(<App />)

    expect(html).toContain(
      'Copy saved transcripts from History. If transcription fails and audio was saved, retry it with your current engine.',
    )
    expect(html).toContain('Uses your system’s default microphone')
    expect(html).toContain('Press Escape to cancel')
    expect(html).toContain('Runs quietly from the menu bar')
  })

  it('makes the cloud privacy boundary explicit', () => {
    const html = renderToStaticMarkup(<App />)

    expect(html).toContain(
      'Optional cloud transcription sends the recording to OpenRouter or OpenAI using your own API key.',
    )
    expect(html).toContain('Optional AI polish sends the transcript and dictionary words, not recordings or your history')
    expect(html).toContain('It does not go through a TypeAloud relay.')
  })

  it('leads with local ownership rather than cloud engine selection', () => {
    const html = renderToStaticMarkup(<App />)

    expect(html).toContain('Your words stay on your device.')
    expect(html).toContain('In local mode')
    expect(html).toContain('Works offline')
    expect(html).toContain('No subscription or word limits')
    expect(html).toContain('Local transcription. No signup.')
    expect(html).not.toContain('Available transcription engines')
  })

  it('explains experimental models and no longer advertises translation', () => {
    const html = renderToStaticMarkup(<App />)
    expect(html).not.toContain('Shift+Alt')
    expect(html).toContain('Nemotron')
    expect(html).toContain('experimental')
    expect(html).not.toContain('Local by default')
  })

  it('states local transcription requirements before download', () => {
    const html = renderToStaticMarkup(<App />)

    expect(html).toContain('macOS primary')
    expect(html).toContain('Local dictation on Mac and Windows; fastest on Apple Silicon')
    expect(html).toContain('~1 GB download for Qwen3-ASR 0.6B')
    expect(html).toContain('Microphone required · Accessibility permission on macOS')
  })
})


describe('localized launch page', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('translates every section and navigation into Chinese', () => {
    const html = renderToStaticMarkup(<App locale="zh" />)
    for (const text of ['跳到正文', '按住，说话，松开。', '随时待命，不打扰工作。', '你的话，留在你的设备上。', '适配你的桌面平台。', '主要测试平台', 'Windows', 'Linux', '本地转写，无需云端。', '更新日志', '本地模式无需注册或 API key', '重构这个函数，保留原来的 error handling。']) {
      expect(html).toContain(text)
    }
    expect(html).toContain('href="/zh/updates"')
    expect(html).toContain('href="#workflow"')
    expect(html).toContain('aria-label="主要导航"')
    expect(html).toContain('aria-label="下载 Mac 版 TypeAloud"')
    expect(html).toContain('录音发送给 OpenRouter 或 OpenAI')
    expect(html).toContain('听写文字和词典词条直接发送给 OpenAI')
    expect(html).toContain('不经过 TypeAloud 中转')
    expect(html).toContain('Nemotron 实时转写属于实验性选项')
    expect(html).not.toContain('Your voice.')
    expect(html).not.toMatch(/(?:src|href)="\.\//)
  })

  it('localizes the drawn illustrations', () => {
    const html = renderToStaticMarkup(<App locale="zh" />)
    expect(html).toContain('马上到，十分钟！')
  })

  it('keeps the initial download markup deterministic across visitor platforms', () => {
    const baseline = renderToStaticMarkup(<App />)
    for (const platform of ['Win32', 'Linux x86_64']) {
      vi.stubGlobal('navigator', { platform, userAgent: platform })
      expect(renderToStaticMarkup(<App />)).toBe(baseline)
    }
  })
})
