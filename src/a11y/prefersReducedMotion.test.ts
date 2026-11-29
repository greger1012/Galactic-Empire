import { afterEach, describe, expect, it, vi } from 'vitest'
import { prefersReducedMotion, scrollBehaviorForUser } from './prefersReducedMotion'

function stubWindowMatchMedia(matches: boolean | ((query: string) => boolean)) {
  const resolve = typeof matches === 'function' ? matches : () => matches
  vi.stubGlobal('window', {
    matchMedia: (query: string) => ({
      matches: resolve(query),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  })
}

describe('prefersReducedMotion', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns false when matchMedia is unavailable', () => {
    vi.stubGlobal('window', {})
    expect(prefersReducedMotion()).toBe(false)
  })

  it('returns true when the reduce media query matches', () => {
    stubWindowMatchMedia((query) => query === '(prefers-reduced-motion: reduce)')
    expect(prefersReducedMotion()).toBe(true)
  })

  it('returns false when the reduce media query does not match', () => {
    stubWindowMatchMedia(false)
    expect(prefersReducedMotion()).toBe(false)
  })
})

describe('scrollBehaviorForUser', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses auto scroll when reduced motion is preferred', () => {
    stubWindowMatchMedia((query) => query === '(prefers-reduced-motion: reduce)')
    expect(scrollBehaviorForUser()).toBe('auto')
  })

  it('uses smooth scroll otherwise', () => {
    stubWindowMatchMedia(false)
    expect(scrollBehaviorForUser()).toBe('smooth')
  })
})