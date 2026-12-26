import { beforeEach, describe, expect, it, vi } from 'vitest'

const POST = vi.fn()
vi.mock('../api/client', () => ({ POST: (...a: unknown[]) => POST(...a) }))
vi.mock('./visit', () => ({ getVisitorId: () => 'dev-1' }))

const { newShareCode, withShareRef } = await import('./shareRef')

beforeEach(() => {
  POST.mockReset().mockResolvedValue({})
  window.history.replaceState(null, '', 'https://matchapp.me/cup')
})

describe('shareRef', () => {
  it('공유 번호는 영숫자 10자', () => {
    const c = newShareCode()
    expect(c).toMatch(/^[0-9a-z]{10}$/)
    expect(newShareCode()).not.toBe(c)
  })

  it('우리 주소에 ?r=를 달고 서버에 경로와 함께 등록한다', () => {
    const out = new URL(withShareRef('https://matchapp.me/cup?x=1'))
    const r = out.searchParams.get('r')
    expect(r).toMatch(/^[0-9a-z]{10}$/)
    expect(out.searchParams.get('x')).toBe('1')
    expect(POST).toHaveBeenCalledWith('/api/track/share', { body: { visitorId: 'dev-1', code: r, path: '/cup' }, quiet: true })
  })

  it('상대 경로도 우리 주소로 본다', () => {
    expect(withShareRef('/s/abc')).toMatch(/^https:\/\/matchapp\.me\/s\/abc\?r=/)
  })

  it('남의 주소는 그대로 둔다', () => {
    expect(withShareRef('https://instagram.com/p/1')).toBe('https://instagram.com/p/1')
    expect(POST).not.toHaveBeenCalled()
  })

  it('이미 번호가 있으면 그대로 (번호가 둘이 되지 않게)', () => {
    expect(withShareRef('https://matchapp.me/cup?r=old')).toBe('https://matchapp.me/cup?r=old')
  })

  it('번호를 주면 그 번호를 쓰고 다시 등록하지 않는다 (한 시트에서 여러 곳으로)', () => {
    expect(withShareRef('https://www.matchapp.me/cup', 'given')).toBe('https://www.matchapp.me/cup?r=given')
    expect(POST).not.toHaveBeenCalled()
  })

  it('빈 주소는 빈 채로', () => {
    expect(withShareRef('')).toBe('')
  })
})
