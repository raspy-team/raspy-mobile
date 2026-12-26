<template>
  <div class="flex flex-col min-h-0">
    <button
      type="button"
      class="flex-1 min-h-0 flex flex-col items-center justify-center gap-2 rounded-2xl bg-surface active:bg-surface-2 transition-colors disabled:opacity-50"
      :disabled="locked"
      :aria-label="`${side.user.nickname} 1점 올리기`"
      @click="emit('score', 1)"
    >
      <UiAvatar :src="side.user.profileUrl" :name="side.user.nickname" :user-id="side.user.id" size="md" />
      <span class="text-sm text-fg-muted truncate max-w-full px-2">{{ side.user.nickname }}</span>
      <!-- 이 규칙 전적: 두 선수가 같은 무게로 마주 선다 (quality-rules S1-3). 팀·기록을 숨긴 사람은 없다 -->
      <span v-if="side.user.record" class="t-micro tabular-nums -mt-1">{{ tallyLine(side.user.record, '첫 경기') }}</span>
      <!-- 점수가 바뀌면 숫자가 톡 튄다 (key가 바뀌어 다시 그려진다) -->
      <span :key="side.score" class="font-bold tabular-nums leading-none text-fg feel-pop" style="font-size: clamp(4rem, 14vh, 8rem)">{{ side.score }}</span>
      <!-- 칸 전체가 버튼이라는 걸 첫 점수 전까지만 알린다 -->
      <span v-if="firstHint" class="t-caption">눌러서 1점</span>
      <span class="flex gap-1" :aria-label="`세트 ${side.sets}개 승리`">
        <span v-for="n in setDots" :key="n" class="w-2 h-2 rounded-full" :class="n <= side.sets ? 'bg-primary' : 'bg-line-strong'"></span>
      </span>
    </button>
    <UiButton
      variant="secondary"
      class="mt-2"
      :disabled="locked || side.score <= 0"
      :aria-label="`${side.user.nickname} 1점 내리기`"
      @click="emit('score', -1)"
    >
      −1
    </UiButton>
  </div>
</template>

<script setup lang="ts">
// 점수판의 선수 한 칸: 칸 전체가 +1 버튼, 아래 −1 (GamePlayView에서 옮김)
import { tallyLine } from '../../utils/format'
import { UiAvatar, UiButton } from '../ui'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
defineProps<{ side: { idx: number; user: any; score: number; sets: number }; locked: boolean; setDots: number; firstHint: boolean }>()
const emit = defineEmits<{ score: [delta: number] }>()
</script>
