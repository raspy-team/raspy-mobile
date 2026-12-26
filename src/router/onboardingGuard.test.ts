import { beforeEach, describe, expect, it, vi } from 'vitest'
import { jwtIn } from '../test/jwt'

const get = vi.fn()
vi.mock('../api/api', () => ({ default: { get: (...a: unknown[]) => get(...a) } }))

type To = { path: string; fullPath: string; query: Record<string, string>; matched: { path: string }[] }
const to = (fullPath: string, notFound = false): To => {
  const u = new URL(fullPath, 'https://matchapp.me')
  return {
    path: u.pathname,
    fullPath,
    query: Object.fromEntries(u.searchParams),
    matched: [{ path: notFound ? '/:pathMatch(.*)*' : u.pathname }],
  }
}

const TOKEN = 'raspy_access_token2'

/** 가드 모듈을 새로 읽는다 (확인한 토큰을 모듈이 뜰 때 저장소에서 읽는다) */
async function guard() {
  vi.resetModules()
  const mod = await import('./onboardingGuard')
  let fn: ((t: To) => Promise<unknown>) | null = null
  mod.installOnboardingGuard({ beforeEach: ((g: (t: To) => Promise<unknown>) => (fn = g)) as never })
  return { run: (t: To) => fn!(t), markOnboarded: mod.markOnboarded }
}

const onboarding = (termsAgreed: boolean, onboarded: boolean) => get.mockResolvedValue({ data: { termsAgreed, onboarded } })

beforeEach(() => {
  get.mockReset()
})

describe('onboardingGuard: 로그인 전', () => {
  it('열린 주소(시작·공유·중계)는 그냥 통과', async () => {
    const { run } = await guard()
    for (const p of ['/init', '/welcome', '/s/abc', '/live/3', '/vote/2', '/try/improv']) expect(await run(to(p))).toBe(true)
    expect(get).not.toHaveBeenCalled()
  })

  it('손님은 /cup에 들어간다 (가입 전 연습·순위)', async () => {
    const { run } = await guard()
    expect(await run(to('/cup'))).toBe(true)
  })

  it('잠긴 화면이면 시작 화면으로 보내고 보던 주소를 기억한다', async () => {
    const { run } = await guard()
    expect(await run(to('/profile?tab=2'))).toBe('/init')
    expect(localStorage.getItem('returnTo')).toBe('/profile?tab=2')
  })

  it('조사 도착 게임(/play/improv)은 가입 없이 한 판으로 (꼬리표 유지)', async () => {
    const { run } = await guard()
    expect(await run(to('/play/improv?utm_source=instagram'))).toEqual({ path: '/try/improv', query: { utm_source: 'instagram' } })
  })

  it('손님 게임이 아닌 /play/는 시작 화면으로', async () => {
    const { run } = await guard()
    expect(await run(to('/play/alkkagi'))).toBe('/init')
  })

  it('없는 주소는 "없는 페이지"를 보이고 기억하지 않는다', async () => {
    const { run } = await guard()
    expect(await run(to('/no-such', true))).toBe(true)
    expect(localStorage.getItem('returnTo')).toBeNull()
  })

  it('끝난 토큰은 지우고 로그인 전처럼 다룬다', async () => {
    localStorage.setItem(TOKEN, jwtIn(-10))
    const { run } = await guard()
    expect(await run(to('/profile'))).toBe('/init')
    expect(localStorage.getItem(TOKEN)).toBeNull()
    expect(get).not.toHaveBeenCalled()
  })

  it('끝난 토큰이면 /cup도 손님으로 통과', async () => {
    localStorage.setItem(TOKEN, jwtIn(-10))
    const { run } = await guard()
    expect(await run(to('/cup'))).toBe(true)
  })
})

describe('onboardingGuard: 로그인한 사람', () => {
  beforeEach(() => localStorage.setItem(TOKEN, jwtIn(3600)))

  it('첫 설정을 마쳤으면 통과하고 그 토큰을 기기에 남긴다', async () => {
    onboarding(true, true)
    const { run } = await guard()
    expect(await run(to('/profile'))).toBe(true)
    expect(localStorage.getItem('onboarded_for')).toBe(localStorage.getItem(TOKEN))
  })

  it('한 번 확인한 토큰은 다시 묻지 않는다 (앱을 열 때마다 기다리지 않게)', async () => {
    onboarding(true, true)
    const { run } = await guard()
    await run(to('/profile'))
    await run(to('/feed'))
    expect(get).toHaveBeenCalledTimes(1)
    // 새로 열어도(모듈을 다시 읽어도) 기기에 남은 표시로 바로 통과
    const again = await guard()
    expect(await again.run(to('/feed'))).toBe(true)
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('가입만 하고 첫 설정 전이면 /cup에서도 첫 설정으로 보낸다 (상금 대회에 약관 없이 신청하던 일)', async () => {
    onboarding(true, false)
    const { run } = await guard()
    expect(await run(to('/cup?join=1'))).toBe('/welcome')
    expect(localStorage.getItem('returnTo')).toBe('/cup?join=1')
  })

  it('약관 동의 전이어도 첫 설정으로', async () => {
    onboarding(false, true)
    const { run } = await guard()
    expect(await run(to('/feed'))).toBe('/welcome')
  })

  it('다른 계정으로 바꾸면 그 토큰으로 다시 묻는다', async () => {
    onboarding(true, true)
    const { run } = await guard()
    await run(to('/feed'))
    localStorage.setItem(TOKEN, jwtIn(7200))
    onboarding(true, false)
    expect(await run(to('/feed'))).toBe('/welcome')
  })

  it('markOnboarded 뒤에는 묻지 않는다 (첫 설정을 막 끝낸 화면)', async () => {
    const { run, markOnboarded } = await guard()
    markOnboarded()
    expect(await run(to('/feed'))).toBe(true)
    expect(get).not.toHaveBeenCalled()
  })

  it('서버가 401이면 로그인 전처럼', async () => {
    get.mockRejectedValue({ response: { status: 401 } })
    const { run } = await guard()
    expect(await run(to('/play/improv'))).toEqual({ path: '/try/improv', query: {} })
  })

  it('서버를 못 부르면 막지 않는다', async () => {
    get.mockRejectedValue(new Error('timeout'))
    const { run } = await guard()
    expect(await run(to('/feed'))).toBe(true)
  })

  it('묻는 요청은 짧게 기다리고 401을 여기서 다룬다', async () => {
    onboarding(true, true)
    const { run } = await guard()
    await run(to('/feed'))
    expect(get).toHaveBeenCalledWith('/api/auth/onboarding', { timeout: 6000, skipAuthRedirect: true })
  })
})
