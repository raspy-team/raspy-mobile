<template>
  <!-- 경기 기록 -->
  <UiSheet :model-value="modelValue" title="경기 기록" @update:model-value="(v: boolean) => emit('update:modelValue', v)">
    <UiEmptyState v-if="!logs.length" mascot="match" title="아직 기록이 없어요" />
    <ol v-else class="space-y-1">
      <li v-for="(log, i) in logs" :key="i" class="flex gap-3 py-2 border-b border-line last:border-0 text-sm">
        <span class="t-micro tabular-nums w-12 flex-shrink-0 pt-0.5">{{ log.elapsed }}</span>
        <span class="text-fg">{{ log.message }}</span>
      </li>
    </ol>
  </UiSheet>
</template>

<script setup lang="ts">
// 점수판의 경기 기록 시트: 누가 언제 점수를 냈는지 (GamePlayView에서 옮김)
import { UiEmptyState, UiSheet } from '../ui'

defineProps<{ modelValue: boolean; logs: { elapsed: string; message: string }[] }>()
const emit = defineEmits<{ 'update:modelValue': [v: boolean] }>()
</script>
