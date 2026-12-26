<template>
  <section v-if="peerVoting" class="mt-8">
    <p class="t-heading text-center">누가 제일 잘했나요?</p>
    <p class="t-caption text-center mt-1">{{ peerVotes }}/{{ sideCount }}명이 뽑았어요. 모두 뽑거나 24시간이 지나면 표가 많은 순서로 등수가 정해져요.</p>
    <ul class="mt-4 rounded-xl bg-surface divide-y divide-line">
      <li v-for="r in ranking" :key="r.id" class="flex items-center gap-3 px-4 h-14">
        <UiAvatar :src="r.profileUrl" :name="r.nickname" :user-id="r.id" size="sm" />
        <span class="flex-1 text-sm truncate">{{ r.nickname }}<span v-if="r.id === currentUserId" class="text-fg-subtle"> (나)</span></span>
        <UiBadge v-if="myPeerVote === r.id" tone="primary">뽑음</UiBadge>
        <UiButton v-else-if="isParticipant && !myPeerVote && r.id !== currentUserId" size="sm" variant="tonal" :loading="voting === r.id" @click="emit('vote', r.id)">뽑기</UiButton>
      </li>
    </ul>
  </section>

  <!-- 셋 이상이 각자: 등수 표 -->
  <ol v-else-if="format === 'FREE_FOR_ALL'" class="mt-10 rounded-xl bg-surface divide-y divide-line">
    <li v-for="r in ranking" :key="r.id" class="flex items-center gap-3 px-4 h-14">
      <span class="t-mono w-8 text-fg" :class="r.place === 1 ? 'font-bold' : 'text-fg-subtle'">{{ r.place }}등</span>
      <button type="button" class="flex items-center gap-3 min-w-0 flex-1 text-left" @click="router.push('/profile/' + r.id)">
        <UiAvatar :src="r.profileUrl" :name="r.nickname" :user-id="r.id" size="sm" />
        <span class="text-sm truncate" :class="r.place === 1 ? 'text-fg font-medium' : 'text-fg-muted'">{{ r.nickname }}<UiAiBadge v-if="r.isBot" /><span v-if="r.id === currentUserId" class="text-fg-subtle"> (나)</span></span>
      </button>
      <span v-if="!placesEntered" class="font-mono tabular-nums text-fg-muted">{{ r.points }}</span>
    </li>
  </ol>
</template>

<script setup lang="ts">
// 경기 결과의 등수 목록: 참가자 투표 중이면 뽑기, 셋 이상이 각자면 등수 표 (GameResultView에서 옮김)
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useRouter } from 'vue-router'
import { UiAiBadge, UiAvatar, UiBadge, UiButton } from '../ui'

defineProps<{
  peerVoting: boolean
  format: string
  ranking: any[]
  currentUserId: any
  peerVotes: number
  sideCount: number
  myPeerVote: any
  isParticipant: boolean
  voting: any
  placesEntered: boolean
}>()
const emit = defineEmits<{ vote: [id: number] }>()
const router = useRouter()
</script>
