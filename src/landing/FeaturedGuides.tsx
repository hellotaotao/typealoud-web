import landingPages from '../content/landingPages.json'
import { homeCopy } from '../content/homeCopy'
import { localizedPath, type LandingPageId, type Locale } from '../i18n'
import './FeaturedGuides.css'

// The homepage's in-body links to the pages most worth reading first; the full list stays in GuideLinks.
const featured: Record<Locale, { id: LandingPageId; summary: string }[]> = {
  en: [
    { id: 'best-dictation-apps-mac', summary: 'Wispr Flow, Typeless, Superwhisper, VoiceInk, Apple Dictation and more: price, local or cloud, and how to choose.' },
    { id: 'chinese-english-dictation', summary: 'Why dictation tools garble sentences that mix Chinese and English, and which models handle them.' },
    { id: 'offline-dictation-mac', summary: 'Ways to dictate on a Mac without uploading your voice, and how to check that nothing leaves it.' },
    { id: 'free-dictation-mac', summary: 'What each free plan actually includes, and which dictation apps are open source.' },
  ],
  zh: [
    { id: 'best-dictation-apps-mac', summary: 'Wispr Flow、Typeless、Superwhisper、VoiceInk、系统听写等：价格、本地还是云端，以及怎么选。' },
    { id: 'best-chinese-voice-input-mac', summary: '豆包、微信、讯飞输入法和闪电说：要不要换输入法、语音在哪里识别、怎么收费。' },
    { id: 'chinese-english-dictation', summary: '为什么中英夹杂的句子常被写错，哪些模型能处理，怎么说更准。' },
    { id: 'offline-dictation-mac', summary: '不上传声音也能在 Mac 上语音输入的几种办法，以及怎么自己验证。' },
  ],
}

const navTitle = (id: LandingPageId, locale: Locale) => {
  const entry = (landingPages.pages as { id: string; en?: { nav: string }; zh?: { nav: string } }[]).find((page) => page.id === id)
  return entry?.[locale]?.nav ?? id
}

export default function FeaturedGuides({ locale }: { locale: Locale }) {
  const t = homeCopy(locale)
  return (
    <section className="featured-guides" aria-labelledby="featured-guides-title">
      <div className="featured-guides-heading reveal-target">
        <p className="platform-kicker">{t('Comparisons & guides')}</p>
        <h2 id="featured-guides-title">{t('Choosing a dictation app?')}</h2>
        <p>{t('Side-by-side comparisons and how-tos that cover other apps and what macOS already includes.')}</p>
      </div>
      <ul className="featured-guides-grid">
        {featured[locale].map((guide) => (
          <li key={guide.id}>
            <a href={localizedPath(guide.id, locale)}>
              <h3>{navTitle(guide.id, locale)}</h3>
              <p>{guide.summary}</p>
              <span aria-hidden="true">→</span>
            </a>
          </li>
        ))}
      </ul>
      <a className="featured-guides-all" href="#guides">{t('All comparisons and guides')}</a>
    </section>
  )
}
