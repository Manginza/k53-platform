import { describe, expect, it } from 'vitest'
import {
  ADSTERRA_ALLOWED_EXACT,
  ADSTERRA_ALLOWED_PREFIXES,
  ADSTERRA_CONTAINER_ID,
  ADSTERRA_SCRIPT_SRC,
  adsterraAllowed,
  adsterraEnabled,
} from './adsterra'

describe('adsterraEnabled', () => {
  it('defaults to on and turns off only when the flag is false', () => {
    expect(adsterraEnabled(undefined)).toBe(true)
    expect(adsterraEnabled('')).toBe(true)
    expect(adsterraEnabled('true')).toBe(true)
    expect(adsterraEnabled('false')).toBe(false)
  })
})

describe('adsterra unit ids', () => {
  it('keeps the approved NativeBanner_1 script and container', () => {
    expect(ADSTERRA_SCRIPT_SRC).toBe(
      'https://bauval.org/21/c25c31b7cc67209c8e266044e218e912',
    )
    expect(ADSTERRA_CONTAINER_ID).toBe(
      'container-c25c31b7cc67209c8e266044e218e912',
    )
  })
})

describe('adsterraAllowed', () => {
  it('allows the free public study pages', () => {
    for (const path of [
      ...ADSTERRA_ALLOWED_EXACT,
      '/blog/k53-road-signs-most-people-get-wrong',
      '/centers/gauteng',
      '/driving-schools/western-cape',
    ]) {
      expect(adsterraAllowed(path), path).toBe(true)
    }
    expect(ADSTERRA_ALLOWED_PREFIXES.length).toBeGreaterThan(0)
  })

  it('blocks checkout, payment, auth, paid courses and members pages', () => {
    for (const path of [
      '/login',
      '/register',
      '/signup',
      '/pricing',
      '/subscribe',
      '/subscribe/success',
      '/subscribe/payfast',
      '/subscribe/failed',
      '/quiz/1',
      '/courses',
      '/courses/1',
      '/account',
      '/admin',
      '/live-notes',
      '/videos',
      '/resources',
      '/k53-questions-and-answers-pdf',
      '/privacy-policy',
      '/cookie-policy',
    ]) {
      expect(adsterraAllowed(path), path).toBe(false)
    }
  })

  it('ignores a trailing slash and a query string', () => {
    expect(adsterraAllowed('/blog/')).toBe(true)
    expect(adsterraAllowed('/login?next=/courses')).toBe(false)
    expect(adsterraAllowed('/k53-learners-study-guide?ref=ABC')).toBe(true)
  })
})
