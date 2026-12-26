import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RouteLocationNormalized, Router } from 'vue-router'

// confirmLeave가 다는 떠나기 가드를 잡아 직접 부른다
let leaveGuard: ((to: { fullPath: string }) => boolean) | null = null
vi.mock('vue-router', () => ({
  onBeforeRouteLeave: (g: (to: { fullPath: string }) => boolean) => {
    leaveGuard = g
  },
}))

const { confirmLeave, landDetour, markDetour, returnBack } = await import('./backNav')

const setState = (state: object) => window.history.replaceState(state, '')
const fakeRouter = () =>
  ({
    back: vi.fn(),
    go: vi.fn(),
    push: vi.fn(() => Promise.resolve()),
    replace: vi.fn(() => Promise.resolve()),
  }) as unknown as Router & { back: ReturnType<typeof vi.fn>; go: ReturnType<typeof vi.fn>; push: ReturnType<typeof vi.fn>; replace: ReturnType<typeof vi.fn> }
const loc = (path: string, fullPath = path) => ({ path, fullPath }) as RouteLocationNormalized

beforeEach(() => {
  leaveGuard = null
  setState({})
})

describe('returnBack: 온 곳으로 돌아가기', () => {
  it('바로 앞 화면이 온 곳이면 뒤로 간다 (같은 화면이 기록에 두 번 남지 않게)', () => {
    setState({ back: '/cup', position: 4 })
    const r = fakeRouter()
    returnBack(r, '/cup')
    expect(r.back).toHaveBeenCalledOnce()
    expect(r.replace).not.toHaveBeenCalled()
  })

  it('아니면 그 주소로 갈아 끼운다', () => {
    setState({ back: '/feed', position: 4 })
    const r = fakeRouter()
    returnBack(r, '/cup')
    expect(r.replace).toHaveBeenCalledWith('/cup')
    expect(r.back).not.toHaveBeenCalled()
  })
})

describe('confirmLeave: 묻고 나가기', () => {
  it('물을 일이 없으면 그냥 보낸다', () => {
    const r = fakeRouter()
    confirmLeave(r, () => false, vi.fn())
    expect(leaveGuard!({ fullPath: '/x' })).toBe(true)
  })

  it('뒤로 가다 물었고 나가기를 고르면 그만큼 뒤로 간다 (앞으로 가는 push가 아니다)', async () => {
    vi.useFakeTimers()
    setState({ position: 5 })
    const r = fakeRouter()
    confirmLeave(r, () => true, () => Promise.resolve(true))
    setState({ position: 4 }) // 브라우저 기록은 이미 앞 화면에
    expect(leaveGuard!({ fullPath: '/home' })).toBe(false)
    await vi.advanceTimersByTimeAsync(100)
    expect(r.go).toHaveBeenCalledWith(-1)
    expect(r.push).not.toHaveBeenCalled()
    // 한 번 나가기로 했으면 다시 묻지 않는다
    expect(leaveGuard!({ fullPath: '/home' })).toBe(true)
  })

  it('앞으로 가다 물었으면 그 주소로 간다', async () => {
    vi.useFakeTimers()
    setState({ position: 5 })
    const r = fakeRouter()
    confirmLeave(r, () => true, () => Promise.resolve(true))
    setState({ position: 5 })
    leaveGuard!({ fullPath: '/profile' })
    await vi.advanceTimersByTimeAsync(100)
    expect(r.push).toHaveBeenCalledWith('/profile')
  })

  it('남기를 고르면 아무 데도 가지 않고 다음에 또 묻는다', async () => {
    vi.useFakeTimers()
    setState({ position: 5 })
    const r = fakeRouter()
    confirmLeave(r, () => true, () => Promise.resolve(false))
    leaveGuard!({ fullPath: '/profile' })
    await vi.advanceTimersByTimeAsync(100)
    expect(r.push).not.toHaveBeenCalled()
    expect(r.go).not.toHaveBeenCalled()
    expect(leaveGuard!({ fullPath: '/profile' })).toBe(false)
  })
})

describe('markDetour·landDetour: 고르러 다녀오기', () => {
  const CREATE = '/games/create'

  it('표시가 없으면 막지 않는다', () => {
    const r = fakeRouter()
    expect(landDetour(r, 'rule', CREATE, loc(CREATE), loc('/rules'))).toBe(true)
    expect(r.go).not.toHaveBeenCalled()
  })

  it('고르고 돌아오면 다녀온 화면들을 걷고, 떠났던 자리를 새 주소로 바꾼다', async () => {
    vi.useFakeTimers()
    setState({ position: 3 })
    markDetour('rule')
    setState({ position: 5 })
    const r = fakeRouter()
    expect(landDetour(r, 'rule', CREATE, loc(CREATE, `${CREATE}?rule=9`), loc('/rules'))).toBe(false)
    expect(r.go).toHaveBeenCalledWith(-2)
    expect(sessionStorage.getItem('detour_rule')).toBeNull()
    window.dispatchEvent(new PopStateEvent('popstate'))
    await vi.advanceTimersByTimeAsync(50)
    expect(r.replace).toHaveBeenCalledWith(`${CREATE}?rule=9`)
  })

  it('뒤로 가서 그만뒀으면 표시를 버린다 (나중의 다른 이동을 엉뚱하게 걷지 않게)', () => {
    setState({ position: 3 })
    markDetour('rule')
    setState({ position: 2 })
    const r = fakeRouter()
    expect(landDetour(r, 'rule', CREATE, loc('/feed'), loc('/rules'))).toBe(true)
    expect(sessionStorage.getItem('detour_rule')).toBeNull()
    expect(r.go).not.toHaveBeenCalled()
  })

  it('다른 곳으로 가는 이동은 그냥 보내고 표시는 남긴다', () => {
    setState({ position: 3 })
    markDetour('rule')
    setState({ position: 5 })
    const r = fakeRouter()
    expect(landDetour(r, 'rule', CREATE, loc('/rules/9'), loc('/rules'))).toBe(true)
    expect(sessionStorage.getItem('detour_rule')).toBe('3')
  })

  it('만들기 화면 안에서 주소만 바뀌는 것은 걷지 않는다', () => {
    setState({ position: 3 })
    markDetour('rule')
    setState({ position: 5 })
    const r = fakeRouter()
    expect(landDetour(r, 'rule', CREATE, loc(CREATE), loc(CREATE))).toBe(true)
    expect(r.go).not.toHaveBeenCalled()
  })
})
