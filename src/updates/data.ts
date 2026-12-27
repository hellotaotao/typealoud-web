import { localizedPath, type Locale } from '../i18n'
import chineseMilestones from '../content/milestones.zh.json'
import chineseReleases from '../content/release-translations.zh.json'
import releaseRecords from '../content/releases.json'
import milestoneRecords from '../content/milestones.json'

export interface Release {
  version: string
  publishedAt: string
  updatedAt: string
  url: string
  body: string
  notesStatus: 'available' | 'missing'
}

export interface Milestone {
  id: string
  title: string
  summary: string
  category: string
  timelineLabel: string
  introducedVersion: string
  details: string[]
  scope: string
  evolution: { version: string; description: string }[]
}

export const releases: Release[] = releaseRecords.map(record => ({
  ...record,
  notesStatus: record.notesStatus === 'available' ? 'available' : 'missing',
}))

export const milestones: Milestone[] = [...milestoneRecords].sort((a, b) => {
  const published = (version: string) => Date.parse(releases.find(record => record.version === version)!.publishedAt)
  return published(b.introducedVersion) - published(a.introducedVersion)
})

export function getMilestones(locale: Locale = 'en'): Milestone[] {
  if (locale === 'en') return milestones
  return milestones.map(original => chineseMilestones.find(record => record.id === original.id) ?? original)
}

export function getReleaseTranslation(version: string): string | undefined {
  return (chineseReleases as Record<string, string>)[version]
}

export function releaseAnchor(version: string): string {
  return `release-${version.replace(/\./g, '-')}`
}

export function releaseHref(version: string, locale: Locale = 'en'): string {
  return `${localizedPath('changelog', locale)}#${releaseAnchor(version)}`
}

function stripInline(text: string): string {
  return text.replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim()
}

// The opening clause of each bullet under "What's new", for notes written without bold leads.
function openingClauses(lines: string[]): string[] {
  const clauses: string[] = []
  let inNews = false
  for (const line of lines) {
    const heading = /^#{1,6}\s+(.+)$/.exec(line.trim())
    if (heading) { inNews = /^(?:what[’']s new|新功能|新增功能)$/i.test(heading[1].trim()); continue }
    const bullet = inNews && /^[-*+]\s+(.+)$/.exec(line)
    if (!bullet) continue
    const clause = stripInline(bullet[1]).split(/[:;]\s|\.\s|\s?—+\s?|[：；。]/)[0]
    const whole = clause.split(/[(（]/).length === clause.split(/[)）]/).length
    const short = clause.length <= (/[\u4e00-\u9fff]/.test(clause) ? 45 : 90)
    if (whole && short && !/^nothing new|没有新增/i.test(clause)) clauses.push(clause)
  }
  return clauses
}

// Short, user-facing headlines for a release: the bold lead of each bullet in its notes, or the
// opening clause of its new features when nothing is bold. Fix-only patches without bold have none.
export function releaseHeadlines(release: Release, locale: Locale = 'en', limit = 3): string[] {
  if (release.notesStatus !== 'available') return []
  const english: string[] = []
  const chinese: string[] = []
  let target = english
  for (const raw of release.body.replace(/\r\n/g, '\n').split('\n')) {
    const heading = /^#{1,6}\s+(.+)$/.exec(raw.trim())
    if (heading) {
      const title = heading[1].trim()
      if (/^(?:downloads?|下载)(?:\s*\/\s*(?:downloads?|下载))?$/i.test(title)) break
      if (/^(?:中文|简体中文|更新内容|chinese)(?:\s*\([^)]*\))?$/i.test(title)) { target = chinese; continue }
      if (/^english$/i.test(title)) { target = english; continue }
    }
    target.push(raw)
  }
  const lines = locale === 'zh' && chinese.some(line => line.trim()) ? chinese : english
  const bold = lines
    .map(line => /^\s*[-*+]\s+\*\*(.+?)\*\*/.exec(line)?.[1])
    .filter((item): item is string => !!item)
  return (bold.length > 0 ? bold : openingClauses(lines))
    .map(item => stripInline(item).replace(/[.。:：]$/, ''))
    .filter(item => !/^(?:windows|macos|mac|linux)$/i.test(item))
    .slice(0, limit)
}
