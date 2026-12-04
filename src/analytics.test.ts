import { afterEach, describe, expect, it, vi } from 'vitest'
import { trackEvent } from './analytics'

describe('trackEvent', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('queues a Vercel Web Analytics custom event', () => {
    const va = vi.fn()
    vi.stubGlobal('window', { va })
    trackEvent('Download', { platform: 'macos', placement: 'hero' })
    expect(va).toHaveBeenCalledWith('event', { name: 'Download', data: { platform: 'macos', placement: 'hero' } })
  })

  it('does nothing when the analytics queue is missing', () => {
    vi.stubGlobal('window', {})
    expect(() => trackEvent('Download')).not.toThrow()
  })

  it('swallows errors from the analytics script', () => {
    vi.stubGlobal('window', { va: () => { throw new Error('blocked') } })
    expect(() => trackEvent('Download')).not.toThrow()
  })
})
