<template>
  <div class="min-h-dvh flex flex-col bg-canvas text-fg pt-safe pb-safe">
    <!-- 셋 이상이 각자: 점수판 없이, 끝나면 등수나 점수를 낸다 -->
    <header class="flex items-center gap-1 px-2 h-14 flex-shrink-0">
      <UiIconButton icon="fas fa-chevron-left" label="뒤로" @click="emit('back')" />
      <h1 class="flex-1 min-w-0 truncate text-base font-semibold tracking-[-0.02em]">{{ game.rule?.ruleTitle }}</h1>
      <UiIconButton icon="fas fa-book-open" label="규칙 보기" @click="game.showRuleDetail = true" />
    </header>
    <main class="flex-1 px-4 pt-6 max-w-xl mx-auto w-full">
      <p class="t-caption">{{ game.sides?.length }}명이 각자 · 시작한 지 {{ elapsedTimeStr }}</p>
      <ul class="mt-4 bg-surface rounded-xl divide-y divide-line">
        <li v-for="s in game.sides" :key="s.key" class="flex items-center gap-3 px-4 py-3">
          <UiAvatar :src="s.members[0].profileUrl" :name="s.members[0].nickname" :user-id="s.members[0].id" size="sm" />
          <span class="text-sm text-fg truncate">{{ s.members[0].nickname }}</span>
        </li>
      </ul>
      <p class="t-caption mt-4">앱 밖에서 겨룬 뒤, 한 사람이 등수나 점수를 내요. 다른 사람 한 명이 확인하면 기록돼요.</p>
    </main>
    <footer class="px-4 pb-4 space-y-2 max-w-xl mx-auto w-full">
      <UiButton block size="lg" icon="fas fa-flag-checkered" @click="emit('result')">결과 내기</UiButton>
      <UiButton block variant="ghost" icon="fas fa-xmark" @click="emit('cancel')">경기 취소</UiButton>
    </footer>
    <MatchModal v-if="game.showRuleDetail" :rule="game.rule" @close="game.showRuleDetail = false" />
  </div>
</template>

<script setup lang="ts">
// 셋 이상이 각자 하는 경기의 점수판 자리 (GamePlayView에서 옮김). 규칙 보기는 경기(reactive)의 showRuleDetail을 그대로 쓴다
import MatchModal from '../MatchModal.vue'
import { UiAvatar, UiButton, UiIconButton } from '../ui'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
defineProps<{ game: any; elapsedTimeStr: string }>()
const emit = defineEmits<{ back: []; result: []; cancel: [] }>()
</script>
