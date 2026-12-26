import { beforeEach, describe, expect, it, vi } from 'vitest'
import { jwtIn } from '../test/jwt'

const POST = vi.fn()
const GET = vi.fn()
const apiPost = vi.fn()
vi.mock('../api/client', () => ({ POST: (...a: unknown[]) => POST(...a), GET: (...a: unknown[]) => GET(...a) }))
vi.mock('../api/api', () => ({ default: { post: (...a: unknown[]) => apiPost(...a) } }))
vi.mock('./install', () => ({ isStandalone: () => false }))

/** 첫 화면 주소를 정하고 visit 모듈을 새로 읽는다 (모듈이 뜰 때 주소를 잡는다) */
async function load(href = 'https://matchapp.me/') {
  window.history.replaceState(null, '', href)
  vi.resetModules()
  return import('./visit')
}

beforeEach(() => {
  POST.mockReset().mockResolvedValue({ data: {} })
  GET.mockReset()
  apiPost.mockReset()
  delete (window as { __memoryStorage?: boolean }).__memoryStorage
})

describe('기기 번호', () => {
  it('한 번 만들면 같은 번호를 쓴다', async () => {
    const v = await load()
    const id = v.getVisitorId()
    expect(id).toBeTruthy()
    expect(v.getVisitorId()).toBe(id)
    expect(localStorage.getItem('visitor_id')).toBe(id)
  })
})

describe('trackVisit: 하루 한 번 방문', () => {
  it('꼬리표를 싣고, utm_content는 캠페인 뒤에 붙인다', async () => {
    const v = await load('https://matchapp.me/cup?utm_source=instagram&utm_campaign=1105&utm_content=creatorA&r=abc')
    await v.trackVisit()
    expect(POST).toHaveBeenCalledOnce()
    const body = POST.mock.calls[0][1].body
    expect(body).toMatchObject({ source: 'instagram', campaign: '1105/creatorA', landingPath: '/cup', share: 'abc', standalone: false })
    expect(POST.mock.calls[0][1].quiet).toBe(true)
  })

  it('같은 날 두 번 열면 한 번만 남긴다', async () => {
    const v = await load()
    await v.trackVisit()
    await v.trackVisit()
    expect(POST).toHaveBeenCalledOnce()
  })

  it('로그인 전에 남긴 뒤 로그인하면 한 번 더 (그 사람을 붙인다)', async () => {
    const v = await load()
    await v.trackVisit()
    localStorage.setItem('raspy_access_token2', jwtIn(3600))
    await v.trackVisit()
    expect(POST).toHaveBeenCalledTimes(2)
  })

  it('로그인해서 남긴 날 로그아웃해도 다시 남기지 않는다', async () => {
    localStorage.setItem('raspy_access_token2', jwtIn(3600))
    const v = await load()
    await v.trackVisit()
    localStorage.removeItem('raspy_access_token2')
    await v.trackVisit()
    expect(POST).toHaveBeenCalledOnce()
  })

  it('보내기에 실패하면 표시를 남기지 않아 다음에 다시 보낸다', async () => {
    POST.mockRejectedValueOnce(new Error('down'))
    const v = await load()
    await v.trackVisit()
    expect(localStorage.getItem('visit_sent')).toBeNull()
    await v.trackVisit()
    expect(POST).toHaveBeenCalledTimes(2)
  })

  it('메모리 저장소로 도는 브라우저는 세지 않는다', async () => {
    ;(window as { __memoryStorage?: boolean }).__memoryStorage = true
    const v = await load()
    await v.trackVisit()
    expect(POST).not.toHaveBeenCalled()
  })
})

describe('상대 구하기 등록 기억', () => {
  it('2주 안이면 읽고, 지나면 잊는다', async () => {
    const v = await load()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T10:00:00'))
    v.markPartnerRegistered({ sport: 'tennis', sportLabel: '테니스', dongName: '역삼동', timeLabels: [] })
    expect(v.readPartnerInfo()?.dongName).toBe('역삼동')
    vi.setSystemTime(new Date('2026-12-16T10:00:01'))
    expect(v.readPartnerInfo()).toBeNull()
  })

  it('깨진 기록은 없는 것으로', async () => {
    const v = await load()
    localStorage.setItem('partner_info', '{oops')
    expect(v.readPartnerInfo()).toBeNull()
  })
})

describe('claimGuestPlays: 가입 전 판 옮기기', () => {
  it('로그인 전이면 하지 않는다', async () => {
    const v = await load()
    v.markGuestPlayed()
    expect(await v.claimGuestPlays()).toBe(0)
    expect(GET).not.toHaveBeenCalled()
  })

  it('첫 설정 전이면 옮기지 않는다 (친구에게 자동 닉네임으로 결과가 가지 않게)', async () => {
    localStorage.setItem('raspy_access_token2', jwtIn(3600))
    GET.mockResolvedValue({ data: { termsAgreed: true, onboarded: false } })
    const v = await load()
    v.markGuestPlayed()
    expect(await v.claimGuestPlays()).toBe(0)
    expect(POST).not.toHaveBeenCalled()
    expect(localStorage.getItem('guest_played')).toBe('1')
  })

  it('첫 설정 뒤에는 옮기고 표시를 지운다', async () => {
    localStorage.setItem('raspy_access_token2', jwtIn(3600))
    GET.mockResolvedValue({ data: { termsAgreed: true, onboarded: true } })
    POST.mockResolvedValue({ data: { claimed: 2, duels: [{ gameId: 1, key: 'improv', opponent: 'a', result: 'WIN' }] } })
    const v = await load()
    v.markGuestPlayed()
    expect(await v.claimGuestPlays()).toBe(2)
    expect(await v.guestClaimResult()).toBe(2)
    expect(v.claimedDuels).toHaveLength(1)
    expect(localStorage.getItem('guest_played')).toBeNull()
  })

  it('실패하면 -1 (다음에 열 때 다시)', async () => {
    localStorage.setItem('raspy_access_token2', jwtIn(3600))
    GET.mockRejectedValue(new Error('down'))
    const v = await load()
    v.markGuestPlayed()
    expect(await v.claimGuestPlays()).toBe(-1)
    expect(localStorage.getItem('guest_played')).toBe('1')
  })
})

describe('다른 브라우저로 넘어가기', () => {
  it('한 판도 안 했고 대회에서 온 것도 아니면 표를 받지 않는다', async () => {
    const v = await load('https://matchapp.me/init')
    expect(await v.handoffCode()).toBe('')
    expect(apiPost).not.toHaveBeenCalled()
  })

  it('대회에서 가입하러 온 기기는 표를 받는다', async () => {
    apiPost.mockResolvedValue({ data: { code: 'abc' } })
    const v = await load('https://matchapp.me/init?from=cup')
    expect(await v.handoffCode()).toBe('abc')
  })

  it('표를 받은 새 브라우저는 그 번호를 이어 쓰고, 주소에서 표를 지운다', async () => {
    apiPost.mockResolvedValue({ data: { visitorId: 'old-device' } })
    const v = await load('https://matchapp.me/play/improv?h=abcdefgh.123.sig&x=1')
    await v.adoptHandoff()
    expect(localStorage.getItem('visitor_id')).toBe('old-device')
    expect(localStorage.getItem('guest_played')).toBe('1')
    expect(window.location.search).toBe('?x=1')
    expect(localStorage.getItem('returnTo')).toBe('/play/improv')
  })

  it('대회에서 넘어왔으면 가입 뒤 대회로 (옮길 판은 없다)', async () => {
    apiPost.mockResolvedValue({ data: { visitorId: 'old-device' } })
    const v = await load('https://matchapp.me/init?from=cup&h=abcdefgh.123.sig')
    await v.adoptHandoff()
    expect(localStorage.getItem('guest_played')).toBeNull()
    expect(localStorage.getItem('returnTo')).toBe('/cup?join=1')
  })

  it('이 브라우저에서 이미 한 판 했으면 남의 표로 내 판을 잃지 않는다', async () => {
    localStorage.setItem('guest_played', '1')
    localStorage.setItem('visitor_id', 'mine')
    const v = await load('https://matchapp.me/?h=abcdefgh.123.sig')
    await v.adoptHandoff()
    expect(apiPost).not.toHaveBeenCalled()
    expect(localStorage.getItem('visitor_id')).toBe('mine')
  })

  it('꼴이 틀린 표는 무시한다', async () => {
    const v = await load('https://matchapp.me/?h=<script>')
    await v.adoptHandoff()
    expect(apiPost).not.toHaveBeenCalled()
  })
})
