<template>
  <!-- 끝난 판은 소식 카드와 같은 그림·링크로 보낸다 (11/4 밤샘: 이기고 스토리에 올릴 길이 소식 탭에만 있었다) -->
  <!-- 임기응변은 한마디(등급·인물 반응)를 위 카드와 상황 카드에 나눠 보여 주므로 따로 두지 않는다 (등급이 두 번 보였다) -->
  <UiCard v-if="sayOnly(result.myFeedback) && result.status !== 'AWAITING_RESULT' && gameKey !== 'improv'" class="mt-3">
    <p class="t-micro">{{ isHero ? '싸움 중계' : gameKey === 'ghosted' ? (sayOnly(result.myFeedback).startsWith('(') ? '그 사람의 반응' : '그 사람의 답장') : gameKey === 'trial' ? '판결' : game?.judge === 'AI' ? `${judgeName} 한마디` : gameKey === 'daily-literacy' ? '오늘의 답' : '한마디' }}</p>
    <!-- 싸움 중계는 한 문장씩 차례로 나온다 -->
    <p v-if="isHero" class="t-body mt-1 break-keep"><span v-for="(line, i) in fightLines(result.myFeedback)" :key="i" class="block feel-rise" :class="i ? 'mt-1.5' : ''" :style="{ animationDelay: `${0.3 + i * 0.7}s` }">{{ line }}</span></p>
    <p v-else class="t-body mt-1 whitespace-pre-line break-keep">{{ sayOnly(result.myFeedback) }}</p>
  </UiCard>
  <!-- 하루 퍼즐은 결과를 칸으로 공유한다 (답은 가리고) -->
  <template v-if="isVote && (result.myAnswer || result.opponentAnswer)">
    <UiCard v-if="result.myAnswer" class="mt-3">
      <p class="t-micro">내 문장</p>
      <p class="t-body mt-1 whitespace-pre-line break-keep">{{ result.myAnswer }}</p>
    </UiCard>
    <UiCard v-if="result.opponentAnswer" class="mt-3">
      <p class="t-micro">상대 문장</p>
      <p class="t-body mt-1 whitespace-pre-line break-keep">{{ result.opponentAnswer }}</p>
    </UiCard>
  </template>
  <!-- 임기응변 등급: 상황마다 내 대답과 상대 대답 -->
  <template v-if="gameKey === 'improv' && result.myAnswer">
    <UiCard v-for="(s, i) in improvSituations(result.problem)" :key="s.id" class="mt-3">
      <p class="t-micro">{{ s.who }}</p>
      <p class="t-caption mt-1 break-keep">“{{ s.line }}”</p>
      <p class="t-body mt-2 break-keep">나: {{ improvAnswers(result.myAnswer)[i] || '(대답 없음)' }}</p>
      <p v-if="improvResult?.reactions[i]" class="t-caption mt-1 break-keep">→ {{ improvResult.reactions[i] }}</p>
      <p v-if="result.opponentAnswer" class="t-caption mt-1 break-keep">{{ who(result.opponent) }}: {{ improvAnswers(result.opponentAnswer)[i] || '(대답 없음)' }}</p>
    </UiCard>
  </template>
  <!-- 말싸움: 주고받은 말 -->
  <template v-else-if="gameKey === 'debate' || gameKey === 'ghosted' || gameKey === 'trial'">
    <!-- 읽씹 탈출·재판: 무엇을 보고 한 말인지 먼저 (그 전 대화 · 법정 기록) -->
    <UiCard v-if="gameKey !== 'debate' && result.problem" class="mt-3">
      <p class="t-micro">{{ gameKey === 'trial' ? '법정 기록' : '그 전 대화' }}</p>
      <p class="t-caption mt-1 whitespace-pre-line break-keep">{{ result.problem }}</p>
    </UiCard>
    <UiCard v-if="result.myAnswer" class="mt-3">
      <p class="t-micro">내 {{ TALK_NAME[gameKey] }}</p>
      <!-- 줄글 덩어리("AI: … 나: …" 열 줄) 대신 판에서 본 말풍선 그대로 (quality-rules L-6) -->
      <ol class="mt-2 space-y-2">
        <li v-for="(l, i) in talkLines(result.myAnswer)" :key="i" class="flex" :class="l.self ? 'justify-end' : 'justify-start'">
          <p v-if="l.text === '(읽음)'" class="t-micro w-full text-right pr-1">읽음</p>
          <p v-else class="bubble" :class="l.self ? 'bubble-mine' : 'bubble-theirs'">{{ l.text }}</p>
        </li>
      </ol>
    </UiCard>
    <UiCard v-if="result.opponentAnswer" class="mt-3">
      <p class="t-micro">{{ who(result.opponent) }}님의 {{ TALK_NAME[gameKey] || '말싸움' }} · {{ opponentImprov ? `${opponentImprov.grade}등급` : `${result.opponentScore}${game?.scoreUnit}` }}</p>
      <ol class="mt-2 space-y-2">
        <li v-for="(l, i) in talkLines(result.opponentAnswer)" :key="i" class="flex" :class="l.self ? 'justify-end' : 'justify-start'">
          <p v-if="l.text === '(읽음)'" class="t-micro w-full text-right pr-1">읽음</p>
          <p v-else class="bubble" :class="l.self ? '!bg-surface-3 text-fg rounded-br-md' : 'bubble-theirs'">{{ l.text }}</p>
        </li>
      </ol>
      <p v-if="sayOnly(result.opponentFeedback)" class="t-caption mt-3">{{ judgeName }}: {{ sayOnly(result.opponentFeedback) }}</p>
    </UiCard>
  </template>
  <template v-else-if="gameKey === 'recipe'">
    <UiCard v-if="result.myAnswer" class="mt-3">
      <p class="t-micro">내 요리</p>
      <p class="t-heading mt-1">{{ dish(result.myAnswer).name }}</p>
      <p class="t-caption mt-1 whitespace-pre-line break-keep">{{ dish(result.myAnswer).steps }}</p>
    </UiCard>
    <UiCard v-if="result.opponentAnswer" class="mt-3">
      <p class="t-micro">{{ who(result.opponent) }}님의 요리 · {{ opponentImprov ? `${opponentImprov.grade}등급` : `${result.opponentScore}${game?.scoreUnit}` }}</p>
      <p class="t-heading mt-1">{{ dish(result.opponentAnswer).name }}</p>
      <p class="t-caption mt-1 whitespace-pre-line break-keep">{{ dish(result.opponentAnswer).steps }}</p>
      <p v-if="sayOnly(result.opponentFeedback)" class="t-caption mt-2">AI 셰프: {{ sayOnly(result.opponentFeedback) }}</p>
    </UiCard>
  </template>
  <!-- AI가 심사하는 글 게임(AI 재판·전투력 측정·AI 삼행시): 무엇에 대해 뭐라고 썼는지가 결과에 없었다 (11/14: 점수와 심사평만 있어 무엇이 웃겼는지 알 수 없었다) -->
  <template v-else-if="WRITING[gameKey] && !isVote">
    <UiCard v-if="result.myAnswer" class="mt-3">
      <p class="t-micro break-keep whitespace-pre-line">{{ isHero ? `내 히어로 · 싸움터 ${result.problem}` : result.problem }}</p>
      <p class="t-body mt-2 whitespace-pre-line break-keep">{{ result.myAnswer }}</p>
    </UiCard>
    <UiCard v-if="result.opponentAnswer" class="mt-3">
      <p class="t-micro">{{ isHero ? `${who(result.opponent)}님의 히어로` : `${who(result.opponent)}님 · ${result.opponentScore}${game?.scoreUnit}` }}</p>
      <p class="t-body mt-2 whitespace-pre-line break-keep">{{ result.opponentAnswer }}</p>
      <p v-if="!isHero && result.opponentFeedback" class="t-caption mt-2">{{ judgeName }}: {{ result.opponentFeedback }}</p>
    </UiCard>
  </template>
</template>

<script setup lang="ts">
// 끝낸 판의 한마디와 주고받은 답: 상황·말싸움·요리·글 (12/26 AppGameView에서 옮김)
import type { AppGame, Duel } from '@/composables/useAppGame'
import { improvFeedback, improvAnswers, improvSituations } from '@/utils/improv'
import { TALK_NAME, WRITING, dish, fightLines, sayOnly, talkLines } from '@/utils/appGameText'
import { who } from '@/utils/format'
import { UiCard } from '../ui'

type Improv = ReturnType<typeof improvFeedback>
defineProps<{
  gameKey: string
  game: AppGame | null
  result: Duel
  improvResult: Improv
  opponentImprov: Improv
  isVote: boolean
  isHero: boolean
  judgeName: string
}>()
</script>
