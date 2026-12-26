import { describe, expect, it, vi } from 'vitest'
import { isAppPath, peekReturnTo, rememberReturnTo, takeReturnTo } from './authRedirect'

describe('isAppPath: 앱 안 주소만', () => {
  it.each([
    ['/cup', true],
    ['/play/improv?x=1', true],
    ['//evil.com', false],
    ['/\\evil.com', false],
    ['https://evil.com', false],
    ['', false],
    [null, false],
    [42, false],
  ])('%s → %s', (p, ok) => {
    expect(isAppPath(p)).toBe(ok)
  })
})

describe('보던 주소 기억', () => {
  it('기억했다가 한 번 꺼내면 지운다', () => {
    rememberReturnTo('/cup?join=1')
    expect(peekReturnTo()).toBe('/cup?join=1')
    expect(peekReturnTo()).toBe('/cup?join=1')
    expect(takeReturnTo()).toBe('/cup?join=1')
    expect(takeReturnTo()).toBeNull()
  })

  it.each(['/', '/init', '/init?from=cup', '/welcome', '/oauth/callback?code=1', '/group/login', '//evil.com'])(
    '%s 는 기억하지 않는다',
    (p) => {
      rememberReturnTo(p)
      expect(peekReturnTo()).toBeNull()
    },
  )

  it('하루가 지난 주소는 버린다 (며칠 전 친구 링크로 가지 않게)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-26T10:00:00'))
    rememberReturnTo('/s/abc')
    vi.setSystemTime(new Date('2026-12-27T10:00:01'))
    expect(peekReturnTo()).toBeNull()
    expect(localStorage.getItem('returnTo')).toBeNull()
  })

  it('하루 안이면 그대로', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-26T10:00:00'))
    rememberReturnTo('/s/abc')
    vi.setSystemTime(new Date('2026-12-27T09:59:00'))
    expect(takeReturnTo()).toBe('/s/abc')
  })

  it('시각이 없는 옛 기록은 버린다', () => {
    localStorage.setItem('returnTo', '/old')
    expect(peekReturnTo()).toBeNull()
  })

  it('저장소에 다른 사이트 주소가 들어 있어도 돌려주지 않는다', () => {
    localStorage.setItem('returnTo', '//evil.com')
    localStorage.setItem('returnTo_at', String(Date.now()))
    expect(takeReturnTo()).toBeNull()
  })
})
