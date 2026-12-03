import landingPages from '../content/landingPages.json'
import { hasPage, localizedPath, type LandingPageId, type Locale, type Page } from '../i18n'
import './GuideLinks.css'

const isReview = (id: string) => id.startsWith('best-') || id.includes('-vs-') || id.endsWith('-pricing')
const groups = [
  { en: 'Reviews', zh: '横评与价格', match: isReview },
  { en: 'Alternatives', zh: '平替', match: (id: string) => id.endsWith('-alternative') },
  { en: 'Guides', zh: '指南', match: (id: string) => !isReview(id) && !id.endsWith('-alternative') },
]

const entries = landingPages.pages as { id: string; en?: { nav: string }; zh?: { nav: string } }[]

export default function GuideLinks({ locale, current }: { locale: Locale; current?: Page }) {
  return (
    <nav className="guide-links" id="guides" aria-label={locale === 'zh' ? '对比与指南' : 'Comparisons and guides'}>
      {groups.map((group) => (
        <div className="guide-links-group" key={group.en}>
          <p>{group[locale]}</p>
          <ul>
            {entries.filter((page) => group.match(page.id) && hasPage(page.id as LandingPageId, locale)).map((page) => (
              <li key={page.id}>
                <a href={localizedPath(page.id as LandingPageId, locale)} aria-current={page.id === current ? 'page' : undefined}>{page[locale]!.nav}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}
