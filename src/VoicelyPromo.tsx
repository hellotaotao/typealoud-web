import { trackVoicelyOpen } from './analytics'
import type { Locale } from './i18n'
import './VoicelyPromo.css'

// ct is the App Store campaign token. Apple only reports it once the account's provider token (pt) is added.
const appStoreUrl = 'https://apps.apple.com/app/id6746871154?ct=typealoud-site&mt=8'
const referral = '?utm_source=typealoud&utm_medium=referral'

const copy = {
  en: {
    title: 'You might also like Voicely',
    detail: 'TypeAloud types what you say. Voicely records meetings and conversations, transcribes them on your iPhone, iPad or Mac, and labels who said what. Free, from the same developer.',
    store: 'Get it on the App Store',
    more: 'About Voicely',
    site: 'https://voicely.taotao.au/',
  },
  zh: {
    title: '你可能也需要 Voicely',
    detail: 'TypeAloud 帮你开口打字；Voicely 帮你记录会议和对话，在 iPhone、iPad 或 Mac 上转成文字，并区分是谁说的。免费，同一位开发者出品。',
    store: '在 App Store 下载',
    more: '了解 Voicely',
    site: 'https://voicely.taotao.au/zh-hans/',
  },
} as const

export default function VoicelyPromo({ locale }: { locale: Locale }) {
  const t = copy[locale]
  return (
    <aside className="more-app" aria-labelledby="more-app-title">
      <img src="https://voicely.taotao.au/brand-icon.png" alt="" width="56" height="56" loading="lazy" decoding="async" />
      <div className="more-app-copy">
        <h2 id="more-app-title">{t.title}</h2>
        <p>{t.detail}</p>
      </div>
      <div className="more-app-links">
        <a href={appStoreUrl} onClick={() => trackVoicelyOpen({ target: 'app-store', locale })}>{t.store}</a>
        <a href={`${t.site}${referral}`} onClick={() => trackVoicelyOpen({ target: 'website', locale })}>{t.more}</a>
      </div>
    </aside>
  )
}
