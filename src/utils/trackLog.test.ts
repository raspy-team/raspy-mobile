import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./visit', () => ({ getVisitorId: () => 'dev-1' }))
const fetchMock = vi.fn(() => Promise.resolve(new Response()))

const load = async () => {
  vi.resetModules()
  return import('./trackLog')
}
const sentItems = () => fetchMock.mock.calls.flatMap((c) => JSON.parse((c as unknown as [string, { body: string }])[1].body).items)

beforeEach(() => {
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
  window.history.replaceState(null, '', 'https://matchapp.me/cup')
})

describe('trackLog', () => {
  it('모았다가 2초 뒤에 한 번에 보낸다 (경로를 붙여서)', async () => {
    vi.useFakeTimers()
    const t = await load()
    t.track('tap', { value: 'a' })
    t.track('tap', { value: 'b' })
    expect(fetchMock).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2000)
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(sentItems()).toEqual([
      { name: 'tap', value: 'a', path: '/cup' },
      { name: 'tap', value: 'b', path: '/cup' },
    ])
  })

  it('서른 개가 쌓이면 기다리지 않고 보낸다', async () => {
    vi.useFakeTimers()
    const t = await load()
    for (let i = 0; i < 30; i++) t.track('x')
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('바로 보내면 기다리던 타이머를 끊어 같은 것을 두 번 보내지 않는다', async () => {
    vi.useFakeTimers()
    const t = await load()
    t.track('x')
    t.flush()
    await vi.advanceTimersByTimeAsync(2500)
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(sentItems()).toHaveLength(1)
  })

  it('화면을 떠날 때는 sendBeacon으로 (글로 보내 CORS를 묻지 않게)', async () => {
    const beacon = vi.fn(() => true)
    Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true })
    const t = await load()
    t.track('leave')
    window.dispatchEvent(new Event('pagehide'))
    expect(beacon).toHaveBeenCalledOnce()
    const [url, blob] = beacon.mock.calls[0] as unknown as [string, Blob]
    expect(url).toMatch(/\/api\/track\/log$/)
    expect(blob.type).toBe('text/plain')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('쌓인 게 없으면 보내지 않는다', async () => {
    const t = await load()
    t.flush()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('측정 꼬리표에서 도전장 열쇠·넘겨받기·보낸 사람·토큰은 뺀다', async () => {
    const t = await load()
    window.history.replaceState(null, '', '/s/1?k=secret&h=x&u=3&token=t&utm_source=ig')
    expect(t.queryForTrack()).toBe('utm_source=ig')
    window.history.replaceState(null, '', '/s/1?k=secret')
    expect(t.queryForTrack()).toBeUndefined()
  })
})
