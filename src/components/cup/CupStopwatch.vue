<template>
  <div class="text-center">
    <p class="t-caption">{{ caption }}</p>
    <!-- 목표 초는 '시작'을 눌러야 정해진다 (12/22: 도전마다 서버가 고른다) -->
    <p :key="targetMs ?? 'none'" class="mt-1 text-[64px] leading-none font-semibold tracking-tight tabular-nums" :class="targetMs == null ? 'text-fg-subtle' : 'text-fg feel-rise'">{{ targetMs == null ? '?.??' : secText(targetMs) }}<span class="t-title ml-1">초</span></p>
    <!-- 카운트다운 숫자 → 초시계. 초시계는 처음 1초만 보이고 숨는다: 끝까지 보이면 반응 속도 겨루기가 되고, 같은 기록이 쏟아진다 -->
    <p class="mt-6 h-9 text-[28px] leading-9 font-mono tabular-nums" :class="phase === 'running' && !hidden ? 'text-fg' : 'text-fg-subtle'" aria-live="off">{{ shown }}</p>
    <p class="t-caption h-5">{{ hint }}</p>
    <!-- 누르는 순간(pointerdown)에 잰다. 손을 뗄 때 재면 누르고 있던 시간만큼 늦다 -->
    <button
      type="button"
      class="mt-5 w-44 h-44 rounded-full t-title select-none touch-manipulation transition-transform motion-safe:active:scale-95 disabled:opacity-40"
      :class="phase === 'running' ? 'bg-fg text-canvas' : phase === 'idle' ? 'bg-primary text-primary-on' : 'bg-surface-2 text-fg'"
      :disabled="disabled || (phase !== 'idle' && phase !== 'running')"
      @pointerdown.prevent="press"
      @contextmenu.prevent
      @keydown.enter.prevent="!$event.repeat && press($event)"
      @keydown.space.prevent="!$event.repeat && press($event)"
    >{{ phase === 'running' ? '멈춤' : phase === 'idle' ? '시작' : '준비' }}</button>
  </div>
</template>

<script setup lang="ts">
// 기록 대회의 초시계 (views/cup/CupView). 한 번 재고 끝난다.
// '시작'을 누르면 start → 부모가 목표 초와 leadMs를 정해 begin()을 부른다(대회는 서버가, 연습은 화면이).
// 목표를 보여 주고 3·2·1, 매번 다른 짧은 기다림 뒤에 초시계가 돈다(바깥 초시계를 같은 때에 누르기 어렵게). 멈추면 stop(잰 밀리초).
// 시간은 화면이 잰다(performance.now와 누른 순간의 event.timeStamp는 같은 시계). 규칙은 서버 CupService와 맞춘다
import { computed, ref, onBeforeUnmount } from 'vue'
import { feel } from '../../utils/feel'
import { secText } from '../../utils/cup'

const props = defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ start: []; go: []; stop: [measuredMs: number] }>()

const SHOW_MS = 1000
const COUNT_MS = 3000 // 서버 CupService.COUNTDOWN_MS
const MIN_MS = 500 // 서버 CupService.MIN_MS: 0.5초 안의 누름은 두 번 닿은 손가락이다
const OVER_MS = 10_000 // 목표를 이만큼 넘기면 스스로 멈춘다 (서버 OVER_MS)

type Phase = 'idle' | 'asking' | 'count' | 'ready' | 'running' | 'done'
const phase = ref<Phase>('idle')
const targetMs = ref<number | null>(null)
const hidden = ref(false)
const shown = ref('')
let startStamp = 0
let raf = 0
let timers: ReturnType<typeof setTimeout>[] = []

const caption = computed(() =>
  phase.value === 'idle' || phase.value === 'asking' ? '시작하면 이번 목표가 정해져요' : phase.value === 'running' ? '지금이다 싶을 때 멈추세요' : '이번 목표',
)
const hint = computed(() =>
  phase.value === 'asking' ? '목표를 정하는 중…'
    : phase.value === 'count' || phase.value === 'ready' ? '초시계가 돌면 속으로 세어 보세요'
      : phase.value === 'running' && hidden.value ? '이제 속으로 세어 보세요' : '',
)

function clear() {
  timers.forEach(clearTimeout)
  timers = []
  cancelAnimationFrame(raf)
}

function tick() {
  const ms = Math.max(0, performance.now() - startStamp)
  hidden.value = ms >= SHOW_MS
  shown.value = hidden.value ? '?.??' : secText(ms)
  if (!hidden.value) raf = requestAnimationFrame(tick)
}

function press(e: Event) {
  if (props.disabled) return
  if (phase.value === 'idle') {
    phase.value = 'asking'
    emit('start')
    return
  }
  if (phase.value !== 'running') return
  const measured = Math.round(e.timeStamp - startStamp)
  if (measured >= MIN_MS) finish(Math.min(measured, targetMs.value! + OVER_MS))
}

/** 목표를 보이고 leadMs 뒤에 초시계를 돌린다 (leadMs = 3·2·1 + 매번 다른 기다림) */
function begin(target: number, leadMs: number) {
  clear()
  targetMs.value = target
  phase.value = 'count'
  shown.value = '3'
  const t0 = performance.now()
  for (let i = 1; i < 3; i++) timers.push(setTimeout(() => { shown.value = String(3 - i) }, i * 1000))
  timers.push(setTimeout(() => { phase.value = 'ready'; shown.value = '' }, COUNT_MS))
  // 늦게 깨어나도(탭이 가려졌다 등) 일찍 돌지는 않는다: 서버는 초시계가 응답 뒤 leadMs보다 일찍 돌지 않았다고 본다
  timers.push(setTimeout(run, Math.max(0, leadMs - (performance.now() - t0))))
}

function run() {
  startStamp = performance.now()
  phase.value = 'running'
  hidden.value = false
  feel('tap', true)
  tick()
  timers.push(setTimeout(() => finish(targetMs.value! + OVER_MS), targetMs.value! + OVER_MS))
  emit('go')
}

/** 목표를 받지 못했다: 처음으로 */
function reset() {
  clear()
  phase.value = 'idle'
  targetMs.value = null
  shown.value = ''
}

function finish(measured: number) {
  if (phase.value !== 'running') return
  clear()
  phase.value = 'done'
  hidden.value = false
  shown.value = secText(measured, 3)
  feel(Math.abs(measured - targetMs.value!) <= 50 ? 'success' : 'tap', true)
  emit('stop', measured)
}

defineExpose({ begin, reset })
onBeforeUnmount(clear)
</script>
