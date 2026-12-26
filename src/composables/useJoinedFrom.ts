// 가입 전 한 판(임기응변)의 결과가 이 기기에 남아 있으면, 막 가입한 사람에게 한 번 보여 주고 지운다 (GuestPlayView의 improv_last_result)
// (12/26 AppGameView에서 옮김. localStorage 쓰는 법은 그대로)
import { local, LS } from '@/utils/storage'
import { ref } from 'vue'
import { improvFeedback } from '@/utils/improv'
import { guestClaimResult, claimedDuels } from '@/utils/visit'
import { getMyId } from '@/utils/me'

export type JoinedFrom = { grade: number; vs: { gameId: number; name: string; result: string } | null }

export function useJoinedFrom(key: string) {
  const versusRef = ref<{ load: () => void } | null>(null)
  const versusCount = ref(0)
  const joinedFrom = ref<JoinedFrom | null>(null)
  if (key === 'improv') {
    try {
      const v = local.getJSON<any>(LS.IMPROV_LAST_RESULT, null)
      const r = v && Date.now() - v.at < 2 * 3600_000 ? improvFeedback(v.result?.feedback) : null
      if (r && !r.empty) {
        // '기록에 남았어요'는 옮기기가 된 때만 (실패해도 같은 말이 떴다, 경로 2 리뷰 N12). 실패면 결과를 지우지 않아 다음에 다시 옮길 때 보인다
        guestClaimResult().then((n) => {
          if (n < 0) return
          versusRef.value?.load() // 옮기기가 끝났으니 친구와의 승부를 다시 읽는다
          const vs = claimedDuels.find((d) => d.key === 'improv')
          joinedFrom.value = { grade: r.grade, vs: vs ? { gameId: vs.gameId, name: vs.opponent, result: vs.result } : null }
          // 가입하며 옮긴 판도 홈 '내 판'의 마지막 판으로 (예전엔 남지 않아 막 가입한 사람이 홈에서 옛 목록만 봤다)
          getMyId().then((uid) => local.set(LS.LAST_APP_GAME, JSON.stringify({ uid, key: 'improv', title: '임기응변 등급', at: Date.now(), line: `${r.grade}등급` }))).catch(() => {})
          local.remove(LS.IMPROV_LAST_RESULT)
        }).catch(() => {})
      } else local.remove(LS.IMPROV_LAST_RESULT)
    } catch {
      // 못 읽으면 보이지 않을 뿐이다
    }
  }
  return { versusRef, versusCount, joinedFrom }
}
