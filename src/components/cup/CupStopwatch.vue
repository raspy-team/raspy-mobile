<template>
  <div class="text-center">
    <p class="t-caption">{{ running ? '지금이다 싶을 때 멈추세요' : '이 시간에 딱 멈추세요' }}</p>
    <p class="mt-1 text-[64px] leading-none font-semibold tracking-tight tabular-nums text-fg">{{ secText(targetMs) }}<span class="t-title ml-1">초</span></p>
    <!-- 초시계는 처음 1초만 보이고 숨는다: 끝까지 보이면 반응 속도 겨루기가 되고, 같은 기록이 쏟아진다 -->
    <p class="mt-6 h-9 text-[28px] leading-9 font-mono tabular-nums" :class="hidden ? 'text-fg-subtle' : 'text-fg'" aria-live="off">{{ shown }}</p>
    <p class="t-caption h-5">{{ hidden ? '이제 속으로 세어 보세요' : '' }}</p>
    <!-- 누르는 순간(pointerdown)에 잰다. 손을 뗄 때 재면 누르고 있던 시간만큼 늦다 -->
    <button
      type="button"
      class="mt-5 w-44 h-44 rounded-full t-title select-none touch-manipulation transition-transform motion-safe:active:scale-95 disabled:opacity-40"
      :class="running ? 'bg-fg text-canvas' : 'bg-primary text-primary-on'"
      :disabled="disabled"
      @pointerdown.prevent="press"
      @contextmenu.prevent
      @keydown.enter.prevent="!$event.repeat && press($event)"
      @keydown.space.prevent="!$event.repeat && press($event)"
    >{{ running ? '멈춤' : '시작' }}</button>
  </div>
</template>

<script setup lang="ts">
// 기록 대회의 초시계 (views/cup/CupView). 한 번 재고 끝난다: 시작을 누르면 go, 멈추면 stop(잰 밀리초).
// 시간은 화면이 잰다(누른 순간의 event.timeStamp). 규칙은 서버 CupService와 맞춘다
import { ref, onBeforeUnmount } from 'vue'
import { feel } from '../../utils/feel'
import { secText } from '../../utils/cup'

const props = defineProps<{ targetMs: number; disabled?: boolean }>()
const emit = defineEmits<{ go: []; stop: [measuredMs: number] }>()

const SHOW_MS = 1000
const MIN_MS = 500 // 서버 CupService.MIN_MS: 0.5초 안의 누름은 두 번 닿은 손가락이다
const OVER_MS = 10_000 // 목표를 이만큼 넘기면 스스로 멈춘다 (서버 OVER_MS)

const running = ref(false)
const hidden = ref(false)
const shown = ref('0.00')
let startStamp = 0
let raf = 0
let limit: ReturnType<typeof setTimeout> | undefined

function tick() {
  const ms = Math.max(0, performance.now() - startStamp)
  hidden.value = ms >= SHOW_MS
  shown.value = hidden.value ? '?.??' : secText(ms)
  if (!hidden.value) raf = requestAnimationFrame(tick)
}

function press(e: Event) {
  if (props.disabled) return
  if (!running.value) {
    startStamp = e.timeStamp
    running.value = true
    feel('tap', true)
    tick()
    limit = setTimeout(() => finish(props.targetMs + OVER_MS), props.targetMs + OVER_MS)
    emit('go')
    return
  }
  const measured = Math.round(e.timeStamp - startStamp)
  if (measured >= MIN_MS) finish(Math.min(measured, props.targetMs + OVER_MS))
}

function finish(measured: number) {
  if (!running.value) return
  clearTimeout(limit)
  cancelAnimationFrame(raf)
  running.value = false
  hidden.value = false
  shown.value = secText(measured, 3)
  feel(Math.abs(measured - props.targetMs) <= 50 ? 'success' : 'tap', true)
  emit('stop', measured)
}

onBeforeUnmount(() => {
  clearTimeout(limit)
  cancelAnimationFrame(raf)
})
</script>
