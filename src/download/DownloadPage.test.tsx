import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import DownloadPage from './DownloadPage'
import downloads from '../content/downloads.json'
import { resolvePackageUrl, windowsStoreUrl } from '../downloads'

const file = { name: 'TypeAloud_1.0.0_x64_en-US.msi', url: 'https://github.com/hellotaotao/typealoud/releases/download/v1.0.0/TypeAloud_1.0.0_x64_en-US.msi', size: 1 }
const index = async () => ({ ok: true, json: async () => ({ paths: [`releases/v1.0.0/${file.name}`] }) })

describe('download page', () => {
  for (const locale of ['en', 'zh'] as const) {
    it(`lists every system, package and the Store in ${locale}, whatever the visitor's computer`, () => {
      const html = renderToStaticMarkup(<DownloadPage locale={locale} />)
      for (const id of ['macos', 'windows', 'linux', 'after-install', 'platforms']) expect(html).toContain(`id="${id}"`)
      expect(html).toContain(`href="${windowsStoreUrl}"`)
      for (const { url, name } of Object.values(downloads.packages)) {
        expect(html).toContain(`href="${url}"`)
        if (/\.(deb|rpm|AppImage)$/.test(name)) expect(html).toContain(`./${name}`)
      }
    })
  }
})

describe('resolvePackageUrl', () => {
  it('uses the mirror copy of the same file in mainland China', async () => {
    expect(await resolvePackageUrl(file, { fetchRelease: index, timeZone: 'Asia/Shanghai' })).toEqual({ url: `/download/releases/v1.0.0/${file.name}`, source: 'mirror' })
  })

  it('falls back to GitHub when the mirror lacks the file or fails, and never asks it elsewhere', async () => {
    const github = { url: file.url, source: 'release' }
    expect(await resolvePackageUrl({ ...file, name: 'other.deb' }, { fetchRelease: index, timeZone: 'Asia/Shanghai' })).toEqual(github)
    expect(await resolvePackageUrl(file, { fetchRelease: async () => { throw new Error('offline') }, timeZone: 'Asia/Shanghai' })).toEqual(github)
    expect(await resolvePackageUrl(file, { fetchRelease: async () => { throw new Error('unexpected request') }, timeZone: 'Australia/Sydney' })).toEqual(github)
  })
})
