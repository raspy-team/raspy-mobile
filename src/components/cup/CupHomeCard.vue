<template>
  <!-- 홈 맨 위: 열렸거나 곧 열릴 대회가 있을 때만 (12/21) -->
  <RouterLink v-if="event" to="/cup" class="flex items-center gap-3 rounded-xl bg-surface px-4 py-3 mb-4 active:bg-surface-2">
    <UiIcon name="stopwatch" class="text-signal-fg" aria-hidden="true" />
    <span class="flex-1 min-w-0">
      <span class="block t-label truncate">{{ event.title }}</span>
      <span class="block t-micro mt-0.5 truncate">{{ line }}</span>
    </span>
    <UiIcon name="chevron-right" class="text-fg-subtle" aria-hidden="true" />
  </RouterLink>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { GET } from '@/api/client'
import type { components } from '@/api/schema'
import { whenText } from '@/utils/cup'
import { UiIcon } from '../ui'

type Cup = components['schemas']['CupResponse']
const cup = ref<Cup | null>(null)
const event = computed(() => (cup.value?.event && cup.value.event.state !== 'ENDED' ? cup.value.event : null))
const line = computed(() => {
  const e = event.value
  if (!e) return ''
  const when = e.state === 'SOON' ? `${whenText(e.startsAt)} 시작` : cup.value?.me?.rank ? `지금 ${cup.value.me.rank}위 · 오늘 ${cup.value.me.triesLeft}번 남음` : `${whenText(e.endsAt)}까지`
  return [e.prize, when].filter(Boolean).join(' · ')
})
onMounted(async () => {
  try {
    cup.value = (await GET('/api/cup', { quiet: true })).data
  } catch {
    cup.value = null // 못 불러오면 그리지 않는다
  }
})
</script>
