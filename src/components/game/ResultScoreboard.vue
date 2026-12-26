<template>
  <div class="mt-10 grid grid-cols-[1fr_auto_1fr] items-center gap-3 feel-rise feel-rise-3">
    <button
      v-for="(side, i) in sides"
      :key="side.user.id || i"
      type="button"
      class="flex flex-col items-center gap-3 min-w-0"
      :class="i === 1 ? 'order-3' : 'order-1'"
      @click="router.push('/profile/' + side.user.id)"
    >
      <span class="relative">
        <UiAvatar :src="side.user.profileUrl" :name="side.user.nickname" :user-id="side.user.id" size="lg" />
        <span
          v-if="side.champion"
          class="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-signal text-signal-on flex items-center justify-center text-sm"
          aria-label="새 챔피언"
        >
          <UiIcon name="crown" />
        </span>
      </span>
      <!-- 좁은 폰(320)에서 이름이 길면 '(나)'가 잘려 나갔다: 자르지 않고 두 줄로 넘긴다 (11/16) -->
      <span class="text-sm max-w-full text-center break-keep leading-tight" :class="side.won || !winnerIdx ? 'text-fg font-medium' : 'text-fg-muted'">
        {{ side.user.nickname }}<UiAiBadge v-if="side.user.isBot" /><span v-if="side.isMe" class="text-fg-subtle whitespace-nowrap"> (나)</span>
      </span>
    </button>
    <!-- 세트 점수 없이 결과만 남긴 경기는 숫자 대신 vs -->
    <!-- 한 세트뿐이면 세트 수(1:0, 비기면 0:0) 대신 그 세트 점수 -->
    <p v-if="setResults.length" class="order-2 text-[4rem] font-semibold leading-none tracking-[-0.05em] tabular-nums" :aria-label="`${bigScore.label} ${bigScore.left} 대 ${bigScore.right}`">
      <UiRollNumber :value="bigScore.left" :class="sides[0].won || !winnerIdx ? 'text-fg' : 'text-fg-subtle'" /><span class="text-fg-subtle mx-1.5">:</span><UiRollNumber :value="bigScore.right" :delay="140" :class="sides[1].won || !winnerIdx ? 'text-fg' : 'text-fg-subtle'" />
    </p>
    <p v-else class="order-2 t-mono">vs</p>
  </div>

  <!-- 세트별 점수: 표로 -->
  <!-- 세트 점수: 상자 없이 줄만 -->
  <div v-if="setResults.length > 1" class="mt-10 border-y border-line divide-y divide-line">
    <div class="grid grid-cols-[3rem_1fr_auto_1fr] items-center px-1 h-10 t-micro">
      <span>세트</span>
      <span class="text-right truncate">{{ sides[0].user.nickname }}<UiAiBadge v-if="sides[0].user.isBot" /></span>
      <span class="w-6"></span>
      <span class="truncate">{{ sides[1].user.nickname }}<UiAiBadge v-if="sides[1].user.isBot" /></span>
    </div>
    <div v-for="s in setResults" :key="s.setIdx" class="grid grid-cols-[3rem_1fr_auto_1fr] items-center px-1 h-12 tabular-nums">
      <span class="text-fg-subtle text-sm">{{ s.setIdx }}</span>
      <span class="text-right text-lg" :class="setLeft(s) >= setRight(s) ? 'text-fg' : 'text-fg-subtle'">{{ setLeft(s) }}</span>
      <span class="w-6 text-center text-fg-subtle">:</span>
      <span class="text-lg" :class="setRight(s) >= setLeft(s) ? 'text-fg' : 'text-fg-subtle'">{{ setRight(s) }}</span>
    </div>
  </div>
  <p v-else-if="!setResults.length" class="t-caption text-center mt-6">세트 점수 없이 승패만 기록한 경기예요</p>
</template>

<script setup lang="ts">
// 경기 결과의 1:1·팀 점수판: 두 선수, 큰 점수, 세트별 점수 (GameResultView에서 옮김)
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useRouter } from 'vue-router'
import { UiAiBadge, UiAvatar, UiIcon, UiRollNumber } from '../ui'

defineProps<{
  sides: any[]
  setResults: any[]
  winnerIdx: number
  bigScore: { label: string; left: number; right: number }
  setLeft: (s: any) => number
  setRight: (s: any) => number
}>()
const router = useRouter()
</script>
