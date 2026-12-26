<template>
  <UiSection title="문제마다">
    <!-- 눈치 한 판: 문제마다 정답과 몇 명 기준 -->
    <!-- 표가 적은 문제의 'AI 추정'은 여기 한 번만 (줄마다 열 번 되풀이되면 읽기 힘들었다) -->
    <p v-if="aiCount" class="t-caption mb-3">{{ aiCount === review.items.length ? '아직 표가 적어 정답은 AI 추정이에요' : `${aiCount}문제는 아직 표가 적어 AI 추정이에요` }}. 사람이 {{ review.items[0]?.minVotes ?? 5 }}명 모이면 실제 취향으로 바뀌어요</p>
    <ul class="space-y-2">
      <li v-for="it in review.items" :key="it.id">
        <UiCard>
          <!-- 맞음·틀림은 그림 글자 대신 아이콘 + 읽어 주는 말. 틀림을 빨강으로 칠하지 않는다 (ui/README: 패배는 흐린 글자) -->
          <p class="t-body text-fg break-keep flex items-start gap-1.5">
            <UiIcon :name="it.correct ? 'check' : 'xmark'" class="mt-1 flex-shrink-0" :class="it.correct ? 'text-signal-fg' : 'text-fg-subtle'" aria-hidden="true" />
            <span><span class="sr-only">{{ it.correct ? '맞힘: ' : '틀림: ' }}</span>{{ it.q }}</span>
          </p>
          <p class="t-caption mt-1">
            <!-- 비율은 정답 쪽 것만: '정답 집 · 노래방 35%'처럼 다른 보기의 비율이 붙으면 무엇이 몇 %인지 헷갈렸다 (first10 검토) -->
            정답 <b class="text-fg">{{ answerLabel(it) }}</b>
            <template v-if="it.percentA != null && it.answer !== 'tie'"> · {{ it.answer === 'a' ? it.percentA : 100 - it.percentA }}%</template>
            · {{ it.byFirst ? 'AI 추정' : `${it.people}명 기준` }}
          </p>
          <p class="t-micro mt-0.5">내 답: {{ it.mine === 'a' ? it.a : it.mine === 'b' ? it.b : '시간 안에 못 골랐어요' }}</p>
        </UiCard>
      </li>
    </ul>
  </UiSection>
</template>

<script setup lang="ts">
// 가입 없이 한 눈치 한 판의 돌아보기 (GuestPlayView에서 옮김)
import { computed } from 'vue'
import type { components } from '@/api/schema'
import { UiCard, UiIcon, UiSection } from '../ui'

type ReviewItem = components['schemas']['ReviewItem']
const props = defineProps<{ review: components['schemas']['Review'] }>()
const aiCount = computed(() => props.review.items.filter((it) => it.byFirst).length)
const answerLabel = (it: ReviewItem) => (it.answer === 'tie' ? '반반 (둘 다 정답)' : it.answer === 'a' ? it.a : it.b)
</script>
