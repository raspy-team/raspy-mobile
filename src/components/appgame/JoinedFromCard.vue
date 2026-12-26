<template>
  <UiCard class="mb-3">
    <p class="t-title">방금 판 <span class="hl">{{ joinedFrom.grade }}등급</span>이 내 기록에 남았어요</p>
    <!-- 5등급부터는 '남았다'가 박혔다로 들린다: 기록엔 가장 좋은 판만 남는다는 사실을 함께 (11/11 감정과 체면) -->
    <!-- 친구의 도전장으로 왔으면 그 친구와 승패가 났다 (11/13: '모르는 사람과 1:1'이라고 했다) -->
    <template v-if="joinedFrom.vs">
      <p class="t-body text-fg mt-1">{{ joinedFrom.vs.name }}님과의 승부: <strong>{{ joinedFrom.vs.result === 'WIN' ? '이겼어요' : joinedFrom.vs.result === 'LOSE' ? '졌어요' : '비겼어요' }}</strong> · {{ joinedFrom.vs.name }}님에게도 알렸어요</p>
      <UiButton size="sm" variant="secondary" class="mt-3" :to="`/play/improv?duel=${joinedFrom.vs.gameId}`">결과 보기</UiButton>
    </template>
    <p v-else-if="versusCount" class="t-body text-fg mt-1">친구와의 승부는 바로 아래에 있어요</p>
    <p v-else class="t-caption mt-1">{{ Number(joinedFrom.grade) > 4 ? '기록엔 가장 좋은 등급만 남아요. ' : '' }}이제 같은 상황을 푼 모르는 사람과 1:1로 승패를 내요</p>
  </UiCard>
</template>

<script setup lang="ts">
// 가입 전 한 판을 하고 막 가입한 사람에게: 그 판이 어디 갔는지 (12/26 AppGameView에서 옮김)
import type { JoinedFrom } from '@/composables/useJoinedFrom'
import { UiButton, UiCard } from '../ui'

defineProps<{ joinedFrom: JoinedFrom; versusCount: number }>()
</script>
