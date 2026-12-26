// 가입 없이 한 판(GuestPlayView)이 이 기기에 남겨 두는 것: 열린 판, 내다 만 답, 방금 결과
import type { components } from '@/api/schema'

type Play = components['schemas']['GuestPlayResponse']
type Result = components['schemas']['GuestResultResponse']

export interface GuestLast {
  at: number
  playId: number | null
  from: number | null
  duel: number | null
  q: string | null
  result: Result
  problem: string
  answer: string
}

interface Link {
  fromPlay?: number
  fromDuel?: number
  firstQuestion?: string
  signedIn: boolean
  memberOnInvite: boolean
}

export function useGuestSaved(key: string, link: Link) {
  const { fromPlay, fromDuel, firstQuestion, signedIn, memberOnInvite } = link

  // 하던 판 이어 하기: 새로 고침·인스타 앱 안 브라우저를 닫았다 연 사람이 시작 화면을 한 번 더 거치지 않고 바로 판으로 (경로 3 리뷰 R1).
  // 이 탭에 열린 판 번호와 마감만 둔다. 서버가 같은 판을 돌려준다(내지 않은 판·같은 도전장의 열린 판)
  const OPEN_KEY = `guest_open_${key}`
  function rememberOpen(p: Play | null) {
    try {
      if (p) sessionStorage.setItem(OPEN_KEY, JSON.stringify({ playId: p.playId, deadlineAt: p.deadlineAt }))
      else sessionStorage.removeItem(OPEN_KEY)
    } catch { /* 저장이 막히면 시작 화면부터 */ }
  }
  function openSaved(): boolean {
    try {
      const v = JSON.parse(sessionStorage.getItem(OPEN_KEY) || 'null')
      return !!v && new Date(v.deadlineAt).getTime() > Date.now()
    } catch {
      return false
    }
  }

  const PENDING_KEY = `guest_submitting_${key}`
  function pendingSubmit(): { play: Play; answer: string } | null {
    try {
      const v = JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null')
      // 낸 지 10분이 넘은 것은 버린다 (오래된 탭을 다시 열었을 때 옛 판을 내지 않게)
      if (!(v?.play?.playId && typeof v.answer === 'string' && Date.now() - v.at < 600_000)) return null
      // 같은 링크에서 낸 것만 다시 낸다: 다른 도전장 링크를 같은 탭에서 열었는데 옛 판을 내면 안 된다. 로그인한 사람은 초대 판일 때만 손님 판을 낸다
      if ((v.from ?? null) !== (fromPlay ?? null) || (v.duel ?? null) !== (fromDuel ?? null)) return null
      if (signedIn && !memberOnInvite) return null
      return v
    } catch {
      return null
    }
  }
  function savePending(play: Play, answer: string) {
    try { sessionStorage.setItem(PENDING_KEY, JSON.stringify({ at: Date.now(), play, answer, from: fromPlay ?? null, duel: fromDuel ?? null })) } catch { /* 못 남기면 새로 고침 때 새 판 */ }
  }
  function clearPending() {
    try { sessionStorage.removeItem(PENDING_KEY) } catch { /* 없음 */ }
  }

  // ── 결과 남겨 두기 ──
  // 결과를 보고 인스타 스토리에 올리러 갔다가 같은 링크로 돌아오면 결과가 사라져 처음 화면이었다 (걷기 P1).
  // 이 기기에 2시간 남겨 두고, 친구 도전장(?c=)으로 온 게 아니면 돌아왔을 때 그 결과를 다시 보여 준다
  // 임기응변은 가입 뒤 게임 화면(AppGameView)이 같은 이름으로 '방금 판'을 읽는다. 다른 손님 게임도 새로 고침에 결과가 사라졌다 (경로 3 훑기)
  const LAST_KEY = key === 'improv' ? 'improv_last_result' : `guest_last_${key}`
  const LAST_MS = 2 * 3600_000
  function saveLast(v: { playId: number | null; result: Result | null; problem: string; answer: string }) {
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ at: Date.now(), playId: v.playId, from: fromPlay ?? null, duel: fromDuel ?? null, q: firstQuestion ?? null, result: v.result, problem: v.problem, answer: v.answer }))
    } catch {
      // 못 남기면 돌아왔을 때 처음 화면일 뿐이다
    }
  }
  /** 되살릴 결과 (없거나 지금 링크와 맞지 않으면 null) */
  function readLast(): GuestLast | null {
    try {
      const v = JSON.parse(localStorage.getItem(LAST_KEY) || 'null')
      if (!v?.result || Date.now() - v.at > LAST_MS) return null
      // 다른 도전장 링크로 왔으면 그 도전장을 풀게 한다 (같은 도전장이거나 도전장 없이 왔을 때만 되살린다)
      if (fromPlay && v.from !== fromPlay && v.playId !== fromPlay) return null
      // 가입한 친구의 초대(?d=)도 같다: 최근에 한 판 한 사람이 친구의 링크를 누르면 제 옛 결과가 초대를 가려, 두 시간 동안 그 초대를 풀 길이 없었다 (11/16 검토)
      if (fromDuel && v.duel !== fromDuel) return null
      // 다른 광고(?q=다른 상황)를 보고 왔으면 그 상황부터 (옛 결과가 광고 상황을 가렸다, 경로 10 리뷰 I6)
      if (firstQuestion && v.q !== firstQuestion) return null
      return v
    } catch {
      return null
    }
  }

  return { rememberOpen, openSaved, pendingSubmit, savePending, clearPending, saveLast, readLast }
}
