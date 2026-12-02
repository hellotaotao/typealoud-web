import { describe, expect, it } from 'vitest'
import landingPages from '../content/landingPages.json'
import { hasPage, landingPageIds, type Locale } from '../i18n'
import { parseRichText, plainText } from './linkMarkup'

describe('landing link markup', () => {
  it('splits text around internal links and keeps anchors', () => {
    expect(parseRichText('See [the roundup](best-dictation-apps-mac) or [download](home#download).')).toEqual([
      { text: 'See ' },
      { text: 'the roundup', target: { page: 'best-dictation-apps-mac', hash: '' } },
      { text: ' or ' },
      { text: 'download', target: { page: 'home', hash: '#download' } },
      { text: '.' },
    ])
    expect(plainText('Try [MacWhisper](mac-speech-to-text).')).toBe('Try MacWhisper.')
    expect(parseRichText('Run `pip install x` now')).toEqual([{ text: 'Run ' }, { text: 'pip install x', code: true }, { text: ' now' }])
    expect(plainText('Run `pip install x`, see [docs](qwen3-asr-mac).')).toBe('Run pip install x, see docs.')
  })

  it('leaves external and script URLs as plain text', () => {
    for (const value of ['[x](https://evil.example)', '[x](javascript:alert(1))']) {
      expect(parseRichText(value).every((segment) => !segment.target)).toBe(true)
    }
  })

  it('only links to pages that exist in the same language', () => {
    type Copy = { sections: { body: string[] }[]; faq: { a: string }[] }
    const entries = landingPages.pages as { en?: Copy; zh?: Copy }[]
    const valid = (locale: Locale) => new Set<string>(['home', 'updates', 'changelog', ...landingPageIds.filter((id) => hasPage(id, locale))])
    const copies = entries.flatMap((page) => (['en', 'zh'] as const).flatMap((locale) => page[locale] ? [[locale, page[locale]] as const] : []))
    for (const [locale, copy] of copies) {
      const texts = [...copy.sections.flatMap((section) => section.body), ...copy.faq.map((item) => item.a)]
      for (const text of texts) {
        expect(text).not.toMatch(/\]\((?![a-z0-9-]+(?:#[a-z0-9-]+)?\))/)
        expect((text.match(/`/g) ?? []).length % 2).toBe(0)
        for (const segment of parseRichText(text)) if (segment.target) expect(valid(locale)).toContain(segment.target.page)
      }
    }
    for (const page of landingPages.pages as { related?: string[] }[]) for (const id of page.related ?? []) expect(landingPageIds as readonly string[]).toContain(id)
  })
})
