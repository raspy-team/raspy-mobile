<template>
  <UiCard v-if="tasteState !== 'skipped' && (tasteCandidates.length || tasteState === 'done')">
    <!-- 눈치 한 판: 내 취향이 다음 사람의 정답이 된다 (건너뛸 수 있다) -->
    <template v-if="tasteState === 'done'">
      <p class="t-title">고마워요. 다음 사람의 정답이 돼요</p>
      <ul class="mt-3 space-y-2">
        <li v-for="t in tasteResults" :key="t.id" class="t-body">
          <span class="text-fg-muted">{{ itemOf(t.id)?.q }}</span> · {{ choiceLabel(t.id, t.choice) }}
          <!-- 표가 적으면 '100%(1명 중)' 대신 AI 추정 비율이라고 밝힌다 (docs/ai-residents.md 6) -->
          <span v-if="t.byAi" class="block t-caption">같은 답 <b class="text-fg">{{ t.sameRate }}%</b> · AI 추정</span>
          <span v-else class="block t-caption">나와 같은 답을 고른 사람 <b class="text-fg">{{ t.sameRate }}%</b> ({{ t.people }}명 중)</span>
        </li>
      </ul>
      <p v-if="tasteResults.some((t) => t.byAi)" class="t-micro mt-3">AI 추정은 사람이 {{ tasteResults[0]?.minVotes ?? 5 }}명 모이면 실제 비율로 바뀌어요</p>
    </template>
    <template v-else>
      <p class="t-title">다음 사람의 정답이 돼요</p>
      <!-- '당신'은 이 앱에서 이곳만 썼다. 왜 고르는지 한 줄 더 (경로 3 훑기) -->
      <p class="t-caption mt-1 break-keep">내 취향으로 3개만 골라 주세요. 다음에 푸는 사람의 정답이 돼요</p>
      <ul class="mt-3 space-y-3">
        <li v-for="it in tasteCandidates" :key="it.id">
          <p class="t-caption">{{ it.q }}</p>
          <div class="grid grid-cols-2 gap-2 mt-1">
            <UiButton
              v-for="side in (['a', 'b'] as const)"
              :key="side"
              :variant="tastes[it.id] === side ? 'primary' : 'secondary'"
              :aria-pressed="tastes[it.id] === side"
              :disabled="!tastes[it.id] && pickedCount >= 3"
              @click="toggleTaste(it.id, side)"
            >
              {{ it[side] }}
            </UiButton>
          </div>
        </li>
      </ul>
      <div class="flex gap-2 mt-4">
        <UiButton class="flex-1" :disabled="!pickedCount" :loading="tasteState === 'sending'" @click="sendTastes">
          {{ pickedCount ? `${pickedCount}개 내기` : '골라 주세요' }}
        </UiButton>
        <UiButton variant="ghost" @click="skipTastes">건너뛰기</UiButton>
      </div>
    </template>
  </UiCard>
</template>

<script setup lang="ts">
// 눈치 한 판: 내 취향 (3개까지, 건너뛸 수 있다). GuestPlayView에서 옮김. 판이 바뀌면 돌아보기(review)가 비며 이 칸도 새로 그려진다
import { ref, computed } from 'vue'
import { POST } from '@/api/client'
import type { components } from '@/api/schema'
import { getVisitorId } from '@/utils/visit'
import { track } from '@/utils/trackLog'
import { errorMessage } from '@/utils/errorMessage'
import { useToast } from '../../composables/useToast'
import { UiButton, UiCard } from '../ui'

type Schemas = components['schemas']
const props = defineProps<{ review: Schemas['Review'] }>()
const { showToast } = useToast()

const tastes = ref<Record<string, 'a' | 'b'>>({})
const tasteState = ref<'' | 'sending' | 'done' | 'skipped'>('')
const tasteResults = ref<Schemas['TasteResult'][]>([])
const pickedCount = computed(() => Object.keys(tastes.value).length)
const tasteCandidates = computed(() => (props.review.items ?? []).filter((it) => !it.myTaste))
const itemOf = (id: string) => props.review.items.find((it) => it.id === id)
const choiceLabel = (id: string, c: string) => (c === 'a' ? itemOf(id)?.a : itemOf(id)?.b)

function toggleTaste(id: string, side: 'a' | 'b') {
  const next = { ...tastes.value }
  if (next[id] === side) delete next[id]
  else if (next[id] || pickedCount.value < 3) next[id] = side
  tastes.value = next
  track('taste_pick', { gameKey: 'nunchi', value: `${id}:${next[id] ?? '-'}` })
}

async function sendTastes() {
  const visitorId = getVisitorId()
  if (!visitorId || !pickedCount.value) return
  tasteState.value = 'sending'
  try {
    const picks = Object.entries(tastes.value).map(([id, choice]) => ({ id, choice }))
    tasteResults.value = (await POST('/api/nunchi/tastes', { body: { visitorId, picks } })).data
    tasteState.value = 'done'
    track('taste_submit', { gameKey: 'nunchi', step: picks.length, value: picks.map((p) => `${p.id}:${p.choice}`).join(',') })
  } catch (e) {
    tasteState.value = ''
    showToast(errorMessage(e, '보내지 못했어요'))
  }
}

function skipTastes() {
  tasteState.value = 'skipped'
  track('taste_skip', { gameKey: 'nunchi', step: pickedCount.value })
}
</script>
