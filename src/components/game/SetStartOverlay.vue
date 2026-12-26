<template>
  <!-- 세트 시작 전: 화면 전체에서 시작 버튼 하나만 -->
  <div class="fixed inset-0 z-dialog bg-canvas/90 flex flex-col items-center justify-center px-8 text-center">
    <template v-if="isCountingDown">
      <p class="t-caption">{{ currentSet }}세트 시작까지</p>
      <p class="font-bold text-primary tabular-nums leading-none my-4" style="font-size: 30vw">{{ countdown }}</p>
      <p class="t-caption">준비하세요</p>
    </template>
    <template v-else>
      <p class="t-title">{{ currentSet }}세트</p>
      <p class="t-caption mt-2">{{ currentScore1 || currentScore2 || currentSet > 1 ? `${user1SetsWon} : ${user2SetsWon}` : (format === 'TEAMS' ? '두 팀이' : '두 사람이') + ' 준비되면 시작하세요' }}</p>
      <UiButton block size="lg" class="mt-8 max-w-sm" @click="emit('start')">
        {{ currentSet }}세트 시작
      </UiButton>
      <!-- 점수판은 원하는 사람만. 끝나고 점수만 넣어도 된다 -->
      <UiButton v-if="currentSet === 1 && !currentScore1 && !currentScore2" variant="ghost" class="mt-2" @click="emit('entry')">점수만 적기</UiButton>
      <UiButton v-if="nothingScored" variant="ghost" class="mt-1 text-fg-muted" @click="emit('cancel')">
        경기 취소
      </UiButton>
    </template>
  </div>
</template>

<script setup lang="ts">
// 점수판의 세트 시작 전 화면 (카운트다운·시작 버튼). GamePlayView에서 옮김
import { UiButton } from '../ui'

defineProps<{
  isCountingDown: boolean
  currentSet: number
  countdown: number
  currentScore1: number
  currentScore2: number
  user1SetsWon: number
  user2SetsWon: number
  format?: string
  nothingScored: boolean
}>()
const emit = defineEmits<{ start: []; entry: []; cancel: [] }>()
</script>
