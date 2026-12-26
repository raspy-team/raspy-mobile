// 경기 결과(GameResultView)의 결과 읽기: 누가 이겼나, 세트 점수, 확인 기다림, 챔피언, 실력 점수 (12/26 GameResultView에서 옮김)
// 결과는 옛 api.js로 받아 타입이 없다
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ref, computed } from 'vue'
import api from '../api/api'
import { GET } from '../api/client'
import { getMyId } from '@/utils/me'
import { feel, firstSight } from '../utils/feel'
import { matchTime, who } from '../utils/format'
import { TEAM_NAMES } from '../utils/gameFormat'
import { NEXT_ROUND } from '@/utils/verdict'

export function useGameResult(gameId: string, afterLoad: () => Promise<void>) {
  const isLoading = ref(true)
  // 평가할 수 있는지는 결과 응답이 알려 준다. 예전엔 진행 중 경기 폴링 목록을 아직 못 받으면 평가하러 온 사람이 칸을 못 찾았다 (경로 5 리뷰)
  const serverCanReview = ref(false)
  const game = ref<any>({})
  const user1 = ref<any>({})
  const user2 = ref<any>({})
  const totalSetCount = ref(0)
  const setResults = ref<any[]>([])
  const drawCount = ref(0)
  const user1SetCount = ref(0)
  const user2SetCount = ref(0)
  const startDate = ref('')
  const winnerIdx = ref<any>(0)
  const currentUserId = ref<any>(0)
  const championIdx = ref<any>(0)
  const idxCorrect = ref(true)
  // 상대 확인 전 결과 (확인 전에는 전적·레이팅·챔피언에 반영되지 않는다)
  const confirmed = ref(true)
  const confirmedAt = ref<any>(null)
  const resultSubmittedById = ref<any>(null)
  const autoConfirmAt = ref<any>(null)
  const isAnswering = ref('')
  const rejectsLeft = ref(3)
  const proofUrl = ref<any>(null) // 결과 스크린샷 (9번)
  const disputed = ref(false)
  const showCounter = ref(false)
  const showAmend = ref(false)
  // 이 경기로 바뀐 내 실력 점수 { before, after } (확정 뒤 선수만)
  const myRating = ref<any>(null)
  const ratingDelta = computed(() => (myRating.value ? myRating.value.after - myRating.value.before : 0))

  const resultError = ref('')
  // 없는 경기(404)에 '끝나면 여기서 볼 수 있어요'는 맞지 않는다 (11/5 밤샘 C)
  const resultMissing = ref(false)
  const resultOffline = ref(false)

  // 화면 계산: user1이 나(참가자면), winnerIdx 1·2도 user1·user2 기준으로 맞춰져 있다
  // 팀·각자 경기: 서버의 편(sides) 순서, 등수만 낸 결과인지
  const format = ref('DUEL')
  const resSides = ref<any[]>([])
  const placesEntered = ref(false)
  // 참가자 투표 중이면 뽑은 사람 수와 내가 뽑은 사람
  const peerVoting = ref(false)
  const peerVotes = ref(0)
  const myPeerVote = ref<any>(null)

  const mySide = computed(() => resSides.value.findIndex((s: any) => s.members.some((m: any) => m.id === currentUserId.value)))
  const ranking = computed(() =>
    resSides.value.map((s: any) => ({ ...s.members[0], place: s.place, points: s.points })).sort((a, b) => a.place - b.place),
  )
  const submitterSide = computed(() => resSides.value.findIndex((s: any) => s.members.some((m: any) => m.id === resultSubmittedById.value)))

  // AI끼리 남긴 경기 (결과 생성기)
  const aiGame = computed(() => [user1.value, user2.value].some((u: any) => u?.isBot) || resSides.value.some((s: any) => s.members.some((m: any) => m.isBot)))
  const isParticipant = computed(() => !!currentUserId.value && (format.value === 'DUEL'
    ? user1.value.id === currentUserId.value || user2.value.id === currentUserId.value
    : mySide.value >= 0))
  const opponent = computed(() => (user1.value.id === currentUserId.value ? user2.value : user1.value))

  // newChampionIdx는 서버 기준 순서라 화면 순서로 바꾼다
  const championUser = computed(() => {
    if (!championIdx.value) return null
    return (championIdx.value === 1) === idxCorrect.value ? user1.value : user2.value
  })
  // 이 칸이 나(팀 경기면 내 팀)인가. 팀 칸의 id는 그 팀 첫 사람이다
  const isMine = (u: any) => (format.value === 'TEAMS'
    ? resSides.value.some((side: any) => side.members[0].id === u.id && side.members.some((m: any) => m.id === currentUserId.value))
    : u.id === currentUserId.value)
  const sides = computed(() => [
    { user: user1.value, sets: user1SetCount.value, won: winnerIdx.value === 1, isMe: isMine(user1.value), champion: championUser.value?.id === user1.value.id },
    { user: user2.value, sets: user2SetCount.value, won: winnerIdx.value === 2, isMe: isMine(user2.value), champion: championUser.value?.id === user2.value.id },
  ])
  const setLeft = (s: any) => (idxCorrect.value ? s.user1Score : s.user2Score)
  const setRight = (s: any) => (idxCorrect.value ? s.user2Score : s.user1Score)
  const bigScore = computed(() => setResults.value.length === 1
    ? { label: '점수', left: setLeft(setResults.value[0]), right: setRight(setResults.value[0]) }
    : { label: '세트', left: sides.value[0].sets, right: sides.value[1].sets })
  const playedOn = computed(() =>
    // 한국어로 읽히게: 11월 3일 (올해가 아니면 연도도). 고정폭 숫자를 제목에 붙이지 않는다
    startDate.value ? (() => { const d = new Date(startDate.value); const y = d.getFullYear() !== new Date().getFullYear() ? `${d.getFullYear()}년 ` : ''; return `${y}${d.getMonth() + 1}월 ${d.getDate()}일` })() : '',
  )
  const headline = computed(() => {
    if (disputed.value) return { text: '기록하지 않은 경기', tone: 'text-fg-muted' }
    if (peerVoting.value) return { text: '투표하는 중', tone: 'text-fg' }
    if (format.value === 'FREE_FOR_ALL') {
      const first = ranking.value.filter((r: any) => r.place === 1)
      if (first.length === ranking.value.length) return { text: '모두 같은 등수', tone: 'text-fg' }
      if (!isParticipant.value) return { text: `${first.map((r: any) => who(r)).join('·')}님 1등`, tone: 'text-fg', mark: true }
      const me = ranking.value.find((r: any) => r.id === currentUserId.value)
      return me?.place === 1 ? { text: '1등이에요', tone: 'text-fg', mark: true } : { text: `${me?.place}등`, tone: 'text-fg', line: '1등은 다음 판에서 가려요' }
    }
    if (winnerIdx.value === 0) return { text: '비겼어요', tone: 'text-fg', line: NEXT_ROUND.DRAW }
    const winner = winnerIdx.value === 1 ? user1.value : user2.value
    if (!isParticipant.value) return { text: `${format.value === 'TEAMS' ? winner.nickname : who(winner)}${format.value === 'TEAMS' ? '' : '님'} 승리`, tone: 'text-fg', mark: true }
    // 진 쪽도 회색으로 깎지 않는다. 같은 크기의 말로 다음 판을 권한다 (essence: 지면 낙오가 아니라 다음 판)
    // 팀 경기의 결과는 팀의 것으로 말한다 (quality-rules S5-2)
    const us = format.value === 'TEAMS' ? '우리 팀이 ' : ''
    return isMine(winner) ? { text: `${us}이겼어요`, tone: 'text-fg', mark: true } : { text: `${us}졌어요`, tone: 'text-fg', line: NEXT_ROUND.LOSE }
  })

  const pending = computed(() => {
    if (confirmed.value || disputed.value) return { canAnswer: false }
    // 참가자 투표는 위의 뽑기가 확인이다
    if (peerVoting.value) return { canAnswer: false, title: '투표로 정하는 중이에요', description: '함께 한 사람들이 모두 뽑으면 바로 기록돼요' }
    const submitter = resSides.value.flatMap((s: any) => s.members).find((u: any) => u.id === resultSubmittedById.value)
      || [user1.value, user2.value].find((u: any) => u.id === resultSubmittedById.value)
    const at = autoConfirmAt.value ? `${matchTime(autoConfirmAt.value)}에` : '24시간 뒤에'
    if (!isParticipant.value) return { canAnswer: false, title: '확인 중인 결과예요', description: '두 선수가 확인하면 기록돼요' }
    // 팀 경기는 상대 팀이, 각자 경기는 낸 사람 말고 누구든 확인한다
    const waitingFor = format.value === 'TEAMS' ? '상대 팀' : format.value === 'FREE_FOR_ALL' ? '다른 사람' : `${opponent.value.nickname}님`
    const sameTeam = format.value === 'TEAMS' && mySide.value === submitterSide.value
    if (resultSubmittedById.value === currentUserId.value || sameTeam) {
      return { canAnswer: false, canAmend: resultSubmittedById.value === currentUserId.value && !peerVoting.value, title: `${waitingFor}의 확인을 기다려요`, description: `답이 없으면 ${at} 확정돼요` }
    }
    return {
      canAnswer: true,
      title: `${submitter?.nickname || '상대'}님이 ${rejectsLeft.value < 3 ? '고쳐 보낸' : '낸'} 결과예요. 맞나요?`,
      description: `답이 없으면 ${at} 그대로 확정돼요` + (rejectsLeft.value <= 1 ? '. 한 번 더 돌려보내면 기록하지 않아요' : ''),
    }
  })

  // 지금 결과를 내 쪽에서 본 세트 점수 [내 점수, 상대 점수]. 돌려보내기 칸의 처음 값
  const mySetScores = computed(() => setResults.value.map((s: any) => (sides.value[0].isMe ? [setLeft(s), setRight(s)] : [setRight(s), setLeft(s)])))

  async function load() {
    try {
      currentUserId.value = await getMyId()

      const res = await api.get(`/api/games/${gameId}/result`)
      confirmed.value = res.data.confirmed !== false
      resultSubmittedById.value = res.data.resultSubmittedById
      autoConfirmAt.value = res.data.autoConfirmAt
      confirmedAt.value = res.data.confirmedAt || null
      proofUrl.value = res.data.resultProofUrl || null
      rejectsLeft.value = res.data.rejectsLeft ?? 3
      disputed.value = !!res.data.disputed
      myRating.value = res.data.myRating ?? null
      serverCanReview.value = !!res.data.canReview
      game.value = res.data.gameSummary
      startDate.value = res.data.startDate
      setResults.value = res.data.setResults
      totalSetCount.value = res.data.totalSetCount
      drawCount.value = res.data.drawCount
      winnerIdx.value = res.data.winnerIdx
      championIdx.value = res.data.newChampionIdx
      format.value = res.data.format || 'DUEL'
      resSides.value = res.data.sides || []
      placesEntered.value = !!res.data.placesEntered
      peerVoting.value = !!res.data.peerVoting
      peerVotes.value = res.data.peerVotes ?? 0
      myPeerVote.value = res.data.myPeerVoteTargetId ?? null
      // 팀 경기: 두 팀을 두 사람처럼 보인다 (이름은 팀 이름과 팀원, 누르면 첫 사람 프로필)
      if (format.value === 'TEAMS' && resSides.value.length === 2) {
        const asUser = (side: any) => ({ ...side.members[0], nickname: `${TEAM_NAMES[side.key] || '팀'} · ${side.members.map((m: any) => m.nickname).join('·')}` })
        res.data.user1 = asUser(resSides.value[0])
        res.data.user2 = asUser(resSides.value[1])
      }
      // 내가 user2(팀 경기는 내 팀이 둘째 편)일 때만 순서를 뒤집어 나를 왼쪽에 둔다 (구경하는 사람은 서버 순서 그대로)
      idxCorrect.value = format.value === 'TEAMS' ? mySide.value !== 1 : res.data.user2.id !== currentUserId.value

      if (idxCorrect.value) {
        user1.value = res.data.user1
        user2.value = res.data.user2
        user1SetCount.value = res.data.user1SetCount
        user2SetCount.value = res.data.user2SetCount
      } else {
        user1.value = res.data.user2
        user2.value = res.data.user1
        user1SetCount.value = res.data.user2SetCount
        user2SetCount.value = res.data.user1SetCount
        winnerIdx.value = res.data.winnerIdx === 2 ? 1 : res.data.winnerIdx === 1 ? 2 : 0
      }

      feelResult()
      // 친구 상태·이 기기에 담아 둔 사진 (화면이 정한다)
      await afterLoad()
    } catch (err: any) {
      resultError.value = err.response?.data?.message || '결과를 불러오지 못했어요'
      resultMissing.value = err.response?.status === 404
      resultOffline.value = !err.response || err.response.status >= 500
    } finally {
      isLoading.value = false
    }
  }

  // 결과가 확정된 걸 처음 보는 순간 한 번만: 이기면 짧은 화음, 지면 부드럽게 내려가는 소리 (같은 화면을 다시 열면 조용히)
  const celebrate = ref(false)
  function feelResult() {
    if (!isParticipant.value || !confirmed.value || disputed.value || peerVoting.value) return
    // 불꽃·형광 긋기·소리 모두 이때 한 번 (quality-rules G2-4: 지난 결과를 다시 열면 얼굴과 글자만 가만히)
    if (!firstSight(`result_${gameId}`)) return
    celebrate.value = true
    feel(headline.value.mark ? 'win' : headline.value.line ? 'lose' : 'success')
  }

  // 증인 수 (만나서 한 경기만. 앱 게임·볼 수 없는 경기는 조용히 0)
  const witnesses = ref(0)
  async function loadWitnesses() {
    witnesses.value = (await GET('/api/games/{gameId}/live', { path: { gameId: Number(gameId) } }).catch(() => ({ data: null }))).data?.witnesses ?? 0
  }

  return {
    game, user1, user2, setResults, winnerIdx, currentUserId, idxCorrect, confirmed, confirmedAt, resultSubmittedById, isAnswering, rejectsLeft,
    proofUrl, disputed, showCounter, showAmend, myRating, ratingDelta, serverCanReview, resultError, resultMissing, resultOffline, isLoading,
    format, resSides, placesEntered, peerVoting, peerVotes, myPeerVote, mySide, ranking, aiGame, isParticipant, opponent,
    championUser, sides, setLeft, setRight, bigScore, playedOn, headline, pending, mySetScores, load, celebrate, witnesses, loadWitnesses,
  }
}
