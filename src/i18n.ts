export type Locale = 'en' | 'zh'
export const landingPageIds = [
  'best-dictation-apps-mac',
  'best-chinese-voice-input-mac',
  'wispr-flow-pricing',
  'wispr-flow-alternative',
  'typeless-alternative',
  'superwhisper-alternative',
  'apple-dictation-alternative',
  'dragon-mac-alternative',
  'free-dictation-mac',
  'how-to-voice-type-mac',
  'mac-dictation-not-working',
  'mac-speech-to-text',
  'offline-dictation-mac',
  'chinese-english-dictation',
  'voice-coding',
  'qwen3-asr-mac',
] as const
export type LandingPageId = (typeof landingPageIds)[number]
export type Page = 'home' | 'download' | 'updates' | 'changelog' | 'privacy' | LandingPageId
const pages: readonly Page[] = ['home', 'download', 'updates', 'changelog', 'privacy', ...landingPageIds]

// Landing pages written for one language's readers only; every other page exists in both.
const singleLanguagePages: Partial<Record<Page, Locale>> = {
  'best-chinese-voice-input-mac': 'zh',
  'dragon-mac-alternative': 'en',
}
export const singleLanguagePageIds = Object.keys(singleLanguagePages) as Page[]

export function hasPage(page: Page, locale: Locale): boolean {
  const only = singleLanguagePages[page]
  return only === undefined || only === locale
}

// The page a language link leads to: the same page, or the roundup when that page is missing in the other language.
export function localeTarget(page: Page, locale: Locale): Page {
  return hasPage(page, locale) ? page : 'best-dictation-apps-mac'
}

export function isLandingPage(page: Page): page is LandingPageId {
  return (landingPageIds as readonly string[]).includes(page)
}
export interface SiteRoute { locale: Locale; page: Page }

export function localizedPath(page: Page, locale: Locale): string {
  const prefix = locale === 'zh' ? '/zh' : ''
  return page === 'home' ? prefix || '/' : `${prefix}/${page}`
}

export function parseRoute(pathname: string): SiteRoute | null {
  const path = pathname.replace(/\/index\.html$/, '').replace(/\.html$/, '').replace(/\/$/, '') || '/'
  for (const locale of ['en', 'zh'] as const) {
    for (const page of pages) {
      if (hasPage(page, locale) && path === localizedPath(page, locale)) return { locale, page }
    }
  }
  return null
}

export function switchLocaleHref(pathname: string, locale: Locale, search = '', hash = ''): string {
  const page = parseRoute(pathname)?.page ?? 'home'
  return `${localizedPath(localeTarget(page, locale), locale)}${search}${hash}`
}
