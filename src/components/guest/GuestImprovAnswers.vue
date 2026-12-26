<template>
  <UiCard v-for="(s, i) in shown" :key="s.id" class="mt-3">
    <p class="t-micro">{{ s.who }}</p>
    <p class="t-caption mt-1 break-keep">“{{ s.line }}”</p>
    <p class="t-body mt-2 break-keep">나: {{ said[i] || '(대답 없음)' }}</p>
    <p v-if="reactions[i]" class="t-caption mt-1 break-keep">→ {{ reactions[i] }}</p>
    <!-- 도전장: 친구의 답을 나란히 (놀림 거리가 바로 이것, 걷기 P4) -->
    <p v-if="friendSaid.length" class="t-body mt-3 pt-3 border-t border-line break-keep text-fg-muted">친구: {{ friendSaid[i] || '(대답 없음)' }}</p>
  </UiCard>
</template>

<script setup lang="ts">
// 임기응변 결과의 상황마다 내 대답과 인물 반응 (GuestPlayView에서 옮김)
import type { ImprovShown } from '@/utils/improv'
import { UiCard } from '../ui'

defineProps<{ shown: ImprovShown[]; said: string[]; reactions: string[]; friendSaid: string[] }>()
</script>
