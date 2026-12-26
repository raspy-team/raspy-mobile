<template>
  <!-- 처음 해 보는 게임: 회색 한 줄 + 버튼뿐이라 화면의 80%가 비었다 (11/14 전수 평가). 임기응변 첫 화면처럼 얼굴·큰 한마디·어떻게 하나 -->
  <UiCard v-if="!played && !joinedFrom && gameKey !== 'improv'" class="py-8 text-center">
    <MatchMascot who="match" mood="wow" :size="72" class="mx-auto mb-3" />
    <p class="t-title break-keep">{{ PITCH[gameKey]?.title ?? game.title }}</p>
    <p class="t-body text-fg-muted mt-2 break-keep">{{ game.summary }}</p>
    <ol v-if="PITCH[gameKey]" class="mt-6 space-y-3 text-left">
      <li v-for="(step, i) in PITCH[gameKey].steps" :key="i" class="flex items-start gap-3">
        <span class="flex-shrink-0 w-6 h-6 rounded-full bg-surface-2 t-micro !text-fg flex items-center justify-center tabular-nums">{{ i + 1 }}</span>
        <span class="t-body break-keep">{{ step }}</span>
      </li>
    </ol>
  </UiCard>
  <UiCard v-else>
    <p class="t-caption">{{ game.summary }}</p>
    <!-- 안 해 본 게임의 1500·0승 0패는 정보가 아니다. 첫 판을 권한다 (11/3) -->
    <!-- 준비 중인 게임에는 첫 판을 권하지 않는다 (바로 밑의 '준비 중인 게임이에요'와 어긋났다) -->
    <!-- 임기응변은 등급 하나로 말한다: 1500·0승 0패·49점이 '6등급 남았어요' 바로 밑에서 서로 어긋났다 (11/13 실제 기기 한 바퀴) -->
    <div v-if="played && gameKey !== 'improv'" class="grid gap-2 mt-4 text-center" :class="(game.recordable ? game.myBest != null : game.myDraws > 0) ? 'grid-cols-3' : 'grid-cols-2'">
      <span>
        <span class="block t-title tabular-nums">{{ game.myRatingGamesLeft ? `${game.myRatingGamesLeft}판 후` : game.myRating }}</span>
        <span class="block t-micro">{{ game.myRatingGamesLeft ? '실력 점수 공개' : '실력 점수' }}</span>
      </span>
      <span>
        <span class="block t-title tabular-nums">{{ game.myWins }}<span class="t-caption">승</span> {{ game.myLosses }}<span class="t-caption">패</span></span>
        <span class="block t-micro">전적</span>
      </span>
      <span v-if="game.recordable && game.myBest != null">
        <!-- 단위를 붙인다 ('44 최고 기록'은 무엇이 44인지 몰랐다, 걷기 2) -->
        <span class="block t-title tabular-nums">{{ game.myBest }}<span class="t-caption">{{ game.scoreUnit }}</span></span>
        <span class="block t-micro">최고 기록</span>
      </span>
      <!-- 0이면 칸을 두지 않는다 (quality-rules R-6) -->
      <span v-else-if="!game.recordable && game.myDraws > 0">
        <span class="block t-title tabular-nums">{{ game.myDraws }}</span>
        <span class="block t-micro">무승부</span>
      </span>
    </div>
    <!-- 앱 안에서만 통하는 말은 처음 몇 판 동안 풀어 준다 (quality-rules K-6) -->
    <p v-if="played && gameKey !== 'improv' && (game.myWins || 0) + (game.myLosses || 0) + (game.myDraws || 0) <= 3" class="t-micro text-center mt-3">실력 점수는 이기면 오르고 지면 내려요. 1500에서 시작해요</p>
    <!-- '전적·실력 점수는 사람과 한 판만 세요' 규칙 설명은 첫 화면에서 뺐다 (목적 판정 11/11 부분 2 다시 훑기) -->
  </UiCard>
</template>

<script setup lang="ts">
// 게임 첫 화면 위 카드: 처음이면 어떻게 하나, 해 봤으면 내 실력 점수·전적 (12/26 AppGameView에서 옮김)
import type { AppGame } from '@/composables/useAppGame'
import { PITCH } from '@/utils/appGameText'
import MatchMascot from '../mascot/MatchMascot.vue'
import { UiCard } from '../ui'

defineProps<{
  gameKey: string
  game: AppGame
  played: boolean
  joinedFrom: unknown
}>()
</script>
