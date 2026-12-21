<template>
  <div class="min-h-dvh bg-canvas">
    <UiTopBar :title="event?.title || '몇 초에 멈추기'" :back="hasHistory || (signedIn ? '/' : isCapacitorApp ? '/init' : false)" />

    <main class="max-w-xl mx-auto px-4 pt-2 pb-16">
      <UiListSkeleton v-if="loading" :rows="4" />

      <template v-else>
        <!-- 무엇이 걸렸고 언제까지인가. 릴스를 보고 온 사람이 바로 해 볼 수 있게 짧게 두고, 초시계가 첫 화면 안에 들어온다 -->
        <div v-if="event" class="text-center">
          <p v-if="event.prize" class="t-heading break-keep"><span class="hl">{{ event.prize }}</span></p>
          <p class="t-caption mt-1">{{ periodLine }}</p>
        </div>
        <p v-else-if="loadFailed" class="t-caption text-center">대회를 불러오지 못했어요. 연습은 할 수 있어요 <button type="button" class="hit underline underline-offset-2" @click="load">다시 시도</button></p>
        <p v-else class="t-caption text-center">지금 열린 대회는 없어요. 다음 대회 전에 몸을 풀어 보세요</p>

        <!-- 끝난 대회 -->
        <UiCard v-if="event?.state === 'ENDED'" class="mt-5 text-center py-8">
          <p class="t-title">대회가 끝났어요</p>
          <p v-if="me?.rank" class="t-body mt-2">나는 <b class="text-fg">{{ me.rank }}위</b> · {{ diffText(me.errorMs!) }} 차이</p>
          <p v-if="event.prize" class="t-caption mt-2 break-keep">상금은 운영진이 기록을 확인한 뒤, 받을 분에게 앱 메시지로 연락드려요</p>
        </UiCard>

        <!-- 초시계 -->
        <UiCard v-else class="mt-4 py-6">
          <!-- 이번 도전이 기록에 남는지부터: 연습인 줄 알고 눌러 하루 횟수를 쓰지 않게 -->
          <p class="t-label text-center mb-4" :class="official ? 'text-fg' : 'text-fg-muted'">{{ official ? `기록에 남는 도전 · 오늘 ${triesLeft}번 남음` : '연습 · 기록에 남지 않아요' }}</p>

          <!-- 결과 -->
          <div v-if="result" class="text-center">
            <p class="t-caption">{{ secText(targetMs) }}초에 멈추기</p>
            <p class="mt-1 text-[56px] leading-none font-semibold tracking-tight tabular-nums text-fg feel-rise">{{ secText(result.measuredMs, 3) }}<span class="t-title ml-1">초</span></p>
            <p class="t-heading mt-3 feel-rise feel-rise-2"><span :class="result.errorMs <= 50 ? 'hl hl-draw' : ''">{{ verdict(result.errorMs) }}</span></p>
            <p class="t-body mt-1 feel-rise feel-rise-2">{{ result.errorMs === 0 ? '0.001초도 틀리지 않았어요' : `${diffText(result.errorMs)} ${result.measuredMs > targetMs ? '늦었어요' : '빨랐어요'}` }}</p>
            <p v-if="result.failed" class="t-caption text-danger mt-3 break-keep">{{ result.failed }}</p>
            <p v-else-if="result.official" class="t-body mt-3 break-keep">{{ result.best ? '내 최고 기록이에요' : `내 최고 기록은 ${diffText(result.bestErrorMs!)} 차이` }}<template v-if="result.rank"> · 지금 <b class="text-fg">{{ result.rank }}위</b></template></p>
            <p v-else-if="result.rank" class="t-body mt-3">대회 기록이었다면 <b class="text-fg">{{ result.rank }}위</b></p>

            <div class="mt-5 space-y-2">
              <UiButton v-if="result.failed && result.retry" block size="lg" :loading="sending" @click="send">기록 다시 보내기</UiButton>
              <!-- 가입 전: 방금 순위를 본 지금이 대회에 나갈 때다 -->
              <template v-else-if="!signedIn && event">
                <UiButton block size="lg" @click="signUp">가입하고 대회 나가기</UiButton>
                <UiButton block variant="secondary" @click="practice">연습 한 번 더</UiButton>
              </template>
              <template v-else-if="!signedIn">
                <UiButton block size="lg" @click="practice">한 번 더</UiButton>
                <UiButton block variant="secondary" to="/init">매치 시작하기</UiButton>
              </template>
              <template v-else>
                <UiButton v-if="canTry" block size="lg" :loading="reserving" @click="challenge">{{ result.official ? '한 번 더 도전' : '대회 도전하기' }} · {{ triesLeft }}번 남음</UiButton>
                <UiButton v-else-if="canJoin" block size="lg" :loading="joining" @click="join">대회 신청하기</UiButton>
                <UiButton block :variant="canTry || canJoin ? 'secondary' : 'primary'" @click="practice">연습 한 번 더</UiButton>
              </template>
              <UiButton v-if="!result.failed" block variant="ghost" icon="share" @click="share">친구에게 보내기</UiButton>
            </div>
          </div>

          <template v-else>
            <CupStopwatch :key="round" :target-ms="targetMs" @go="onGo" @stop="onStop" />
            <!-- 로그인한 사람: 연습과 도전을 오간다 -->
            <div v-if="signedIn && event && !official && !running" class="mt-6 space-y-2">
              <UiButton v-if="canTry" block size="lg" :loading="reserving" @click="challenge">대회 도전하기 · 오늘 {{ triesLeft }}번</UiButton>
              <UiButton v-else-if="canJoin" block size="lg" :loading="joining" @click="join">대회 신청하기</UiButton>
              <p v-else-if="event.state === 'SOON'" class="t-caption text-center break-keep">신청했어요. 열리면 {{ NOTICE }}</p>
              <p v-else-if="me?.excluded" class="t-caption text-center break-keep">운영진이 기록을 순위에서 뺐어요. 궁금한 점은 {{ CONTACT }}로 알려 주세요</p>
              <p v-else class="t-caption text-center">오늘 {{ event.dailyTries }}번을 다 했어요. 내일 다시 도전할 수 있어요</p>
            </div>
            <UiButton v-else-if="!signedIn && event && !running" block variant="ghost" class="mt-4" @click="signUp">이미 계정이 있어요</UiButton>
          </template>
          <p v-if="error" class="t-caption text-danger mt-3 text-center">{{ error }}</p>
        </UiCard>

        <!-- 순위 -->
        <UiSection v-if="event && event.state !== 'SOON'" title="순위" class="mt-8">
          <p v-if="!cup!.top.length" class="t-caption">아직 기록이 없어요. 첫 기록을 남겨 보세요</p>
          <ol v-else class="rounded-xl bg-surface divide-y divide-line overflow-hidden">
            <li v-for="r in cup!.top" :key="r.rank" class="flex items-center gap-3 px-4 py-3" :class="r.me ? 'bg-surface-2' : ''">
              <span class="w-7 t-label tabular-nums" :class="r.rank <= 3 ? 'text-fg' : 'text-fg-muted'">{{ r.rank }}</span>
              <component :is="r.userId ? RouterLink : 'span'" :to="r.userId ? `/profile/${r.userId}` : undefined" class="flex-1 min-w-0 t-body text-fg truncate">{{ r.nickname }}<span v-if="r.me" class="t-caption ml-1">나</span></component>
              <span class="text-right shrink-0 tabular-nums"><span class="block t-label text-fg">{{ diffText(r.errorMs) }} 차이</span><span class="block t-micro">{{ secText(r.measuredMs, 3) }}초</span></span>
            </li>
          </ol>
          <p v-if="me?.rank && !cup!.top.some((r) => r.me)" class="t-body mt-3">나는 <b class="text-fg">{{ me.rank }}위</b> · {{ diffText(me.errorMs!) }} 차이</p>
        </UiSection>

        <!-- 규칙: 상금이 있는 대회라 무엇으로 정하는지 다 적는다. 애플은 앱 안 대회에 규칙과 '애플과 무관함'을 적게 한다 (심사 지침 5.3) -->
        <UiSection v-if="event" title="대회 규칙" class="mt-8">
          <ul class="t-caption space-y-2 list-disc pl-4 break-keep">
            <li>기간: {{ whenText(event.startsAt) }} ~ {{ whenText(event.endsAt) }}</li>
            <li>{{ secText(targetMs) }}초에 가장 가깝게 멈춘 기록 하나로 순위를 정해요. 같은 기록이면 먼저 낸 사람이 위예요</li>
            <li>가입한 사람이 하루 {{ event.dailyTries }}번 도전할 수 있어요. '시작'을 누르면 한 번을 써요</li>
            <li>참가비는 없어요. 순위표에는 별명과 기록이 보여요</li>
            <li>자동으로 누르는 프로그램을 쓰거나 기록을 꾸며 보내면 순위에서 빼요</li>
            <li v-if="event.prize">상금은 끝난 뒤 운영진이 도전 기록을 확인하고, 받을 분에게 앱 메시지로 연락드려요</li>
            <li>이 대회는 매치가 열어요. Apple과 Google은 후원하지 않고 관계도 없어요</li>
          </ul>
        </UiSection>
      </template>
    </main>
  </div>
</template>

<script setup lang="ts">
// 기록 대회 (/cup, 12/21 고병연): 릴스를 보고 온 사람이 정해진 초에 멈춰 가장 가까운 기록으로 겨룬다. 홍보 링크의 도착지다.
// 가입 전에는 연습만(서버에 남기지 않는다). 상금이 걸린 기록은 가입한 뒤, 하루 정해진 횟수만 (까닭은 서버 CupService)
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { GET, POST } from '@/api/client'
import type { components } from '@/api/schema'
import CupStopwatch from '../../components/cup/CupStopwatch.vue'
import { UiButton, UiCard, UiListSkeleton, UiSection, UiTopBar } from '../../components/ui'
import { useToast } from '../../composables/useToast'
import { diffText, secText, verdict, whenText } from '@/utils/cup'
import { isCapacitorApp } from '@/utils/nativeBridge'
import { rememberReturnTo } from '@/utils/authRedirect'
import { sendLink } from '@/utils/share'
import { tokenAlive } from '@/utils/tokenAlive'
import { queryForTrack, track } from '@/utils/trackLog'

type Cup = components['schemas']['CupResponse']
type Result = { measuredMs: number; errorMs: number; official: boolean; rank?: number | null; best?: boolean; bestErrorMs?: number; failed?: string; retry?: boolean }

const KEY = 'cup'
const PRACTICE_MS = 7770
// 이 화면에는 '위 종'이 없다 (utils/notice의 말을 그대로 쓰지 않는다)
const NOTICE = isCapacitorApp ? '알려 드려요' : '매치 알림함에 남겨 둘게요'
const CONTACT = 'yeonkoh@protonmail.com'
const route = useRoute()
const router = useRouter()
const { showToast } = useToast()
const signedIn = tokenAlive()
const hasHistory = !!window.history.state?.back

const cup = ref<Cup | null>(null)
const loading = ref(true)
const loadFailed = ref(false)
const event = computed(() => cup.value?.event ?? null)
const me = computed(() => cup.value?.me ?? null)
const targetMs = computed(() => event.value?.targetMs ?? PRACTICE_MS)
const triesLeft = computed(() => me.value?.triesLeft ?? event.value?.dailyTries ?? 0)
const canTry = computed(() => signedIn && event.value?.state === 'OPEN' && triesLeft.value > 0 && !me.value?.excluded)
const canJoin = computed(() => signedIn && event.value?.state === 'SOON' && !me.value)

const round = ref(0)
const running = ref(false)
const official = ref(false)
const tryId = ref<number | null>(null)
const result = ref<Result | null>(null)
const error = ref('')
const reserving = ref(false)
const joining = ref(false)
const sending = ref(false)

const periodLine = computed(() => {
  const e = event.value
  if (!e) return ''
  const people = cup.value!.entrants >= 5 ? ` · ${cup.value!.entrants.toLocaleString()}명 참가` : '' // 적을 때는 말하지 않는다
  if (e.state === 'SOON') return `${whenText(e.startsAt)}에 열려요${people}`
  if (e.state === 'OPEN') return `${whenText(e.endsAt)}까지${people}`
  return `${whenText(e.endsAt)}에 끝났어요${people}`
})

function message(e: unknown, fallback: string) {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message || fallback
}

async function load() {
  try {
    cup.value = (await GET('/api/cup', { quiet: true })).data
    loadFailed.value = false
  } catch {
    loadFailed.value = !cup.value
  } finally {
    loading.value = false
  }
}

function fresh() {
  result.value = null
  error.value = ''
  running.value = false
  round.value++
}
function practice() {
  official.value = false
  tryId.value = null
  fresh()
}
async function challenge() {
  if (!event.value) return
  reserving.value = true
  error.value = ''
  try {
    const { data } = await POST('/api/cup/{id}/tries', { path: { id: event.value.id } })
    tryId.value = data.tryId
    official.value = true
    setMe({ triesLeft: data.triesLeft })
    fresh()
  } catch (e) {
    error.value = message(e, '도전을 시작하지 못했어요. 다시 해 주세요')
    load()
  } finally {
    reserving.value = false
  }
}
async function join() {
  if (!event.value) return
  joining.value = true
  error.value = ''
  try {
    await POST('/api/cup/{id}/join', { path: { id: event.value.id } })
    track('cup_join', { gameKey: KEY })
    showToast(`신청했어요. 열리면 ${NOTICE}`)
    await load()
    if (result.value) practice()
  } catch (e) {
    error.value = message(e, '신청하지 못했어요. 다시 해 주세요')
  } finally {
    joining.value = false
  }
}
/** 순위표를 다시 받기 전에 내 칸만 먼저 고친다 */
function setMe(patch: Partial<NonNullable<Cup['me']>>) {
  if (cup.value) cup.value = { ...cup.value, me: { triesLeft: 0, excluded: false, ...cup.value.me, ...patch } }
}

function onGo() {
  running.value = true
  track(official.value ? 'cup_go' : 'cup_practice_go', { gameKey: KEY, step: round.value })
  // 기다리지 않는다: 이 신호가 늦거나 끊겨도 재는 것은 그대로다
  if (official.value && tryId.value) POST('/api/cup/tries/{tryId}/go', { path: { tryId: tryId.value }, quiet: true }).catch(() => {})
}
async function onStop(measuredMs: number) {
  running.value = false
  const errorMs = Math.abs(measuredMs - targetMs.value)
  track(official.value ? 'cup_stop' : 'cup_practice_stop', { gameKey: KEY, step: round.value, value: `error=${errorMs}` })
  result.value = { measuredMs, errorMs, official: official.value }
  if (official.value) return void send()
  if (!event.value) return
  const mine = round.value
  try {
    const { data } = await GET('/api/cup/{id}/practice-rank', { path: { id: event.value.id }, query: { errorMs }, quiet: true })
    // 아무도 기록이 없을 때의 '1위'는 겨룬 결과가 아니다
    if (round.value === mine && result.value && cup.value?.top.length) result.value = { ...result.value, rank: data.rank }
  } catch {
    // 순위를 몰라도 기록은 보인다
  }
}

/** 잰 기록을 낸다. 끊겼으면 그대로 두고 다시 보낸다 (서버는 처음 받은 기록 하나만 남긴다) */
async function send() {
  const r = result.value
  if (!r || !tryId.value || sending.value) return
  sending.value = true
  try {
    const { data } = await POST('/api/cup/tries/{tryId}/submit', { path: { tryId: tryId.value }, body: { measuredMs: r.measuredMs }, quiet: true })
    result.value = { ...r, measuredMs: data.measuredMs, errorMs: data.errorMs, rank: data.rank, best: data.best, bestErrorMs: data.bestErrorMs, failed: undefined, retry: false }
    setMe({ triesLeft: data.triesLeft })
    load()
  } catch (e) {
    const status = (e as { response?: { status?: number } }).response?.status
    const refused = !!status && status < 500
    result.value = { ...r, failed: refused ? message(e, '기록을 받지 못했어요') : '인터넷이 끊겨 기록을 보내지 못했어요. 잰 기록은 그대로 있어요', retry: !refused }
    if (refused) load()
  } finally {
    sending.value = false
  }
}
function sendWhenOnline() {
  if (result.value?.retry) send()
}

/** 가입하면 이 화면으로 돌아와 바로 신청된다 */
function signUp() {
  track('cup_signup', { gameKey: KEY, value: result.value ? `error=${result.value.errorMs}` : undefined })
  rememberReturnTo('/cup?join=1')
  router.push({ path: '/init', query: { from: 'cup' } })
}

async function share() {
  const r = result.value
  track('cup_share', { gameKey: KEY })
  const text = r ? `${secText(targetMs.value)}초에 멈추기, 나는 ${diffText(r.errorMs)} 차이. 너는?` : `${secText(targetMs.value)}초에 딱 멈출 수 있어?`
  const dest = await sendLink(`${window.location.origin}/cup?utm_source=share&utm_campaign=cup`, text, { title: '친구에게 보내기', button: '나도 해 보기', place: 'cup' })
  if (dest) track('cup_shared', { gameKey: KEY, value: dest })
}

// 시작·끝 시각이 지나면 화면도 넘어간다 (재는 중에는 건드리지 않는다)
let clock: ReturnType<typeof setTimeout> | undefined
function watchClock() {
  clearTimeout(clock)
  const e = event.value
  if (!e || e.state === 'ENDED') return
  const kst = (iso: string) => new Date(iso.slice(0, 19) + '+09:00').getTime()
  const left = kst(e.state === 'SOON' ? e.startsAt : e.endsAt) - kst(cup.value!.serverNow)
  if (left > 6 * 3600_000) return
  clock = setTimeout(async function next() {
    if (running.value || sending.value) { clock = setTimeout(next, 3000); return }
    await load()
    watchClock()
  }, Math.max(1000, left + 500))
}

onMounted(async () => {
  track('cup_open', { gameKey: KEY, value: queryForTrack() })
  window.addEventListener('online', sendWhenOnline)
  await load()
  watchClock()
  if (route.query.join) {
    const { join: _join, ...query } = route.query
    router.replace({ path: '/cup', query })
    if (canJoin.value) await join()
  }
})
onBeforeUnmount(() => {
  clearTimeout(clock)
  window.removeEventListener('online', sendWhenOnline)
})
</script>
