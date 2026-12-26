import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearToken, getToken, local, LS, session, setToken, SS } from './storage'

const realLocal = window.localStorage

afterEach(() => {
  Object.defineProperty(window, 'localStorage', { value: realLocal, configurable: true, writable: true })
})

/** 읽기·쓰기마다 던지는 저장소 (꺼 둔 웹뷰, 꽉 찬 저장소) */
function breakLocal(on: 'all' | 'write') {
  const broken = {
    getItem: on === 'all' ? () => { throw new Error('SecurityError') } : (k: string) => realLocal.getItem(k),
    setItem: () => { throw new DOMException('full', 'QuotaExceededError') },
    removeItem: on === 'all' ? () => { throw new Error('SecurityError') } : (k: string) => realLocal.removeItem(k),
  }
  Object.defineProperty(window, 'localStorage', { value: broken, configurable: true, writable: true })
}

describe('storage: 키는 이미 쓰는 이름 그대로', () => {
  it('로그인 토큰과 손님 기록의 키 글자가 바뀌지 않았다 (바뀌면 모두 로그아웃된다)', () => {
    expect(LS.TOKEN).toBe('raspy_access_token2')
    expect(LS.ONBOARDED_FOR).toBe('onboarded_for')
    expect(LS.VISITOR_ID).toBe('visitor_id')
    expect(LS.GUEST_PLAYED).toBe('guest_played')
    expect(LS.RETURN_TO).toBe('returnTo')
    expect(LS.unlockSeen(7)).toBe('unlock_seen_7')
    expect(SS.detour('rule')).toBe('detour_rule')
    expect(SS.chunkReload('/cup')).toBe('chunk_reload_/cup')
  })

  it('두 키가 같은 글자를 쓰지 않는다', () => {
    const values = Object.values(LS).filter((v) => typeof v === 'string')
    expect(new Set(values).size).toBe(values.length)
  })
})

describe('storage: 읽고 쓰기', () => {
  it('토큰을 쓰고 읽고 지운다 (진짜 localStorage에 같은 키로)', () => {
    expect(getToken()).toBeNull()
    setToken('t1')
    expect(localStorage.getItem('raspy_access_token2')).toBe('t1')
    expect(getToken()).toBe('t1')
    clearToken()
    expect(getToken()).toBeNull()
  })

  it('JSON: 없으면 기본값, 깨졌으면 기본값', () => {
    expect(local.getJSON(LS.SEEN, ['x'])).toEqual(['x'])
    local.setJSON(LS.SEEN, ['a'])
    expect(local.getJSON(LS.SEEN, [])).toEqual(['a'])
    localStorage.setItem(LS.SEEN, '{broken')
    expect(local.getJSON(LS.SEEN, [])).toEqual([])
  })

  it('세션 저장소는 따로다', () => {
    session.set(SS.SIGNUP_ID, 'abc')
    expect(sessionStorage.getItem('signup_id')).toBe('abc')
    expect(local.get(SS.SIGNUP_ID)).toBeNull()
  })
})

describe('storage: 저장소가 막혀도 던지지 않는다', () => {
  it('읽기가 막히면 null·기본값, 쓰기는 false, 지우기는 조용히', () => {
    breakLocal('all')
    expect(getToken()).toBeNull()
    expect(local.getJSON(LS.SEEN, [1])).toEqual([1])
    expect(local.set(LS.FEED_TAB, 'near')).toBe(false)
    expect(local.setJSON(LS.SEEN, [])).toBe(false)
    expect(() => clearToken()).not.toThrow()
  })

  it('꽉 차서 쓰기만 실패하면 읽기는 그대로 된다', () => {
    realLocal.setItem(LS.FEED_TAB, 'friends')
    breakLocal('write')
    expect(local.get(LS.FEED_TAB)).toBe('friends')
    expect(local.set(LS.FEED_TAB, 'near')).toBe(false)
  })

  it('storageShim이 바꿔 끼운 저장소를 쓴다 (모듈이 뜰 때 붙잡아 두지 않는다)', () => {
    const mem = new Map<string, string>()
    const fake = { getItem: (k: string) => mem.get(k) ?? null, setItem: vi.fn((k: string, v: string) => void mem.set(k, v)), removeItem: (k: string) => void mem.delete(k) }
    Object.defineProperty(window, 'localStorage', { value: fake, configurable: true, writable: true })
    setToken('mem')
    expect(fake.setItem).toHaveBeenCalledWith('raspy_access_token2', 'mem')
    expect(getToken()).toBe('mem')
  })
})
