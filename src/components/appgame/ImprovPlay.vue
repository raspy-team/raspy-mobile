<template>
  <!-- 끌어올릴 때 위 막대(상태 표시줄 + 제목 바)만큼 띄운다. 예전 4rem은 막대보다 작아 인물·사정 줄이 막대 밑에 숨었다 (11/13 실제 기기 한 바퀴) -->
  <div ref="root" class="scroll-mt-[calc(env(safe-area-inset-top)+4.5rem)]" :class="typing && phase === 'answer' ? 'pb-[50vh]' : ''" @focusout="onTypeEnd">
    <div class="flex items-center justify-between">
      <span class="t-caption">상황 {{ index + 1 }}/{{ situations.length }} · {{ SLOT[current?.slot ?? ''] ?? '' }}</span>
    </div>

    <template v-if="current">
      <!-- 인물·사정은 늘 보인다. 쓰는 동안 접었더니 자동 초점과 겹쳐 누가 어떤 자리에서 한 말인지 읽기도 전에 접혔고,
           '말하기'를 누를 때 다시 펼쳐지며 버튼이 손가락 밑에서 밀렸다 (경로 10 리뷰 I1·I2). 대신 한 덩어리로 좁게 쓰고, 키보드가 오르면 판 머리부터 보이게 올린다 -->
      <!-- 누가 어떤 자리에서 한 말인지는 답을 정하는 정보다: 본문 크기로, 인물은 또렷하게 (quality-rules L-3) -->
      <p class="t-body mt-3 break-keep">{{ current.who }} <span class="text-fg-muted">· {{ current.context }}</span></p>
      <!-- 인물의 첫 마디 -->
      <div class="mt-2 rounded-2xl rounded-bl-md bg-surface-2 px-4 py-3">
        <p class="t-title break-keep">“{{ current.line }}”</p>
      </div>

      <!-- 내 대답 -->
      <template v-if="phase === 'answer'">
        <div class="mt-4">
          <UiInput ref="input" v-model="text" multiline :rows="3" :maxlength="120" placeholder="그 자리에서 할 말을 써요" @focusin="onTypeStart" />
          <!-- 한 번만 말한다는 걸 먼저 알린다 (걷기 P1-3: "고칠 수 있는 줄 알고 대충 눌렀는데 바로 넘어갔어") -->
          <!-- 남은 시간을 입력칸 바로 밑에도: 키보드가 열리면 화면이 밀려 위의 시간 줄이 제목 바 밑으로 숨었다 (11/13 실제 기기 한 바퀴) -->
          <p class="t-micro mt-1 tabular-nums flex justify-between">
            <!-- 첫 상황에만 '한 번만'을 같은 줄에: 따로 한 줄이면 키보드 위 자리가 모자라 인물 줄이 제목 바 밑으로 밀렸다 (11/14 전수 평가) -->
            <span><GameClock v-slot="{ clock }" :remaining="remaining">남은 시간 {{ clock }}</GameClock><template v-if="index === 0"> · 한 번만 말할 수 있어요</template></span>
            <span>{{ text.length }}/120</span>
          </p>
        </div>
        <div ref="action" class="mt-3"><UiButton block size="lg" :disabled="!text.trim()" @click="say">말하기</UiButton></div>
        <!-- 쓰는 자리에서 누가 보는지 말한다 (quality-rules Y-4). 버튼 아래라 키보드 위 자리를 밀지 않는다. 첫 상황에만 -->
        <p v-if="index === 0" class="t-micro text-center mt-2 break-keep">{{ visitorId ? '대답은 나와 붙는 상대만 볼 수 있어요' : '대답은 붙은 상대가 볼 수 있고, 이기면 소식에도 실려요' }}</p>
      </template>

      <!-- 내가 한 말과 인물의 반응 -->
      <template v-else>
        <p class="bubble bubble-mine mt-4 ml-auto w-fit break-keep">{{ said[index] || '(대답 없음)' }}</p>
        <div class="bubble bubble-theirs mt-3 w-fit">
          <!-- 반응을 기다리는 동안 인물이 '생각 중'이다. 도는 표시만 있으면 "멈췄나?" (걷기 P1-4: 첫 반응 10.9초) -->
          <p v-if="phase === 'reacting'" class="t-body text-fg-muted" aria-live="polite">
            <span class="thinking" aria-hidden="true"><i></i><i></i><i></i></span>
            <span v-if="slow" class="ml-2">{{ whoShort }} 생각하는 중이에요</span>
          </p>
          <p v-else class="t-body break-keep">{{ reactions[index] }}</p>
        </div>
        <!-- 채점이 막히면 이 버튼은 숨긴다: 판 아래 '다시 채점하기'가 같은 답을 다시 낸다 (경로 10 리뷰 I3: 눌러도 아무 일이 없는 버튼이었다) -->
        <UiButton v-if="phase === 'reacted' && !failed" block size="lg" class="mt-5" :loading="submitting" @click="next">
          {{ index + 1 < situations.length ? '다음 상황' : '점수 보기' }}
        </UiButton>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import GameClock from './GameClock.vue'
import { useKeyboardFit } from '@/utils/keyboardFit'
// 임기응변 등급 한 판 (3단계 첫 게임, product/growth/game-plan.md ③): 상황 셋, 상황마다 45초 안에 한 번 대답한다.
// 대답하면 인물이 한 줄로 반응하고(/api/improv/react, 가입 전에도), 되받아칠 수 없이 다음 상황으로. 셋이 끝나면 답 셋을 낸다.
// 반응을 받으며 서버가 채점해 두므로 점수는 낼 때 바로 나온다. 반응을 못 받아도 판은 이어 간다
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { POST } from '@/api/client'
import { track } from '@/utils/trackLog'
import { UiButton, UiInput } from '../ui'
import { session, SS } from '../../utils/storage'

type Shown = { id: string; slot: string; who: string; context: string; line: string }

// playId·visitorId: 반응을 이 판에 묶는다 (서버가 판에 없는 상황·낸 판이면 거절한다). 손님이면 visitorId, 로그인 판이면 비운다
const props = defineProps<{ problem: string; timeLimitSeconds: number; submitting: boolean; playId: number; visitorId?: string }>()
const emit = defineEmits<{ submit: [answer: string] }>()

const SLOT: Record<string, string> = { UP: '윗사람', SENIOR: '선배', PEER: '동기' }
const PER_SITUATION = 45

const situations = computed<Shown[]>(() => {
  try {
    return JSON.parse(props.problem).situations ?? []
  } catch {
    return []
  }
})
const index = ref(0)
const current = computed(() => situations.value[index.value])
const phase = ref<'answer' | 'reacting' | 'reacted'>('answer')
const text = ref('')
const said = ref<string[]>([])
const reactions = ref<string[]>([])
const remaining = ref(PER_SITUATION)
const input = ref<{ focus?: () => void } | null>(null)
// 반응이 5초를 넘으면 "생각하는 중" 한 줄을 더한다. 인물 이름은 짧게 (교수님·선배·동기)
const slow = ref(false)
const whoShort = computed(() => ({ UP: '교수님이', SENIOR: '선배가', PEER: '동기가' })[current.value?.slot ?? ''] ?? '상대가')
// 반응은 AI라 가끔 10초를 넘는다(걷기: 첫 반응 10.9·15.3초). 45초까지 기다리되, 5초부터 '생각하는 중'으로 안심시킨다
const REACT_TIMEOUT_MS = 45_000

// 키보드가 올라오면 판 머리(상황 번호·시계·인물)부터 보이게 끌어올린다. 줄을 접지 않아 화면이 흔들리지 않는다
const root = ref<HTMLElement | null>(null)
const action = ref<HTMLElement | null>(null)
const { typing, onTypeStart, onTypeEnd } = useKeyboardFit(root, action)
// 낸 답의 채점이 막혔다(부모가 이 판을 그대로 두고 '다시 채점하기'를 보인다)
const failed = ref(false)
watch(() => props.submitting, (now, before) => {
  if (before && !now && done) failed.value = true
})

let shownAt = Date.now()
let startedAt = Date.now()
let timer: ReturnType<typeof setInterval> | undefined
let done = false

// 판 중 새로 고침·뒤로 가기에도 쓴 답과 받은 반응을 잃지 않는다 (경로 10 막힘 1). 판마다 따로, 이 탭에만 둔다.
// 시계(shownAt·startedAt)도 함께 두어, 새로 고침이 시간을 다시 주지 않는다
const SAVE_KEY = SS.improvPlay(props.playId)
function save() {
  try {
    session.set(SAVE_KEY, JSON.stringify({ index: index.value, said: said.value, reactions: reactions.value, shownAt, startedAt, draft: text.value }))
  } catch { /* 저장이 막힌 브라우저면 예전처럼 처음부터 */ }
}
function restore() {
  try {
    const raw = session.get(SAVE_KEY)
    if (!raw) return
    const s = JSON.parse(raw)
    if (typeof s.index !== 'number' || s.index < 0 || s.index >= situations.value.length) return
    index.value = s.index
    said.value = Array.isArray(s.said) ? s.said : []
    reactions.value = Array.isArray(s.reactions) ? s.reactions : []
    shownAt = Number(s.shownAt) || Date.now()
    // 판 전체 시계(startedAt)는 되살리지 않는다: 부모가 주는 timeLimitSeconds가 이미 '지금부터 남은 초'라, 되살리면 지난 시간이 두 번 빠져
    // 2~3분 다른 앱에 다녀온 사람의 판이 시간이 남았는데 곧바로 제출됐다 (11/16 검토). 상황마다의 45초(shownAt)는 그대로 잇는다
    if (said.value[index.value] !== undefined) {
      // 이 상황엔 이미 말했다. 반응을 기다리다 끊겼으면 다시 부르지 않고 넘어갈 수 있게 한다 (점수는 끝에 채점된다)
      if (reactions.value[index.value] === undefined) reactions.value[index.value] = '(반응을 받지 못했어요. 점수는 끝에 나와요)'
      phase.value = 'reacted'
    } else {
      remaining.value = Math.max(0, PER_SITUATION - Math.floor((Date.now() - shownAt) / 1000))
      // '말하기' 전에 쓰던 글도 되살린다 (경로 3 리뷰 R1: 낸 상황만 남고 쓰던 글은 사라졌다)
      if (typeof s.draft === 'string') text.value = s.draft
    }
  } catch { /* 깨진 저장은 무시한다 */ }
}

function finish() {
  if (done) return
  done = true
  clearInterval(timer)
  // 낸 뒤에도 이 탭의 저장은 지우지 않는다: 로그인 판은 제출이 실패하면 판을 닫고 "다시 열어 이어서 낼 수 있어요"라는데,
  // 지웠더니 다시 열면 첫 상황부터 빈칸이었다 (가로 훑기 4). 저장은 판 번호마다 따로라 다음 판과 섞이지 않는다
  emit('submit', JSON.stringify(situations.value.map((_, i) => said.value[i] ?? '')))
}

async function say() {
  if (phase.value !== 'answer' || !current.value) return
  const line = text.value.trim()
  said.value[index.value] = line
  save()
  // 잴 것 (game-plan.md ③ 11): 상황마다 답했나·시간 초과·답 길이·쓴 시간
  const sec = Math.round((Date.now() - shownAt) / 1000)
  track('improv_say', { gameKey: 'improv', step: index.value + 1, value: `id=${current.value.id};len=${line.length};sec=${sec};timeout=${remaining.value === 0 ? 1 : 0}` })
  phase.value = 'reacting'
  if (!line) {
    // 점 셋만 있으면 고장처럼 보였다: 무슨 일이 있었는지 말한다 (quality-rules K-5)
    reactions.value[index.value] = '시간이 다 돼서 대답 없이 넘어가요'
    phase.value = 'reacted'
    save()
    return
  }
  slow.value = false
  const slowTimer = setTimeout(() => (slow.value = true), 5000)
  try {
    // 45초를 넘기면 기다리지 않고 넘어간다. 점수는 끝에 다시 채점된다 (같은 답이면 저장한 채점을 쓴다)
    const { data } = await POST('/api/improv/react', { body: { situationId: current.value.id, text: line, playId: props.playId, visitorId: props.visitorId || undefined }, timeout: REACT_TIMEOUT_MS, quiet: true })
    reactions.value[index.value] = data?.reaction || '(반응이 비어 있어요. 점수는 끝에 나와요)'
  } catch {
    reactions.value[index.value] = '(반응을 받지 못했어요. 점수는 끝에 나와요)'
    track('improv_react_failed', { gameKey: 'improv', step: index.value + 1 })
  } finally {
    clearTimeout(slowTimer)
  }
  phase.value = 'reacted'
  save()
}

// 쓰는 글도 이 탭에 (새로 고침·인스타 앱 안 브라우저를 닫았다 연 경우)
watch(text, () => { if (phase.value === 'answer') save() })

function next() {
  if (index.value + 1 >= situations.value.length) return finish()
  index.value++
  text.value = ''
  phase.value = 'answer'
  shownAt = Date.now()
  remaining.value = PER_SITUATION
  save()
  nextTick(() => input.value?.focus?.())
}

onMounted(() => {
  restore()
  // 첫 상황도 둘째·셋째처럼 바로 쓸 수 있게 입력칸에 초점 (예전엔 첫째만 칸을 한 번 더 눌러야 했다)
  if (phase.value === 'answer') nextTick(() => input.value?.focus?.())
  timer = setInterval(() => {
    // 판 전체 마감(서버)이 먼저 오면 쓴 데까지 낸다
    if ((Date.now() - startedAt) / 1000 >= props.timeLimitSeconds) return finish()
    if (phase.value !== 'answer') return
    remaining.value = Math.max(0, PER_SITUATION - Math.floor((Date.now() - shownAt) / 1000))
    if (remaining.value === 0) say()
  }, 250)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<style scoped>
/* 말줄임 점 셋이 차례로 떠오른다 (메신저의 '입력 중') */
.thinking { display: inline-flex; gap: 4px; vertical-align: middle; }
.thinking i { width: 6px; height: 6px; border-radius: 9999px; background: currentColor; opacity: 0.35; animation: think 1.2s infinite ease-in-out; }
.thinking i:nth-child(2) { animation-delay: 0.15s; }
.thinking i:nth-child(3) { animation-delay: 0.3s; }
@keyframes think { 0%, 60%, 100% { opacity: 0.35; transform: translateY(0); } 30% { opacity: 1; transform: translateY(-3px); } }
@media (prefers-reduced-motion: reduce) { .thinking i { animation: none; } }
</style>
