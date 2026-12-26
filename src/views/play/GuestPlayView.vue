<template>
  <div class="min-h-dvh bg-canvas">
    <!-- 앱 안에서 왔으면 뒤로 (광고·카톡 링크로 바로 열었으면 갈 곳이 없어 두지 않는다, 경로 3 훑기 '나가는 길 없음') -->
    <!-- 앱에서 링크로 바로 열렸으면 시작 화면으로 가는 뒤로를 둔다 (11/15 고병연). 웹에서 광고·카톡 링크로 열었을 때는 갈 곳이 없어 두지 않는다 -->
    <UiTopBar :title="meta?.title || '한 판'" :back="hasHistory || (isCapacitorApp ? '/init' : false)" />

    <main class="max-w-xl mx-auto px-4 pt-4 pb-16">
      <!-- '시작하면'이 가입을 뜻하는 줄 몰랐다. 대안은 지금 미는 손님 게임 (경로 3 훑기, 목적 판정 3) -->
      <UiEmptyState v-if="!meta" mascot="kok" title="가입하고 할 수 있는 게임이에요" description="가입하면 모든 게임을 할 수 있어요. 가입 없이 바로 해 볼 수 있는 게임도 있어요">
        <div class="flex flex-col items-center gap-2">
          <UiButton to="/init">가입하기</UiButton>
          <UiButton to="/cup" variant="ghost">가입 없이 몇 초에 멈추기</UiButton>
        </div>
      </UiEmptyState>

      <!-- 시작 전 3·2·1 -->
      <AppCountdown v-else-if="play && counting" :until="new Date(play.startedAt).getTime()" :offset="offset" @done="counting = false" />

      <!-- 플레이 중 -->
      <template v-else-if="play">
        <NunchiPlay
          v-if="key === 'nunchi'"
          :problem="play.problem"
          :time-limit-seconds="secondsLeft(play)"
          :submitting="submitting"
          @submit="submit"
        />
        <!-- 판이 바뀌면 새로 그린다(:key): 채점이 막힌 뒤 '처음부터 새 판'을 누르면 옛 판의 상태(셋째 상황·끝남)가 남아 버튼 없는 화면이 됐다 (11/16 검토) -->
        <ImprovPlay
          v-else-if="key === 'improv'"
          :key="play.playId"
          :play-id="play.playId"
          :visitor-id="visitorIdNow"
          :problem="play.problem"
          :time-limit-seconds="secondsLeft(play)"
          :submitting="submitting"
          @submit="submit"
        />
        <QuizSetPlay
          v-else-if="key === 'daily-chosung'"
          :problem="play.problem"
          :time-limit-seconds="secondsLeft(play)"
          :submitting="submitting"
          @submit="submit"
        />
        <TimeSensePlay
          v-else-if="key === 'time-sense'"
          :problem="play.problem"
          :time-limit-seconds="secondsLeft(play)"
          :submitting="submitting"
          @submit="submit"
        />
        <p v-if="submitError" class="t-caption text-danger mt-3">{{ submitError }}</p>
        <!-- 내기가 막혀도 판을 닫지 않고 같은 답으로 다시 낸다 (걷기 C7, 경로 3 훑기: 판이 닫히고 시작 화면으로 가 하던 판이 사라진 것 같았다).
             초성·감 잡기는 판 안에 '다시 내기'가 있다 -->
        <template v-if="submitError && lastAnswer != null && (key === 'improv' || key === 'nunchi')">
          <UiButton block class="mt-2" :loading="submitting" @click="submit(lastAnswer)">{{ key === 'improv' ? '다시 채점하기' : '다시 내기' }}</UiButton>
          <UiButton block variant="ghost" class="mt-1" :disabled="submitting" @click="again">처음부터 새 판</UiButton>
        </template>
      </template>

      <!-- 끝난 판: 점수를 보여 주고, 저장하고 사람과 붙으려면 가입 -->
      <template v-else-if="result">
        <GuestResultCard
          :game-key="key"
          :result="result"
          :review="review"
          :improv="improv"
          :start-limit="startLimit"
          :start-error="startError"
          :starting="starting"
          :sharing="sharing"
          :story-failed="storyFailed"
          :story-ready="storyReady"
          @join="join"
          @again="again"
          @challenge="challengeFriend"
          @story="onStory"
        />

        <!-- 결과 바로 밑으로 올렸다: 상황 카드 셋 아래 맨 끝이라 결과를 본 사람이 거기까지 내리지 않았다 (11/13 실제 기기 한 바퀴) -->
        <!-- 임기응변: 학교 대항이 가입의 이유다. 이 칸이 뜨면 아래 '등급 남기기' 칸은 같은 가입 버튼이라 뺀다 (11/14) -->
        <ImprovSchools v-if="improv && !improv.empty" guest :grade="improv.grade" :no-cta="result.versus" class="mt-4" @join="join('school_join')" @ready="(ok) => (schoolsShown = ok)" />
        <UiCard v-if="!improv?.empty && !result.versus && !(improv && schoolsShown)" class="mt-4">
          <!-- 가입하며 옮긴 판은 기록(최고 기록·기록 순위)에만 남고 승패는 없다(0승 0패). 지키지 못하는 말을 하지 않는다 (first10 검토) -->
          <!-- 임기응변은 제목 없이: 제목과 버튼이 같은 '등급 남기기'였다 (11/13 실제 기기 한 바퀴) -->
          <p v-if="!improv" class="t-title">점수 저장하고 사람과 붙기</p>
          <!-- '시작'은 판 시작과 가입 두 뜻이었다: 가입은 '가입' (경로 3·10 훑기) -->
          <p :class="improv ? 't-body' : 't-caption mt-1'">{{ improv ? `가입하면 ${improvKeepLine(improv.grade)}. 친구에게 한 판 붙자고 할 수 있어요` : '가입하면 이 점수가 내 기록에 남아요. 다음 판부터는 사람과 승패를 내요' }}</p>
          <UiButton block size="lg" class="mt-4" @click="join('result_join')">{{ improv ? '등급 남기기' : '점수 남기기' }}</UiButton>
        </UiCard>

        <!-- 임기응변 등급: 보내기가 등급 바로 밑 (걷기 C5: 카드 셋 아래라 "버튼이 어디 있어"), 그 아래 상황마다 내 대답과 인물 반응 -->
        <template v-if="improv">
          <GuestImprovAnswers :shown="improvShown" :said="improvSaid" :reactions="improv.reactions" :friend-said="friendSaid" />
          <ImprovSentChallenges :visitor-id="visitorIdNow" class="mt-4" @join="join('versus_join')" />
        </template>

        <!-- 다음 행동: 친구에게 도전 · 공유 -->
        <!-- 보내기는 하나: '결과 공유'로 받은 친구는 내 점수와 붙지 못했다 (경로 3 훑기, 목적 판정 3) -->
        <UiButton v-if="key === 'nunchi'" block variant="secondary" icon="share" class="mt-4" :loading="sharing === 'challenge'" @click="challengeFriend">친구에게 한 판 붙자</UiButton>

        <UiButton v-if="key !== 'daily-chosung' && !improv && !startLimit" block variant="ghost" class="mt-2" :loading="starting" @click="again">한 판 더</UiButton>
        <!-- 하루 판 수를 넘기면 이유와 함께 가입 버튼 (가장 하고 싶은 사람이 '시작'만 되풀이하며 막혔다, 경로 3 리뷰 R5) -->
        <!-- 임기응변은 위 등급 카드 안('한 판 더' 자리)에 같은 안내가 있다 -->
        <p v-if="startError && !(improv && startLimit && !improv.empty)" class="t-caption text-danger mt-2 text-center">{{ startError }}</p>
        <UiButton v-if="startLimit && !(improv && !improv.empty)" block size="lg" class="mt-2" @click="join('limit_join')">가입하고 계속하기</UiButton>

        <GuestNunchiReview v-if="key === 'nunchi' && review" :review="review" class="mt-6" />

        <!-- 눈치 한 판: 내 취향이 다음 사람의 정답이 된다 (건너뛸 수 있다) -->
        <GuestNunchiTaste v-if="key === 'nunchi' && review" :review="review" class="mt-4" />
      </template>

      <!-- 시작 전 -->
      <template v-else>
        <GuestIntroCard :game-key="key" :meta="meta" :ad-situation="adSituation" :ad-question="adQuestion" :invited="invited" :inviter="inviter" :challenge="challenge" />
        <UiButton block size="lg" class="mt-4" :loading="starting" @click="start('start')">{{ key === 'improv' ? '시작하기' : '한 판 하기' }}</UiButton>
        <!-- 지금 사람이 있나: 실제 수가 넉넉할 때만 (11/14 '빈 식당') -->
        <ImprovPulse v-if="key === 'improv'" />
        <!-- 임기응변: 내가 보낸 도전장의 결과 (손님은 알림이 없어 다시 오면 여기서 본다, 걷기 C2) -->
        <ImprovSentChallenges v-if="key === 'improv'" :visitor-id="visitorIdNow" class="mt-6" @join="join('versus_join')" />
        <p v-if="startError" class="t-caption text-danger mt-3 text-center">{{ startError }}</p>
        <UiButton v-if="startLimit" block size="lg" class="mt-2" @click="join('limit_join')">가입하고 계속하기</UiButton>
        <UiButton v-else-if="!signedIn" block variant="ghost" class="mt-2" @click="join('intro_join')">이미 계정이 있어요</UiButton>
      </template>
    </main>
  </div>
    <StoryLinkGuide v-model="guideOpen" @go="guideGo" />
  <SaveImageSheet :src="saveView" @close="saveView = null" />
</template>

<script setup lang="ts">
// 가입 없이 한 판 (/try/:key, 3단계 수요 조사 '로그인을 미룰까' C, 11/5)
// 조사 링크로 온 사람이 로그인 전에 도착 게임을 한 판 한다. 개인정보 없이 무작위 기기 번호(visitor_id)만 쓰고,
// 끝나면 "점수 저장하고 상대와 붙기"로 시작 화면에 보낸다. 로그인하면 claimGuestPlays가 이 판을 기록으로 옮긴다
// 눈치 한 판(?q=첫 질문, ?c=친구의 판)은 결과에 문제마다 정답, 내 취향 받기, 친구 도전·공유가 붙는다. 버튼 하나하나 원본 기록(trackLog)에 남긴다
// 이 기기에 남겨 두는 것은 useGuestSaved, 들어온 길(광고·도전장)은 useGuestInvite, 보내기·스토리 그림은 useGuestShare (12/26 나눔)
import { local, session, LS, SS } from '@/utils/storage'
import SaveImageSheet from '../../components/share/SaveImageSheet.vue'
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { GET, POST } from '@/api/client'
import type { components } from '@/api/schema'
import AppCountdown from '../../components/appgame/AppCountdown.vue'
import QuizSetPlay from '../../components/appgame/QuizSetPlay.vue'
import TimeSensePlay from '../../components/appgame/TimeSensePlay.vue'
import NunchiPlay from '../../components/appgame/NunchiPlay.vue'
import { isCapacitorApp } from '../../utils/nativeBridge'
import ImprovPlay from '../../components/appgame/ImprovPlay.vue'
import ImprovSentChallenges from '../../components/appgame/ImprovSentChallenges.vue'
import ImprovSchools from '../../components/appgame/ImprovSchools.vue'
import ImprovPulse from '../../components/appgame/ImprovPulse.vue'
import StoryLinkGuide from '../../components/share/StoryLinkGuide.vue'
import GuestResultCard, { type GuestJoin } from '../../components/guest/GuestResultCard.vue'
import GuestNunchiReview from '../../components/guest/GuestNunchiReview.vue'
import GuestNunchiTaste from '../../components/guest/GuestNunchiTaste.vue'
import GuestIntroCard from '../../components/guest/GuestIntroCard.vue'
import GuestImprovAnswers from '../../components/guest/GuestImprovAnswers.vue'
import { improvFeedback, improvKeepLine, improvSituations, improvAnswers } from '@/utils/improv'
import { UiButton, UiCard, UiEmptyState, UiTopBar } from '../../components/ui'
import { GUEST_GAMES } from '@/utils/guestGames'
import { claimGuestPlays, getVisitorId, markGuestPlayed } from '@/utils/visit'
import { tokenAlive } from '@/utils/tokenAlive'
import { track, queryForTrack } from '@/utils/trackLog'
import { rememberReturnTo } from '@/utils/authRedirect'
import { errorMessage } from '@/utils/errorMessage'
import { useGuestSaved } from '../../composables/useGuestSaved'
import { useGuestInvite } from '../../composables/useGuestInvite'
import { useGuestShare } from '../../composables/useGuestShare'
import { feel } from '@/utils/feel'

type Schemas = components['schemas']
type Play = Schemas['GuestPlayResponse']
type Result = Schemas['GuestResultResponse']
type Review = Schemas['Review']

const route = useRoute()
const router = useRouter()
const key = computed(() => String(route.params.key))
const meta = computed(() => (GUEST_GAMES as Record<string, { title: string; line: string }>)[key.value] ?? null)
// 광고가 보여 준 질문(?q=)으로 시작, 친구의 도전장(?c=그 친구의 판)이면 같은 문제
const firstQuestion = typeof route.query.q === 'string' ? route.query.q : undefined
const fromPlay = Number(route.query.c) || undefined
// 가입한 사람이 보낸 도전장(?d=대결 번호): 가입 없이 같은 문제로 붙는다 (경로 2 리뷰 N1)
const fromDuel = Number(route.query.d) || undefined
// 대결 링크를 보낸 사람 (스토리·공유 링크 ?d=&u=&k=). 없으면 대결을 연 사람
const fromUser = Number(route.query.u) || undefined
// 도전장 열쇠 (?k=): 손님 판 번호는 차례로 늘어, 열쇠가 맞아야 친구 등급·친구 답을 보여 준다 (열쇠 없는 옛 링크도 같은 상황으로는 붙는다)
const challengeK = typeof route.query.k === 'string' ? route.query.k : undefined

// 이미 로그인했으면 원래 게임 화면으로. 단 친구의 초대 링크(?c= · ?d=)면 여기서 그대로 푼다 (11/14: 가입한 사람이 친구 링크를 누르면
// 게임 화면으로 넘어가며 초대가 사라져, 아무 문제나 나오는 새 판이 됐고 보낸 친구는 결과를 못 받았다).
// 다 풀면 그 판을 곧바로 내 기록으로 옮겨(claim) 친구와의 1:1이 된다. 끝난 토큰은 없는 것으로 친다
const signedIn = tokenAlive()
if (!signedIn) { try { local.remove(LS.TOKEN) } catch { /* 그대로 손님으로 */ } }
const memberOnInvite = signedIn && !!(fromPlay || fromDuel)
if (signedIn && !memberOnInvite) router.replace({ path: `/play/${key.value}`, query: route.query })

const play = ref<Play | null>(null)
const playId = ref<number | null>(null)
const result = ref<Result | null>(null)
const review = ref<Review | null>(null)
const counting = ref(false)
let offset = 0 // 서버 시각 - 기기 시각
const starting = ref(false)
const submitting = ref(false)
const startError = ref('')
// 하루 판 수·브라우저 때문에 가입해야 이어 할 수 있다: 오류 옆에 가입 버튼을 둔다 (경로 3 리뷰 R5)
const startLimit = computed(() => startError.value.includes('가입하면') || startError.value.includes('가입하고'))
const submitError = ref('')
// 앱 안에서 이 화면으로 왔나 (vue-router가 history.state.back에 적는다)
const hasHistory = !!window.history.state?.back
const rounds = ref(0)

const { adQuestion, adSituation, challenge, invited, inviter } = useGuestInvite({ key: key.value, firstQuestion, fromPlay, fromDuel, fromUser, challengeK })
const saved = useGuestSaved(key.value, { fromPlay, fromDuel, firstQuestion, signedIn, memberOnInvite })
const visitorIdNow = getVisitorId() ?? ''

onMounted(() => {
  // 도전장으로 온 친구도 같은 도전장 링크로 돌아오면 자기 결과를 본다 (걷기 2: 카톡 갔다 오면 결과가 없고 같은 상황을 또 풀 수 있었다)
  // 결과가 남아 있으면 결과, 하던 판이 이 탭에 있으면 그 판으로 바로
  // 채점을 기다리다 새로 고친 사람: 낸 답으로 그 판의 결과를 다시 받는다 (서버는 이미 낸 판이면 그 결과를 준다).
  // 예전엔 서버에 '내지 않은 판'이 없어 새 판이 시작되고, 방금 낸 판의 결과는 볼 길이 없었다 (11/17)
  const pending = saved.pendingSubmit()
  if (pending) { play.value = pending.play; playId.value = pending.play.playId; rounds.value = Math.max(1, rounds.value); submit(pending.answer) }
  else if (saved.openSaved()) start('resume')
  else restoreLast()
  // 들어온 곳: 꼬리표(utm)·첫 질문·도전장. 방문(visit)과 같은 기기 번호로 잇는다
  track('try_open', { gameKey: key.value, value: queryForTrack() })
})

let waitTries = 0 // '채점하고 있어요'에 다시 낸 횟수 (판마다 다시 센다)
let waitTimer: ReturnType<typeof setTimeout> | null = null
const stopWaiting = () => { if (waitTimer) clearTimeout(waitTimer); waitTimer = null; waitTries = 0 }
onBeforeUnmount(stopWaiting)

async function start(from: 'start' | 'again' | 'resume') {
  const visitorId = getVisitorId()
  if (!visitorId) {
    startError.value = '이 브라우저에서는 가입 없이 할 수 없어요. 가입하고 해 주세요'
    return
  }
  starting.value = true
  startError.value = ''
  try {
    // 한 판 더는 광고 질문·도전장 없이 새 문제로
    const first = from !== 'again'
    const body = { visitorId, key: key.value, first: first ? firstQuestion : undefined, from: first ? fromPlay : undefined, k: first ? challengeK : undefined, duel: first ? fromDuel : undefined, u: first ? fromUser : undefined }
    const p = (await POST('/api/guest/plays', { body })).data
    offset = new Date(p.serverNow).getTime() - Date.now()
    counting.value = new Date(p.startedAt).getTime() > Date.now() + offset
    play.value = p
    saved.rememberOpen(p)
    playId.value = p.playId
    rounds.value++
    result.value = null
    review.value = null
    submitError.value = ''
    track('guest_play_start', { gameKey: key.value, step: rounds.value, value: `play=${p.playId}${body.first ? `;q=${body.first}` : ''}${body.from ? `;c=${body.from}` : ''}` })
  } catch (e) {
    startError.value = errorMessage(e, '시작하지 못했어요. 잠시 뒤 다시 해 주세요')
    track('guest_play_start_failed', { gameKey: key.value, value: startError.value })
  } finally {
    starting.value = false
  }
}

function again() {
  stopWaiting()
  saved.clearPending()
  track('result_again', { gameKey: key.value, step: rounds.value })
  start('again')
}

async function submit(answer: string) {
  const visitorId = getVisitorId()
  if (!play.value || !visitorId) return
  lastProblem.value = play.value.problem
  lastAnswer.value = answer
  submitting.value = true
  submitError.value = ''
  saved.savePending(play.value, answer) // 못 남기면 새로 고침 때 새 판
  try {
    // 임기응변은 반응을 못 받은 답을 여기서 다시 채점해 15초를 넘을 수 있다: 60초까지 기다리고, 막히면 이 화면이 '다시 채점하기'로 알린다
    const slow = key.value === 'improv' ? { timeout: 60_000, quiet: true } : {}
    result.value = (await POST('/api/guest/plays/{playId}/submit', { path: { playId: play.value.playId }, body: { visitorId, answer, k: challengeK }, ...slow })).data
    markGuestPlayed()
    stopWaiting()
    saved.clearPending()
    try { session.remove(SS.improvPlay(play.value.playId)) } catch { /* 없음 */ } // 성공한 뒤에만 지운다 (가로 훑기 4)
    saved.rememberOpen(null)
    // 임기응변 1~3등급은 이긴 순간과 같은 답 (quality-rules G2-1)
    { const g = key.value === 'improv' ? improvFeedback(result.value.feedback)?.grade : null; feel(g && g <= 3 ? 'win' : result.value.score > 0 ? 'success' : 'lose') }
    track('guest_play_result', { gameKey: key.value, step: rounds.value, value: `score=${result.value.score};rank=${result.value.rank ?? ''}/${result.value.rankOf ?? ''}` })
    play.value = null
    if (key.value === 'nunchi') loadReview()
    if (key.value === 'improv') prepareStory()
    saveLast()
    // 가입한 사람이 푼 초대 판: 바로 내 기록으로 옮기고 게임 화면에서 친구와의 승패를 본다
    if (memberOnInvite) {
      await claimGuestPlays().catch(() => 0)
      return void router.replace(`/play/${key.value}`)
    }
  } catch (e) {
    // 인터넷이 끊긴 것이면 그렇다고 말한다: '채점이 막혔어요'는 서버 탓처럼 들렸다. 연결이 돌아오면 저절로 다시 낸다 (11/11 몸과 시간: 지하철)
    submitError.value = !navigator.onLine
      ? '인터넷이 끊겨 내지 못했어요. 쓴 답은 그대로 있고, 연결되면 바로 다시 내요'
      : key.value === 'improv' ? '채점이 잠깐 막혔어요. 쓴 답은 그대로 있고, 잠시 뒤 저절로 다시 채점해요' : errorMessage(e, '답을 내지 못했어요. 쓴 답은 그대로 있어요')
    track('guest_play_submit_failed', { gameKey: key.value, value: submitError.value })
    // 내 판이 아니거나 없는 판(403·404)만 지운다. 채점 막힘·'채점하고 있어요'는 서버가 400으로 답하므로 남겨 두어 새로 고쳐도 이어 낸다 (11/17 검토)
    const res = (e as { response?: { status?: number; data?: { message?: string } } }).response
    if (res?.status === 403 || res?.status === 404) saved.clearPending()
    // 저절로 다시 낸다 (여섯 번까지). 사람이 '다시 채점하기'를 누르지 않아도 되게:
    // ① 앞서 낸 요청을 서버가 아직 채점하는 중(새로 고친 직후)이면 2.5초 뒤
    // ② 임기응변 채점이 막혔으면(AI가 잠깐 끊김: 11/17 05:23에 1분쯤 모든 채점이 실패했다가 돌아왔다) 8초·15초·30초… 뒤
    const stillScoring = res?.status === 400 && /채점하고 있어요/.test(res.data?.message ?? '')
    // 채점이 막혔다는 서버의 답(400 '채점이 잠깐 막혔어요')·서버 오류·응답 없음일 때만. 잘못된 답(다른 400)은 다시 내도 같다
    const blocked = key.value === 'improv' && navigator.onLine && (!res || (res.status ?? 0) >= 500 || (res.status === 400 && /채점이 잠깐 막혔어요/.test(res.data?.message ?? '')))
    if ((stillScoring || blocked) && waitTries < 6) {
      const delay = stillScoring ? 2500 : [8000, 15000, 30000, 45000, 60000, 60000][waitTries]
      waitTries++
      const sameAnswer = answer
      const pid = play.value?.playId
      // 그 판이 아직 화면에 있을 때만 (그 사이 '처음부터 새 판'을 눌렀거나 화면을 떠났으면 내지 않는다, 11/17 검토)
      if (waitTimer) clearTimeout(waitTimer)
      waitTimer = setTimeout(() => { waitTimer = null; if (play.value?.playId === pid && !submitting.value && !result.value) submit(sameAnswer) }, delay)
    }
    // 판을 닫지 않는다: 쓴 답을 그대로 두고 같은 답으로 다시 낸다 (예전엔 임기응변 밖의 게임은 판이 닫히고 시작 화면으로 가 하던 판이 사라진 것 같았다, 경로 3 훑기)
  } finally {
    submitting.value = false
  }
}

// 연결이 돌아오면 못 낸 답을 저절로 다시 낸다 (사람이 '다시 채점하기'를 눌러야 했다)
function resubmitWhenOnline() {
  if (submitError.value && lastAnswer.value && !submitting.value && play.value) submit(lastAnswer.value)
}
window.addEventListener('online', resubmitWhenOnline)
onBeforeUnmount(() => window.removeEventListener('online', resubmitWhenOnline))

async function loadReview() {
  const visitorId = getVisitorId()
  if (!visitorId || !playId.value) return
  try {
    review.value = (await GET('/api/nunchi/guest-plays/{playId}/review', { path: { playId: playId.value }, query: { visitorId } })).data
  } catch {
    // 돌아보기가 없어도 점수는 보인다
  }
}

/** 이어서 하는 판은 서버의 마감까지 남은 만큼만 */
function secondsLeft(p: Play) {
  const left = Math.floor((new Date(p.deadlineAt).getTime() - (Date.now() + offset)) / 1000)
  return Math.max(1, Math.min(p.timeLimitSeconds, left))
}

/** 기록에 붙이는 등급 (';grade=7'). 등급마다 보내고 가입하는 비율이 다른지 본다 (11/11 감정과 체면) */
function gradeTag() {
  return improv.value?.grade ? `;grade=${improv.value.grade}` : ''
}

/** 시작 화면으로. 가입하면 이 게임 화면으로 돌아오고, 시작 화면은 버튼 누름을 '가입 전 한 판 끝'에서 센다 */
const schoolsShown = ref(false)
function join(name: GuestJoin) {
  track(name, { gameKey: key.value, step: rounds.value, value: gradeTag().slice(1) || undefined })
  // 학교로 참전하려고 가입하는 사람은 가입 뒤 곧바로 학교 고르기로 (11/14 피터로 걷기: 게임 첫 화면으로 돌아와 '학교 고르기'를 다시 찾아야 했다)
  // 아직 풀기 전에 로그인하러 가는 초대받은 사람(이미 계정이 있어요): 돌아와서 이 초대를 그대로 풀게 주소를 통째로 (11/14: 초대가 떨어져 새 판이 됐다)
  const invitedBefore = !result.value && (fromPlay || fromDuel)
  rememberReturnTo(invitedBefore ? route.fullPath : name === 'school_join' ? `/settings/organizations?back=${encodeURIComponent(`/play/${key.value}`)}` : `/play/${key.value}`)
  router.push({ path: '/init', query: { from: result.value ? 'guest' : undefined } })
}

// ── 결과 남겨 두기 (이 기기에 2시간, useGuestSaved) ──
function saveLast() {
  saved.saveLast({ playId: playId.value, result: result.value, problem: lastProblem.value, answer: lastAnswer.value })
}
function restoreLast(): boolean {
  const v = saved.readLast()
  if (!v) return false
  playId.value = v.playId
  result.value = v.result
  lastProblem.value = v.problem
  lastAnswer.value = v.answer
  if (key.value === 'improv') prepareStory()
  if (key.value === 'nunchi') loadReview()
  track(key.value === 'improv' ? 'improv_result_restored' : 'guest_result_restored', { gameKey: key.value })
  return true
}

// ── 임기응변 등급: 결과 읽기, 스토리 그림 ──
const lastProblem = ref('')
const lastAnswer = ref('')
const improv = computed(() => (key.value === 'improv' && result.value ? improvFeedback(result.value.feedback) : null))
const improvShown = computed(() => improvSituations(lastProblem.value))
const improvSaid = computed(() => improvAnswers(lastAnswer.value))
const friendSaid = computed(() => improvAnswers(result.value?.challengerAnswer))
// 결과 보내기: 친구에게 한 판 붙자, 인스타 스토리
const { storyFailed, storyReady, prepareStory, guideOpen, onStory, guideGo, saveView, sharing, challengeFriend } =
  useGuestShare({ key: key.value, playId, result, rounds, improv, improvShown, improvSaid, gradeTag })
</script>
