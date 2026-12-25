import { trackMoreAppsOpen } from './analytics'
import type { Locale } from './i18n'

const referral = 'utm_source=typealoud&utm_medium=referral'

export default function MoreAppsLink({ locale }: { locale: Locale }) {
  return (
    <a
      href={locale === 'zh' ? `https://taotao.au/?lang=zh&${referral}` : `https://taotao.au/?${referral}`}
      onClick={() => trackMoreAppsOpen({ locale })}
    >
      {locale === 'zh' ? 'Tao 的更多应用' : 'More apps by Tao'}
    </a>
  )
}
