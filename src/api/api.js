import { rememberReturnTo } from '../utils/authRedirect'
import { netStart, netEnd } from '../stores/net'
import axios from 'axios'
import { markServer } from '../stores/server'
import { API_BASE_URL } from '@/config/server'

let routerInstance = null

// 사람이 누른 게 아니라 앱이 뒤에서 부르는 요청 (401이어도 화면을 옮기지 않는다)
const BACKGROUND_CALLS = ['/api/access/daily-first', '/api/guest/plays/claim', '/api/partner-requests/claim']

export const setRouter = (router) => {
  routerInstance = router
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  // 서버가 다시 켜지는 동안 요청이 끝없이 기다리지 않게 (배포 직후 등)
  timeout: 15000,
})

// 뒤로 가면 보던 그대로 (11/15 고병연: 뒤로 갔더니 보던 곳이 아니라 새로 불러와 뼈대부터 다시 그렸다).
// 화면은 뒤로 갈 때마다 새로 만들어지고 자료를 다시 묻는다. 뒤로 가는 순간(BACK_MS)의 GET은 방금 받아 둔 답을 그대로 돌려줘서
// 뼈대 없이 곧바로 그려지고, 보던 자리(스크롤)도 맞는다. 다시 불러와야 하는 때에는 받아 둔 것을 버린다:
// - 무엇이든 바꾸는 요청(POST·PATCH·PUT·DELETE)을 보냈을 때: 신청·승인·저장 뒤에 뒤로 가면 새로 받는다
// - 서버가 바뀜 신호를 보냈을 때(websocket/userChannel): 자리를 비운 사이 결과가 났으면 새로 받는다
// - 받은 지 3분이 지났을 때. 당겨서 새로 고침·탭 이동·앞으로 가기는 늘 새로 받는다
const BACK_MS = 1200
const KEEP_MS = 3 * 60_000
// 판·점수판·대화처럼 순간마다 바뀌는 것은 받아 두지 않는다
const LIVE_URL = /\/(detail|live|game-logs|dialog|chat|realtime|battle|rooms|lobby|waiting)(\/|\?|$)/
const kept = new Map() // 주소 → { at, body, headers }
let backUntil = 0
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { backUntil = Date.now() + BACK_MS }, true)
export const forgetResponses = () => kept.clear()
const send = axios.getAdapter(axios.defaults.adapter)
api.defaults.adapter = async (config) => {
  const method = String(config.method || 'get').toLowerCase()
  if (method !== 'get') { kept.clear(); return send(config) }
  const key = `${localStorage.getItem('raspy_access_token2')?.slice(-12) || ''} ${axios.getUri(config)}`
  const plain = (!config.responseType || config.responseType === 'json') && !LIVE_URL.test(String(config.url || ''))
  if (plain && Date.now() < backUntil) {
    const hit = kept.get(key)
    if (hit && Date.now() - hit.at < KEEP_MS) return { data: hit.body, status: 200, statusText: 'OK', headers: hit.headers, config, request: null }
  }
  const res = await send(config)
  if (plain && res.status === 200 && typeof res.data === 'string') {
    if (kept.size > 80) kept.delete(kept.keys().next().value)
    kept.set(key, { at: Date.now(), body: res.data, headers: res.headers })
  }
  return res
}

// 요청 인터셉터: 토큰 자동 포함
api.interceptors.request.use(config => {
  netStart()
  const token = localStorage.getItem('raspy_access_token2')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
}, error => {
  return Promise.reject(error)
})


// 알림이 쓸모 있어지는 순간: 상대·주최자·결과를 기다리게 되는 요청이 성공했을 때 휴대폰 알림 권한을 묻는다(앱만, 한 번).
// 앱 게임 화면에서만 묻던 것을 만나서 하는 경기(신청·열기·결과 내기)와 도전·동호회·대회 신청까지 넓혔다 (경로 1 리뷰 N1, 경로 9 Q2)
const WAIT_CALLS = [
  /^\/api\/games\/create/, /^\/api\/games\/\d+\/apply/, /^\/api\/games\/\d+\/result$/, /^\/api\/play-with-me-too\/request/,
  /^\/api\/app-games\/plays\/\d+\/submit/, /^\/api\/app-games\/duels\/\d+\/challenge/, /^\/api\/app-games\/[^/]+\/realtime\/invite/,
  /^\/api\/clubs\/join/, /^\/api\/clubs\/\d+\/matches/, /^\/api\/tournaments\/\d+\/apply/, /^\/api\/partner-requests$/, /^\/api\/friends\/request/,
]
let pushAsked = false
function maybeAskPush(config) {
  if (pushAsked || String(config?.method).toLowerCase() !== 'post') return
  const url = String(config.url || '').replace(/^https?:\/\/[^/]+/, '').split('?')[0]
  if (!WAIT_CALLS.some((r) => r.test(url))) return
  pushAsked = true
  // 무엇을 기다리게 됐는지로 이유를 말한다. 화면 이동·시트 닫기가 끝난 뒤에 묻는다: 그 사이에 열면 뒤로 신호에 창이 닫혀
  // 아무도 안 눌렀는데 '나중에'로 적혔다 (11/13 안드로이드 실제 기기 한 바퀴)
  const reason = /\/apply/.test(url) ? '신청이 받아들여지면 바로 알려 드려요'
    : /\/games\/create/.test(url) ? '누가 신청하면 바로 알려 드려요'
    : /\/result$/.test(url) ? '상대가 결과를 확인하면 알려 드려요'
    : undefined
  setTimeout(() => import('../utils/nativeBridge').then(({ askPushPermission }) => askPushPermission(reason)).catch(() => {}), 1500)
}

api.interceptors.response.use(
  response => {
    netEnd()
    markServer(null)
    maybeAskPush(response.config)
    return response
  },
  async error => {
    netEnd()
    // 오래 걸려도 되는 요청(임기응변 반응 등)은 시간 초과를 '서버가 안 된다' 띠로 알리지 않는다. 그 화면이 스스로 알린다
    if (!error.config?.quiet) markServer(error)
    const config = error.config

    // 재시도 횟수 제한
    config.__retryCount = config.__retryCount || 0
    const maxRetries = 3

    const isRetryable503 =
      (error.response && error.response.status === 503) ||
      (error.code === 'ERR_FAILED' && error.message.includes('503'))

    // quiet 요청(임기응변 반응·채점)은 다시 보내지 않는다: AI 채점이 여러 번 돌 수 있다 (11/11 리뷰 R6)
    if (isRetryable503 && !config.quiet && config.__retryCount < maxRetries) {
      config.__retryCount += 1
      await new Promise(resolve => setTimeout(resolve, 500))
      return api(config)
    }

  // 428: 동네가 필요하다 (경기 열기·신청). 내 동네 화면으로 보내고, 고르면 보던 화면으로 돌아온다
  if (error.response && error.response.status === 428 && routerInstance) {
    const here = routerInstance.currentRoute.value
    // 신청하다 막혔으면 동네를 고른 뒤 그 신청을 이어서 한다 (11/13 실제 기기 한 바퀴: 돌아와서 '신청'을 한 번 더 눌러야 했다)
    const apply = String(error.config?.url || '').match(/\/api\/games\/(\d+)\/apply/)
    if (apply) {
      try { sessionStorage.setItem('pending_apply', JSON.stringify({ url: error.config.url, params: error.config.params || null })) } catch { /* 못 남기면 다시 누르면 된다 */ }
    }
    if (here.path !== '/neighborhood') {
      routerInstance.push({ path: '/neighborhood', query: { back: here.fullPath, reason: error.response.data?.message } })
    }
  }

  // 만나서 하는 경기에 본인인증이 필요하다 (안전·신뢰 H, 서버 IdentityService.REQUIRED_MESSAGE). 인증 화면으로 보내고 끝나면 돌아온다
  if (error.response?.status === 400 && String(error.response.data?.message || '').includes('휴대폰 본인인증') && routerInstance) {
    const here = routerInstance.currentRoute.value
    if (here.path !== '/verify') routerInstance.push({ path: '/verify', query: { back: here.fullPath } })
  }

  // 401 처리
  if (error.response && error.response.status === 401) {
    // 요청 URL 추출
    const requestUrl = error.config && error.config.url

    // 현재 페이지 경로 확인
    const currentPath = window.location.pathname

    if (requestUrl && requestUrl.includes('/api/auth/login')) {
        // 로그인 API에서 401은 라우터 변경하지 않음
        localStorage.removeItem('raspy_access_token2')
        return Promise.reject(error)
    }

    // 단체 로그인 화면의 401은 그 화면이 직접 보인다
    if (currentPath.startsWith('/group/login')) {
        return Promise.reject(error)
    }

    // 그 외 401은 시작 화면으로. 보던 주소는 기억해 두고 로그인 뒤 돌려보낸다
    localStorage.removeItem('raspy_access_token2')
    // 부른 쪽이 갈 곳을 직접 정하는 요청 (라우터 가드: 가입 없이 한 판 링크는 /try로). 여기서 /init으로 보내면 가드의 결정을 덮는다
    // 뒤에서 조용히 부르는 요청(앱을 열 때 한 번)도 화면을 옮기지 않는다: 갈 곳은 라우터 가드가 정한다.
    // 둘이 함께 옮기면 먼저 끝난 쪽이 이겨, 가입 없이 한 판 링크가 /try 대신 /init으로 가곤 했다
    if (config?.skipAuthRedirect || BACKGROUND_CALLS.some((u) => requestUrl?.includes(u))) return Promise.reject(error)
    // 가입 없이 쓰는 화면(가입 전 한 판·상대 구하기)은 로그인이 필요 없다: 끝난 토큰만 지우고 그 화면에 둔다
    if (currentPath.startsWith('/try/')) return Promise.reject(error)
    // 기록 대회도 가입 없이 본다: 대회를 불러오는 요청이 막혀도 연습은 된다 (12/21: 서버 배포 중에 손님이 시작 화면으로 튕겼다). 신청·도전(POST)은 로그인하러 간다
    if (currentPath === '/cup' && config?.method === 'get') return Promise.reject(error)
    rememberReturnTo(routerInstance?.currentRoute.value.fullPath || window.location.pathname + window.location.search)
    if (routerInstance) {
      routerInstance.push('/init')
    } else {
      window.location.href = '/init'
    }
}

    return Promise.reject(error)
  }
)


// 나랑도해 API
export const playWithMeTooAPI = {
  // 나랑도해 요청 보내기
  async sendRequest(targetUserId, ruleId) {
    const response = await api.post('/api/play-with-me-too/request', null, {
      params: {
        targetUserId,
        ruleId
      }
    })
    return response.data
  },

  // 나랑도해 요청 취소
  async cancelRequest(targetUserId) {
    const response = await api.delete('/api/play-with-me-too/request', {
      params: { targetUserId }
    })
    return response.data
  },

  // 나랑도해 요청 수락
  async acceptRequest(requesterId) {
    const response = await api.post('/api/play-with-me-too/accept', null, {
      params: {
        requesterId
      }
    })
    return response.data
  },

  // 나랑도해 요청 거절
  async rejectRequest(requesterId) {
    const response = await api.post('/api/play-with-me-too/reject', null, {
      params: {
        requesterId
      }
    })
    return response.data
  },

  // 나랑도해 요청 확인
  async checkRequest(fromUserId) {
    const response = await api.get('/api/play-with-me-too/check-request', {
      params: { fromUserId }
    })
    return response.data
  },

  // 받은 요청들 조회
  async getReceivedRequests() {
    const response = await api.get('/api/play-with-me-too/received-requests')
    return response.data
  },

  // 보낸 요청들 조회
  async getSentRequests() {
    const response = await api.get('/api/play-with-me-too/sent-requests')
    return response.data
  },

  // 특정 유저와의 도전 상태 확인 (모든 상태 포함, 게임 정보 포함)
  async getStatusWithUser(otherUserId) {
    const response = await api.get('/api/play-with-me-too/status-with-user', {
      params: { otherUserId }
    })
    return response.data
  }
}

export default api
