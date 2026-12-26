// 기기 저장소(localStorage·sessionStorage)를 한 곳에서 다룬다.
// 1) 키 이름은 모두 여기 적는다. **키 글자는 바꾸지 않는다**: 이미 쓰는 사람의 로그인·기록이 그 이름으로 남아 있다.
//    새 키를 쓰려면 여기에 더한다 (화면에 글자로 흩어 두면 같은 값을 두 이름으로 쓰거나, 지울 때 하나를 빠뜨린다)
// 2) 읽기·쓰기는 실패해도 던지지 않는다. 저장소를 꺼 둔 브라우저는 storageShim.ts가 메모리 저장소로 바꿔 끼우지만,
//    꽉 찼을 때(쓰기만 실패)나 웹뷰마다 다른 오류는 남는다. 읽기 실패는 '없음', 쓰기 실패는 false다
//
//   local.get(LS.TOKEN)                         // 글 또는 null
//   local.set(LS.FEED_TAB, 'near')              // 됐으면 true
//   local.getJSON<string[]>(LS.SEEN, [])        // 없거나 깨졌으면 기본값
//   session.remove(SS.detour('rule'))

/** localStorage 키 (기기에 남는다) */
export const LS = {
  /** 로그인 토큰(JWT). api.js·소켓·첫 설정 가드가 읽는다 */
  TOKEN: 'raspy_access_token2',
  /** 옛 토큰을 한 번 지웠다는 표시 (11/5 서버 키 교체) */
  TOKEN_RESET_251105: '251105match',
  /** 첫 설정을 마친 토큰 (router/onboardingGuard.ts) */
  ONBOARDED_FOR: 'onboarded_for',
  /** 로그인하러 가기 전 보던 주소와 그 시각 (utils/authRedirect.ts) */
  RETURN_TO: 'returnTo',
  RETURN_TO_AT: 'returnTo_at',
  /** 소셜 로그인을 누른 시각 (OauthCallBack이 막 누른 로그인인지 본다) */
  LOGIN_STARTED: 'login_started',

  /** 유입 측정: 기기 번호, 오늘 방문을 남겼나 (utils/visit.ts) */
  VISITOR_ID: 'visitor_id',
  VISIT_SENT: 'visit_sent',
  /** 가입 전에 한 판 했다 / 상대 구하기를 등록했다 / 무엇을 등록했나 */
  GUEST_PLAYED: 'guest_played',
  PARTNER_REGISTERED: 'partner_registered',
  PARTNER_INFO: 'partner_info',
  /** 가입 전 임기응변 마지막 결과 (GuestPlayView가 남기고 시작 화면·앱 게임이 읽는다) */
  IMPROV_LAST_RESULT: 'improv_last_result',
  /** 최근에 낸 앱 게임 (AppGameView가 남긴다) */
  LAST_APP_GAME: 'last_app_game',
  /** 가입 전 한 판의 마지막 결과 (GuestPlayView. 임기응변만 IMPROV_LAST_RESULT) */
  guestLast: (gameKey: string) => `guest_last_${gameKey}`,

  /** 화면 모드·소리·진동·관중 소리 설정 */
  THEME: 'match_theme',
  SOUND: 'match_sound',
  HAPTICS: 'match_haptics',
  CROWD_SOUND: 'live.crowdSound',
  /** 중계를 익명으로 볼까 */
  LIVE_ANONYMOUS: 'live.anonymous',

  /** 처음 본 결과들 (연출은 처음 한 번만, utils/feel.ts) */
  SEEN: 'match_seen',
  /** 알림함을 마지막으로 연 때 */
  INBOX_SEEN_AT: 'inbox_seen_at',
  /** X로 닫은 진행 중 경기 띠 */
  ACTIVE_GAME_DISMISSED: 'active_game_dismissed',
  /** 하루 첫 접속을 서버에 알린 날 (App.vue) */
  DAILY_FIRST_LAST_CALL: 'daily_first_last_call',
  /** 앱 푸시 토큰, 푸시를 다시 물을 때 */
  PUSH_TOKEN: 'raspy_push_token',
  PUSH_ASK_LATER_UNTIL: 'push_ask_later_until',

  /** 안내를 몇 번 / 한 번 보였나 */
  STORY_SHARED: 'story_shared',
  STORY_GUIDE_SEEN: 'story_guide_seen',
  SHARE_VARIANT: 'share_variant',
  EXPLAIN_CHEER: 'explain_cheer',
  NUDGE_NEIGHBORHOOD: 'nudge_neighborhood',
  SAFETY_TIPS_SEEN: 'safetyTipsSeen',
  HOWTO_SEEN: 'match_howto_seen',
  PLAZA_VISITS: 'plazaVisits',
  START_PHOTO_SKIPS: 'start_photo_skips',

  /** 화면이 기억하는 고름 */
  FEED_TAB: 'feed_tab',
  HOME_SHOW_LOCAL: 'home_show_local',
  LAST_SPORT: 'last_sport',

  /** 이 계정이 지난번 본 꾸미기 열림 목록 (utils/unlockNotice.ts) */
  unlockSeen: (userId: number | string) => `unlock_seen_${userId}`,
} as const

/** sessionStorage 키 (탭을 닫으면 사라진다) */
export const SS = {
  /** 가입하며 고른 아이디 (첫 설정 화면이 받는다) */
  SIGNUP_ID: 'signup_id',
  /** 동네를 골라야 신청되는 요청: 동네를 고르면 다시 보낸다 (api.js가 남긴다) */
  PENDING_APPLY: 'pending_apply',
  /** 열린 경기 목록의 정렬·종류 */
  OPEN_GAMES_FILTER: 'open_games_filter',
  /** 동호회에서 경기를 만들러 갔다 */
  CLUB_FOR_GAME: 'match_club_for_game',
  /** 고르러 다녀오는 길 (utils/backNav.ts) */
  detour: (name: string) => `detour_${name}`,
  /** 화면 파일을 못 받아 한 번 새로 열었다 (router.ts) */
  chunkReload: (fullPath: string) => `chunk_reload_${fullPath}`,
  /** 임기응변 한 판의 진행 (새로 고쳐도 이어서) */
  improvPlay: (playId: number | string) => `improv_play_${playId}`,
  /** 가입 전 한 판: 열린 판, 답을 내는 중 (GuestPlayView) */
  guestOpen: (gameKey: string) => `guest_open_${gameKey}`,
  guestSubmitting: (gameKey: string) => `guest_submitting_${gameKey}`,
} as const

type Area = 'localStorage' | 'sessionStorage'

function store(area: Area) {
  // 저장소는 부를 때마다 window에서 꺼낸다: storageShim이 바꿔 끼운 것(그리고 시험이 바꾼 것)을 쓰게
  const s = () => window[area]
  return {
    /** 없거나 읽지 못하면 null */
    get(key: string): string | null {
      try {
        return s().getItem(key)
      } catch {
        return null
      }
    },
    /** 됐으면 true. 꽉 찼거나 막혔으면 false */
    set(key: string, value: string): boolean {
      try {
        s().setItem(key, value)
        return true
      } catch {
        return false
      }
    },
    remove(key: string): void {
      try {
        s().removeItem(key)
      } catch {
        // 지우지 못하면 남을 뿐이다
      }
    },
    /** 없거나, 읽지 못하거나, JSON이 깨졌으면 fallback */
    getJSON<T>(key: string, fallback: T): T {
      try {
        const raw = s().getItem(key)
        return raw == null ? fallback : (JSON.parse(raw) as T)
      } catch {
        return fallback
      }
    },
    setJSON(key: string, value: unknown): boolean {
      try {
        s().setItem(key, JSON.stringify(value))
        return true
      } catch {
        return false
      }
    },
  }
}

export const local = store('localStorage')
export const session = store('sessionStorage')

/** 로그인 토큰. 없으면 null */
export const getToken = () => local.get(LS.TOKEN)
export const setToken = (token: string) => local.set(LS.TOKEN, token)
export const clearToken = () => local.remove(LS.TOKEN)
