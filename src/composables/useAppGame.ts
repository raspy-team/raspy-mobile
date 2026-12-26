// 앱 게임 한 개 (/play/:key)의 상태와 흐름: 불러오기 → 판 받기 → 내기 → 결과 (12/26 AppGameView에서 옮김)
import { local, session, LS, SS } from '@/utils/storage'
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { GET, POST } from '@/api/client'
import api from '../api/api'
import type { components } from '@/api/schema'
import { liveRoute } from '@/utils/battle'
import { feel } from '@/utils/feel'
import { improvFeedback } from '@/utils/improv'
import { askPushPermission } from '@/utils/nativeBridge'
import { getMyId } from '@/utils/me'
import { errorMessage } from '@/utils/errorMessage'
import { DONE, GRADED } from '@/utils/appGameText'
import { useToast } from './useToast'

type Schemas = components['schemas']
export type Duel = Schemas['AppDuelResponse']
export type Play = Schemas['AppPlayResponse']
export type AppGame = Schemas['AppGameSummary']

export function useAppGame() {
  const route = useRoute()
  const router = useRouter()
  const key = computed(() => String(route.params.key))
  const game = ref<Schemas['AppGameSummary'] | null>(null)
  // 봇과만 한 판은 전적(사람과 한 판)에 안 들어가니, 해 봤는지는 마지막으로 한 때로도 본다 (11/3 통계 개편)
  // 이 게임을 몇 판 안 했으면 실력 점수가 크게 움직인다 (서버는 RD가 크면 잠정으로 본다)
  const played = computed(() => !!game.value && (!!game.value.myLastPlayedAt || (game.value.myWins || 0) + (game.value.myLosses || 0) + (game.value.myDraws || 0) > 0))
  const duels = ref<Duel[]>([])
  const play = ref<Play | null>(null)
  const counting = ref(false)
  let offset = 0 // 서버 시각 - 기기 시각
  const result = ref<Duel | null>(null)
  // 알림 권한은 쓸모가 보일 때 묻는다: 상대를 기다리는 결과가 떴을 때 (앱을 켤 때 묻지 않는다, 목적 판정 11/11 부분 1)
  // 결과를 기다리게 되는 순간 알림 권한을 묻는다. 보통 게임이 상대를 기다리는 상태는 WAITING이다 (경로 2 리뷰 W1)
  watch(() => result.value?.status, (st) => { if (st === 'AWAITING_RESULT' || st === 'WAITING' || st === 'VOTING') askPushPermission() })
  // 결과가 뜨면 맨 위(점수·승패)부터 보인다: 긴 판(재판 기록·대화)은 맨 아래 '판결받기'를 누른 자리 그대로 결과가 열려 점수가 화면 위로 밀려나 있었다 (11/16)
  watch(() => !!result.value && !play.value, (shown) => { if (shown) requestAnimationFrame(() => window.scrollTo(0, 0)) }, { flush: 'post' })
  // 신뢰 사다리 (안전·신뢰 D): 경기 신청자와 만나기 전에 한 판. ?to=사람&toName=이름으로 오면 새 판을 열고, 끝나면 그 사람에게 도전장을 메시지로 보낸다
  const ladderTo = Number(route.query.to) || null
  const ladderName = String(route.query.toName || '상대')

  // 소식 카드의 '도전해요'로 왔다 (같은 길, 문구만 다르다)
  const fromFeed = route.query.from === 'feed'
  let ladderSent = false
  watch(() => result.value?.gameId, async (gameId) => {
    if (!ladderTo || ladderSent || !gameId || result.value?.status !== 'WAITING') return
    ladderSent = true
    try {
      await POST('/api/app-games/duels/{gameId}/challenge', { path: { gameId }, query: { to: ladderTo, from: fromFeed ? 'feed' : undefined } })
      showToast(`${ladderName}님에게 메시지로 한 판 붙자고 했어요. 받으면 같은 문제로 붙어요`)
    } catch (e) {
      ladderSent = false
      showToast(errorMessage(e, '보내지 못했어요'))
    }
  })
  // 결과가 '끝남'으로 바뀌는 순간 한 번 (지난 경기를 다시 열어 볼 때는 조용히)
  watch(result, (now, before) => {
    if (now?.status !== 'COMPLETED' || !now.result) return
    if (before?.gameId === now.gameId ? before.status === 'COMPLETED' : !justSubmitted) return
    justSubmitted = false
    const r = now.result
    feel(r === 'WIN' ? 'win' : r === 'DRAW' ? 'success' : 'lose')
  })
  let justSubmitted = false
  const limitText = computed(() => { const t = game.value?.timeLimitSeconds ?? 0; return [Math.floor(t / 60) ? `${Math.floor(t / 60)}분` : '', t % 60 ? `${t % 60}초` : ''].filter(Boolean).join(' ') })
  // 이긴 판 뒤 내가 든 챔피언 자리 (동네·소속·전국). 결과가 '이김'이 된 때 한 번 묻는다
  const wonSeats = ref<string[]>([])
  watch(() => (result.value?.status === 'COMPLETED' && result.value.result === 'WIN' ? result.value.gameId : null), async (gameId) => {
    wonSeats.value = []
    if (!gameId || !game.value?.ruleId) return
    try {
      const seats = ((await GET('/api/champions/rules/{ruleId}/seats', { path: { ruleId: game.value.ruleId } })).data ?? []) as { seatName: string; mine?: boolean; champion?: unknown }[]
      wonSeats.value = seats.filter((s) => s.mine && s.champion).map((s) => s.seatName)
    } catch { /* 못 받아도 결과는 그대로 */ }
  }, { immediate: true })
  // 임기응변: 이 판 전까지의 내 최고 등급. 지난 판을 서른 개까지만 받으므로, 서른 개가 다 차면 '전부'가 아니라 말하지 않는다
  const improvBestBefore = computed(() => {
    if (key.value !== 'improv' || duels.value.length >= 30) return null
    const grades = duels.value.filter((d) => d.gameId !== result.value?.gameId).map((d) => Number(d.myFeedback?.match(/(\d)등급/)?.[1])).filter((g) => g > 0)
    return grades.length ? Math.min(...grades) : null
  })
  const votes = ref<Schemas['AppVoteCard'][]>([])
  const isVote = computed(() => game.value?.judge === 'VOTE')
  const unfinished = computed(() => duels.value.filter((d) => !DONE.includes(d.status)))
  // 실시간 게임의 취소 판(보내기 취소·아무도 두기 전 시간 초과)은 일어나지 않은 판이라 목록에 두지 않는다.
  // 예전엔 '취소'가 쌓이고, 내가 취소한 판까지 '시간 안에 내지 않아 취소됐어요'라 했다 (11/13 실제 기기 한 바퀴)
  const finished = computed(() => duels.value.filter((d) => d.status === 'COMPLETED' || (d.status === 'CANCELED' && game.value?.playMode !== 'REALTIME')))
  // 하루 한 번 게임: 오늘 마감인 내 판을 이미 냈나 (내 판의 마감 시각으로 날짜를 본다. 남의 어제 판에 붙었어도 내 판은 오늘이다)
  const dailyDone = computed(() => {
    if (game.value?.dailyLimit !== 1) return false
    const today = new Date().toDateString()
    return duels.value.some((d) => new Date(d.deadlineAt ?? d.createdAt).toDateString() === today && (d.myScore != null || DONE.includes(d.status)))
  })
  // 처음 탭은 순위. 투표 탭은 투표할 글이 있을 때만 '투표 N'으로 알린다 (한 판 하러 온 사람에게 남의 글 투표가 첫 탭이었다, 목적 판정 11/11 부분 2)
  // 순위 탭은 뺐다 (11/13 숫자 정리: 순위표 전부 없앰. 최고는 위의 챔피언 하나)
  const tab = ref<'mine' | 'vote'>('mine')
  const tabs = computed(() => [
    ...(finished.value.length ? [{ value: 'mine', label: '내 경기', count: finished.value.length }] : []),
    ...(isVote.value && votes.value.length ? [{ value: 'vote', label: '투표', count: votes.value.length }] : []),
  ])
  // 공유 판·실시간 대전은 도전장이 없다
  const noLadder = computed(() => !!ladderTo && !!(game.value?.shared || game.value?.battle))
  const { showToast } = useToast()
  const starting = ref(false)
  const submitting = ref(false)
  const startError = ref('')
  const submitError = ref('')

  // 없는 게임 주소이거나 불러오지 못했으면 뼈대만 계속 보이지 않게 (11/5 UX)
  const missing = ref(false)
  const loadFailed = ref(false)
  async function load() {
    const games = await GET('/api/app-games')
    game.value = games.data.find((g) => g.key === key.value) ?? null
    missing.value = !game.value
    if (!game.value) return
    // 게임 목록만 있으면 한 판은 할 수 있다. 내 대결·투표는 하나가 실패해도 그 칸만 비운다 (경로 2 리뷰 N11: 순위만 못 불러와도 '게임을 불러오지 못했어요'였다)
    // 서로 기다릴 까닭이 없어 한꺼번에 부른다 (열 때마다 넷을 줄지어 기다렸다, 11/11 쌓이는 피로 전수표)
    const g = game.value
    await Promise.all([
      GET('/api/app-games/{key}/duels', { path: { key: key.value } }).catch(() => null).then((mine) => {
        if (mine) duels.value = mine.data
        // 결과 화면을 보고 있는 대결이 끝났으면 바로 바꿔 보여준다
        if (result.value) result.value = duels.value.find((d) => d.gameId === result.value?.gameId) ?? result.value
      }),
      g?.judge === 'VOTE' && GET('/api/app-games/{key}/votes', { path: { key: key.value } }).catch(() => null).then((v) => { if (v) votes.value = v.data }),
    ])
  }

  /** 판을 받는다. 서버가 정한 시작 시각이 아직이면 3·2·1부터 (이어서 하는 판은 바로) */
  function begin(p: Play) {
    offset = new Date(p.serverNow).getTime() - Date.now()
    counting.value = new Date(p.startedAt).getTime() > Date.now() + offset
    play.value = p
  }

  async function start() {
    // 실시간 게임은 대기실 화면으로. 정한 사람에게 도전하면 그 사람만 들어오는 방(턴제만. 함께 쓰는 판·실시간 대전은 아직 없다)
    // 스쿼트는 카메라가 있어야 한다. 판을 열기 전에 알린다 (판이 열리고 0점으로 끝났다, 목적 판정 11/11 부분 2)
    if (key.value === 'squat' && !navigator.mediaDevices?.getUserMedia) {
      startError.value = '이 브라우저에서는 카메라를 쓸 수 없어 스쿼트를 할 수 없어요. 앱이나 다른 브라우저로 열어 주세요'
      return
    }
    // 카메라가 있어도 허락하지 않았으면(가장 흔하다) 판을 열기 전에 묻고, 거절이면 알린다 (경로 2 리뷰 W2)
    if (key.value === 'squat') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true })
        stream.getTracks().forEach((t) => t.stop())
      } catch {
        startError.value = '카메라를 허락해야 스쿼트를 할 수 있어요. 휴대폰 설정에서 이 앱(브라우저)의 카메라를 켜 주세요'
        return
      }
    }
    if (ladderTo && !noLadder.value && game.value?.playMode === 'REALTIME') return router.push({ path: `/play/${key.value}/live`, query: { to: ladderTo, toName: ladderName, from: fromFeed ? 'feed' : 'ladder' } })
    if (game.value?.shared) return router.push(`/play/${key.value}/board`)
    if (game.value?.playMode === 'REALTIME') return router.push(game.value.battle ? `/play/${key.value}/battle` : liveRoute(key.value))
    starting.value = true
    startError.value = ''
    try {
      begin((await POST('/api/app-games/{key}/plays', { path: { key: key.value }, query: ladderTo ? { solo: true } : undefined })).data)
      result.value = null
      pendingSubmit.value = null
      submitError.value = ''
    } catch (e) {
      startError.value = errorMessage(e, '시작하지 못했어요. 잠시 뒤 다시 해 주세요')
    } finally {
      starting.value = false
    }
  }

  // 홈 맨 위 '내 판'에 쓴다. 판을 낸 때만 남긴다: 예전엔 게임 화면을 열기만 해도 바뀌어 하지도 않은 게임이 '이어서 하기'에 떴다 (목적 판정 11/11 4번)
  function rememberLastGame() {
    if (!game.value) return
    const r = result.value as { myScore?: number; myFeedback?: string } | null
    try {
      // uid: 같은 폰에서 계정을 바꾸면 홈이 앞 사람의 판을 보이지 않게 (경로 4 리뷰 G4)
      local.set(LS.LAST_APP_GAME, JSON.stringify({ uid: myId.value, key: game.value.key, title: game.value.title, at: Date.now(), line: r?.myFeedback?.split('\n')[0]?.match(/^\d등급/) ? r.myFeedback.split('\n')[0].split(' · ')[0] : r?.myScore != null ? `${r.myScore}${game.value.scoreUnit ?? '점'}` : '' }))
    } catch {
      // 못 남기면 홈에 안 보일 뿐이다
    }
  }

  async function submit(answer: string) {
    if (!play.value) return
    const playId = play.value.playId
    submitting.value = true
    try {
      justSubmitted = true
      result.value = (await POST('/api/app-games/plays/{playId}/submit', { path: { playId }, body: { answer } })).data
      rememberLastGame()
      // 답이 받아들여진 순간 (quality-rules G1-3). 승패가 바로 난 판은 아래 watch가 win·lose로 답한다
      if (!(result.value?.status === 'COMPLETED' && result.value?.result)) { const g = key.value === 'improv' ? improvFeedback(result.value?.myFeedback)?.grade : null; feel(g && g <= 3 ? 'win' : 'success') }
      // 낸 판의 임기응변 저장은 성공한 뒤에 지운다 (실패하면 다시 열어 이어 낼 수 있게 남겨 둔다, 가로 훑기 4)
      try { session.remove(SS.improvPlay(play.value.playId)) } catch { /* 없음 */ }
      play.value = null
      startError.value = ''
      load().catch(() => {})
    } catch (e) {
      // 판이 닫히면 첫 화면으로 돌아가니 오류는 시작 버튼 밑 칸에 남긴다 (판 아래 칸은 판과 함께 사라져 아무 말 없이 돌아갔다)
      pendingSubmit.value = { playId, answer }
      // 끊김이면 그렇다고 말하고, 연결이 돌아오면 저절로 다시 낸다 (11/11 몸과 시간: 지하철)
      feel('error')
      submitError.value = startError.value = !navigator.onLine ? '인터넷이 끊겨 내지 못했어요. 쓴 답은 남아 있고, 연결되면 바로 다시 내요' : errorMessage(e, '내지 못했어요. 쓴 답은 남아 있어요')
      play.value = null
      load().catch(() => {})
    } finally {
      submitting.value = false
    }
  }

  // 내지 못한 답: 같은 판에 그대로 다시 낸다. 연결이 돌아오면 저절로
  const pendingSubmit = ref<{ playId: number; answer: string } | null>(null)
  const resubmitWhenOnline = () => { if (pendingSubmit.value && !submitting.value) resubmit() }
  window.addEventListener('online', resubmitWhenOnline)
  onBeforeUnmount(() => window.removeEventListener('online', resubmitWhenOnline))
  async function resubmit() {
    const p = pendingSubmit.value
    if (!p) return
    submitting.value = true
    try {
      justSubmitted = true
      result.value = (await POST('/api/app-games/plays/{playId}/submit', { path: { playId: p.playId }, body: { answer: p.answer } })).data
      rememberLastGame()
      pendingSubmit.value = null
      submitError.value = startError.value = ''
      load().catch(() => {})
    } catch (e) {
      submitError.value = startError.value = errorMessage(e, '내지 못했어요. 쓴 답은 남아 있어요')
    } finally {
      submitting.value = false
    }
  }

  /** 기록 인증(스쿼트): 영상을 올리면 서버가 AI에게 세게 하고, 영상은 남기지 않는다 */
  async function submitVideo(video: Blob) {
    if (!play.value) return
    submitting.value = true
    try {
      const fd = new FormData()
      fd.append('video', video, video.type.includes('mp4') ? 'proof.mp4' : 'proof.webm')
      justSubmitted = true
      result.value = (await api.post(`/api/app-games/plays/${play.value.playId}/proof`, fd, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 })).data
      play.value = null
      startError.value = ''
      load().catch(() => {})
    } catch (e) {
      submitError.value = startError.value = errorMessage(e, '영상을 올리지 못했어요. 시간이 남았으면 다시 열어 이어서 낼 수 있어요')
      play.value = null
      load().catch(() => {})
    } finally {
      submitting.value = false
    }
  }

  /** 이어서 하는 판은 서버의 마감까지 남은 만큼만 */
  function secondsLeft(p: Play) {
    const left = Math.floor((new Date(p.deadlineAt).getTime() - (Date.now() + offset)) / 1000)
    return Math.max(1, Math.min(p.timeLimitSeconds, left))
  }

  const myId = ref<number | null>(null)
  getMyId().then((id) => (myId.value = id))

  const improvResult = computed(() => (GRADED.includes(key.value) ? improvFeedback(result.value?.myFeedback) : null))
  const opponentImprov = computed(() => (GRADED.includes(key.value) ? improvFeedback(result.value?.opponentFeedback) : null))
  const improvGrade = computed(() => (GRADED.includes(key.value) && !improvResult.value?.empty && result.value?.myFeedback?.includes('등급') ? result.value.myFeedback.split('\n')[0] : ''))
  const isHero = computed(() => key.value === 'power-level')
  // AI가 채점하는 게임마다 심판 이름
  // 임기응변은 판 내내 인물이 반응했으니 끝에 '심판'이라는 새 인물을 들이지 않는다 (3-5 용어 8)
  const judgeName = computed(() => (key.value === 'recipe' ? 'AI 셰프' : key.value === 'trial' ? 'AI 판사' : key.value === 'improv' ? 'AI' : 'AI 심판'))

  return {
    route, router, key, game, played, duels, play, counting, getOffset: () => offset, result, ladderTo, ladderName, fromFeed,
    limitText, wonSeats, improvBestBefore, votes, isVote, unfinished, finished, dailyDone, tab, tabs, noLadder,
    starting, submitting, startError, submitError, missing, loadFailed, load, begin, start, submit, resubmit, submitVideo,
    pendingSubmit, secondsLeft, myId, improvResult, opponentImprov, improvGrade, isHero, judgeName,
  }
}
