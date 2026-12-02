import { describe, expect, it } from 'vitest'
import landingPages from './content/landingPages.json'
import { hasPage, landingPageIds, localizedPath, parseRoute, singleLanguagePageIds, switchLocaleHref } from './i18n'

describe('locale routes', () => {
  it.each([
    ['/', 'home', 'en'], ['/updates','updates','en'], ['/changelog','changelog','en'],
    ['/zh','home','zh'], ['/zh/updates','updates','zh'], ['/zh/changelog','changelog','zh'],
  ] as const)('recognizes %s and recreates its canonical URL', (path,page,locale) => {
    expect(parseRoute(path)).toEqual({page,locale})
    expect(localizedPath(page,locale)).toBe(path)
  })
  it.each(['/zh/', '/zh.html', '/zh/index.html'])('normalizes static homepage aliases: %s', path => {
    expect(parseRoute(path)).toEqual({page:'home',locale:'zh'})
  })
  it.each(['/zh/updates/', '/zh/updates.html', '/zh/updates/index.html'])('normalizes static page aliases: %s', path => {
    expect(parseRoute(path)).toEqual({page:'updates',locale:'zh'})
  })
  it.each(['/zh-extra', '/zh/updates-extra', '/changelog/unknown', '//evil.example', '/ZH'])('does not guess locales from prefixes: %s', path => {
    expect(parseRoute(path)).toBeNull()
  })
  it('routes every landing page in the languages it is written in and keeps the route list in sync with its content', () => {
    const entries = landingPages.pages as { id: string; kind: string; en?: { related?: string[] }; zh?: { related?: string[] } }[]
    expect(entries.map(({ id }) => id)).toEqual([...landingPageIds])
    expect(entries.filter((page) => !page.en || !page.zh).map(({ id }) => id).sort()).toEqual([...singleLanguagePageIds].sort())
    for (const page of entries) {
      expect(['compare', 'product', 'review', 'guide']).toContain(page.kind)
      for (const locale of ['en', 'zh'] as const) {
        expect(Boolean(page[locale])).toBe(hasPage(page.id as never, locale))
        for (const id of page[locale]?.related ?? []) expect(hasPage(id as never, locale)).toBe(true)
      }
    }
    for (const id of landingPageIds) {
      expect(parseRoute(`/${id}`)).toEqual(hasPage(id, 'en') ? { page: id, locale: 'en' } : null)
      expect(parseRoute(`/zh/${id}/`)).toEqual(hasPage(id, 'zh') ? { page: id, locale: 'zh' } : null)
      if (hasPage(id, 'en') && hasPage(id, 'zh')) expect(switchLocaleHref(`/${id}`, 'zh')).toBe(`/zh/${id}`)
    }
  })
  it('sends the language link of a one-language page to the roundup in the other language', () => {
    expect(switchLocaleHref('/dragon-mac-alternative', 'zh')).toBe('/zh/best-dictation-apps-mac')
    expect(switchLocaleHref('/zh/best-chinese-voice-input-mac', 'en')).toBe('/best-dictation-apps-mac')
    expect(switchLocaleHref('/zh/best-chinese-voice-input-mac', 'zh')).toBe('/zh/best-chinese-voice-input-mac')
  })
  it('preserves the same logical page, query and release fragment when changing language', () => {
    expect(switchLocaleHref('/changelog','zh','?ref=home','#release-v1-15-3')).toBe('/zh/changelog?ref=home#release-v1-15-3')
    expect(switchLocaleHref('/zh/','en','?preview=stage','#privacy')).toBe('/?preview=stage#privacy')
    expect(switchLocaleHref('/zh/updates','en')).toBe('/updates')
  })
})
