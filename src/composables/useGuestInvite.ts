// 가입 없이 한 판(GuestPlayView)으로 들어온 길: 광고가 보여 준 질문·상황, 친구의 도전장·대결 초대
import { ref, computed } from 'vue'
import { GET } from '@/api/client'
import { getVisitorId } from '@/utils/visit'

interface Link {
  key: string
  firstQuestion?: string
  fromPlay?: number
  fromDuel?: number
  fromUser?: number
  challengeK?: string
}

export function useGuestInvite({ key, firstQuestion, fromPlay, fromDuel, fromUser, challengeK }: Link) {
  // 광고 질문의 글자 (없거나 못 불러오면 원래 소개 한 줄)
  const adQuestion = ref<{ q: string; a: string; b: string } | null>(null)
  if (key === 'nunchi' && firstQuestion) {
    GET('/api/nunchi/questions', { query: { ids: firstQuestion } }).then(({ data }) => { adQuestion.value = data[0] ?? null }).catch(() => {})
  }
  // 임기응변: 광고·글이 보여 준 상황 (?q=)
  const adSituation = ref<{ who: string; line: string } | null>(null)
  if (key === 'improv' && firstQuestion) {
    GET('/api/improv/situations/{id}', { path: { id: firstQuestion }, quiet: true }).then(({ data }) => { adSituation.value = data ?? null }).catch(() => {})
  }

  // 서버가 이 링크를 도전장으로 받아 줄지 (같은 게임의 낸 판이고, 이 기기가 아직 안 푼 것). 못 받으면 도전장이라고 말하지 않는다
  const challenge = ref<{ answered: boolean; name?: string } | null>(null)
  if (fromPlay) {
    GET('/api/guest/plays/{playId}/challenge', { path: { playId: fromPlay }, query: { k: challengeK, visitorId: getVisitorId() ?? undefined } })
      .then(({ data }) => {
        if (data?.gameKey && data.gameKey !== key) return
        challenge.value = { answered: !!data?.answered, name: data?.name ?? '' }
      })
      .catch(() => {})
  }
  // 가입한 친구의 도전장(?d=대결): 누가 보냈는지, 그 친구의 등급 (11/13 안드로이드 실제 기기 한 바퀴: '친구가'만 있고 누구인지 없었다)
  const duelBy = ref<{ name: string; open: boolean } | null>(null)
  if (fromDuel && !fromPlay) {
    GET('/api/guest/plays/duels/{gameId}', { path: { gameId: fromDuel }, query: { u: fromUser, k: challengeK } })
      .then(({ data }) => (duelBy.value = { name: data.name, open: !!data.open }))
      .catch(() => {})
  }
  // 서버가 이 링크를 초대로 받아 준다 (아직 안 푼 도전장, 열려 있는 대결 링크)
  const invited = computed(() => !!((challenge.value && !challenge.value.answered) || (fromDuel && !fromPlay && duelBy.value?.open)))
  // 초대한 사람 이름 (가입한 사람이 보냈을 때만 안다)
  const inviter = computed(() => duelBy.value?.name || challenge.value?.name || '')

  return { adQuestion, adSituation, challenge, invited, inviter }
}
