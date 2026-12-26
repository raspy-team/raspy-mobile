// 약관 동의나 첫 설정을 끝내지 않은 사람은 어느 화면으로 들어오든 /welcome으로 보낸다
// (중간에 앱을 닫았거나, 앱의 소셜 로그인으로 설정을 건너뛴 경우)
import type { RouteLocationNormalized, Router } from 'vue-router'
import api from '../api/api'
import { rememberReturnTo } from '../utils/authRedirect'
import { GUEST_GAMES } from '../utils/guestGames'
import { tokenAlive } from '../utils/tokenAlive'

// /cup: 기록 대회는 가입 전에도 연습하고 순위를 본다 (12/21). 열린 것은 로그인 전 손님에게만이다(GUEST_OPEN):
// 로그인한 사람까지 열어 두니, 가입하고 첫 설정(별명 · 약관 동의 · 만 14세 이상)을 건너뛴 채 상금 대회에 신청하고 도전했다 (12/22 시뮬레이터)
// /live/·/watch/·/vote/: 중계·관전·투표 링크는 로그인 전에도 (경로 5 리뷰 S1, 경로 2 리뷰 N3)
const OPEN = ['/init', '/group/login', '/password-reset', '/oauth/callback', '/welcome', '/dev', '/club/join', '/s/', '/try/', '/live/', '/watch/', '/vote/']
const GUEST_OPEN = ['/cup']
// 확인한 표시는 그 로그인(토큰)에만 붙인다. 로그아웃이 페이지를 새로 열지 않아, 같은 탭에서 첫 설정을 안 끝낸 아이디로 로그인하면
// /welcome을 건너뛰었고, 로그아웃한 사람도 열린 주소처럼 지나갔다 (경로 1 리뷰 N12)
// 확인한 토큰은 기기에도 남긴다: 첫 설정은 한 번 끝나면 되돌아가지 않는데, 앱을 열 때마다 첫 화면이 서버 답(최대 6초)을 기다렸다 (11/11 쌓이는 피로 전수표)
const KEY = 'onboarded_for'
let doneFor = (() => { try { return localStorage.getItem(KEY) } catch { return null } })()
const token = () => localStorage.getItem('raspy_access_token2')

function remember(t: string | null) {
  doneFor = t
  try { if (t) localStorage.setItem(KEY, t) } catch { /* 다음에 한 번 더 물을 뿐 */ }
}

export function markOnboarded() {
  remember(token())
}

/** 로그인 전(또는 토큰이 끝난) 사람이 갈 곳: 조사의 도착 게임은 가입 없이 한 판부터 (3단계 '로그인을 미룰까' C), 나머지는 시작 화면 */
function toStart(to: RouteLocationNormalized) {
  const key = to.path.match(/^\/play\/([^/]+)$/)?.[1]
  if (key && GUEST_GAMES[key as keyof typeof GUEST_GAMES]) return { path: `/try/${key}`, query: to.query }
  // 없는 주소는 기억하지 않는다: 가입까지 하고 도착한 곳이 '없는 페이지'였다 (목적 판정 11/11 부분 1)
  if (!to.matched.some((r) => r.path.includes(':pathMatch'))) rememberReturnTo(to.fullPath)
  return '/init'
}

export function installOnboardingGuard(router: Pick<Router, 'beforeEach'>) {
  router.beforeEach(async (to) => {
    if (OPEN.some((p) => to.path.startsWith(p))) return true
    if (GUEST_OPEN.some((p) => to.path.startsWith(p)) && !tokenAlive()) return true
    // 없는 주소는 누구에게나 '이 페이지는 없어요'를 보인다 (quality-rules G-4: 로그인 전이면 말없이 시작 화면으로 보내 무슨 일인지 몰랐다)
    if (to.matched.some((r) => r.path.includes(':pathMatch'))) return true
    if (doneFor && doneFor === token() && tokenAlive()) return true
    // 로그인 전이면 화면을 그리기 전에 시작 화면으로 (보던 주소는 기억)
    // 끝난 토큰도 로그인 전으로 본다 (11/14: 통과시킨 뒤 화면의 첫 요청이 401이 되어 가입 화면으로 튕겼다)
    if (!tokenAlive()) {
      // 끝난 토큰은 지운다: 남겨 두면 시작 화면이 로그인한 사람으로 보고 되돌려 보낸다
      try { localStorage.removeItem('raspy_access_token2') } catch { /* 다음 요청의 401이 지운다 */ }
      return toStart(to)
    }
    try {
      // 첫 화면을 그리기 전에 묻는 것이라 짧게 기다린다. 답이 없으면 막지 않고 들여보낸다
      // 401이면 갈 곳은 여기서 정한다 (api.js가 따로 /init으로 보내지 않게)
      const { data } = await api.get('/api/auth/onboarding', { timeout: 6000, skipAuthRedirect: true })
      if (data.termsAgreed && data.onboarded) {
        remember(token())
        return true
      }
      if (!to.matched.some((r) => r.path.includes(':pathMatch'))) rememberReturnTo(to.fullPath)
      return '/welcome'
    } catch (e: any) {
      // 토큰이 끝났다: 로그인 전과 같이 (광고 링크로 온 사람이 예전 로그인 흔적 때문에 한 판 대신 시작 화면을 보지 않게, 9e)
      if (e.response?.status === 401) return toStart(to)
      return true // 서버를 못 부르면 막지 않는다
    }
  })
}
