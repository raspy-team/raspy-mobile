<template>
  <!-- 경기 3시간 안에 빠지기: 이유를 고르면 상대에게 보이고, 이유 없이 빠지면 노쇼로 기록된다 (11/5 사용자 결정) -->
  <UiSheet :model-value="!!game" title="왜 빠지나요?" @update:model-value="emit('close')">
    <p class="t-caption mb-4">경기가 곧이라 상대가 이미 움직이고 있을 수 있어요. 이유를 고르면 상대에게 함께 알려요. 이유 없이 빠지면 노쇼로 기록돼요.</p>
    <div class="flex flex-wrap gap-2">
      <UiChip v-for="r in LATE_REASONS" :key="r" :selected="leaveReason === r" @click="leaveReason = r">{{ r }}</UiChip>
    </div>
    <UiInput v-if="leaveReason === '기타'" v-model="leaveOther" class="mt-3" :maxlength="100" placeholder="이유를 짧게 적어 주세요" />
    <UiButton block size="lg" class="mt-5" :disabled="!lateReasonText" @click="emit('leave', lateReasonText)">이유를 알리고 빠지기</UiButton>
    <UiButton block variant="ghost" class="mt-2 !text-danger-fg" @click="leaveWithoutReason">이유 없이 빠지기 (노쇼로 기록)</UiButton>
  </UiSheet>
</template>

<script setup lang="ts">
// 경기 3시간 안에 빠질 때 이유 고르기 (GameView에서 옮김). 빠지기는 화면이 한다
import { ref, computed, watch } from 'vue'
import { UiButton, UiChip, UiInput, UiSheet } from '../ui'
import { confirmDialog } from '../../composables/useConfirm'
import type { MyGame } from '../../utils/myGame'

const props = defineProps<{ game: MyGame | null }>()
const emit = defineEmits<{ close: []; leave: [reason: string] }>()

const LATE_REASONS = ['아파요', '급한 일이 생겼어요', '날씨가 안 좋아요', '기타']
const leaveReason = ref('')
const leaveOther = ref('')
const lateReasonText = computed(() => (leaveReason.value === '기타' ? leaveOther.value.trim() : leaveReason.value))
// 열 때마다 이유를 비운다
watch(() => props.game, (g) => {
  if (!g) return
  leaveReason.value = ''
  leaveOther.value = ''
})

// 확인 없이 바로 빠지고 노쇼로 기록됐다: 한 번 묻는다 (경로 전부 훑기 4)
async function leaveWithoutReason() {
  if (!(await confirmDialog({ title: '이유 없이 빠질까요?', message: '노쇼로 기록되고 신뢰 온도가 내려가요', confirmText: '빠지기', danger: true }))) return
  emit('leave', '')
}
</script>
