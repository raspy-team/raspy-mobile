<template>
  <UiCard class="text-center py-8">
    <template v-if="result.status === 'COMPLETED'">
      <!-- 진 순간에도 얼굴이 곁에 있다. 표정만 담담하게 -->
      <!-- 이긴 순간은 이 앱에서 가장 큰 순간이다: 얼굴 둘레로 볼트 불꽃이 튀고, 글자가 올라오며 형광이 그어진다 (만나서 한 경기의 결과와 같은 틀, quality-rules J-1) -->
      <VerdictFace :win="result.result === 'WIN'" :mood="result.result === 'DRAW' ? 'smile' : ''" :tier="wonSeats.length ? 3 : 1" class="mb-3" />
      <p class="t-display feel-rise"><span :class="result.result === 'WIN' ? 'hl hl-draw' : ''">{{ VERDICT[result.result || 'DRAW'] }}</span></p>
      <p class="t-caption mt-2">
        <router-link v-if="result.opponent" :to="`/profile/${result.opponent.userId}`" class="underline underline-offset-2">{{ who(result.opponent) }}</router-link>님과 경기
      </p>
      <!-- 이겨서 든 자리는 그 자리에서 말한다 (quality-rules G4-3: 만나서 한 경기의 '새 챔피언이 됐어요'가 앱 게임 결과에는 없었다) -->
      <p v-if="result.result === 'WIN' && wonSeats.length" class="t-label !text-signal-fg mt-3 flex items-center justify-center gap-1.5 feel-rise feel-rise-2">
        <UiIcon name="crown" aria-hidden="true" />{{ wonSeats.join(' · ') }} 챔피언이에요
      </p>
      <p v-if="NEXT_ROUND[result.result || '']" class="t-body mt-3">{{ NEXT_ROUND[result.result || ''] }}</p>
      <!-- 임기응변: '다음 판에서 갚아요'의 그 사람과 다시 붙는 길 (신뢰 사다리 ?to=: 한 판 하면 그 사람에게 같은 상황으로 도전장이 간다, 3-5 걷기 P6) -->
      <UiButton
        v-if="gameKey === 'improv' && result.opponent && !result.opponent.isBot"
        variant="secondary"
        class="mt-4"
        :to="{ path: '/play/improv', query: { to: result.opponent.userId, toName: result.opponent.nickname } }"
      >{{ result.opponent.nickname }}님과 다시 붙기</UiButton>
      <!-- 승패가 난 판에서도 친구를 부른다 (11/14: 이 화면에는 오른쪽 위 작은 공유 아이콘뿐이었다. 가장 굵은 길이 여기서 끊겼다) -->
      <div v-if="canChallenge" class="mt-3">
        <!-- 이 화면의 채운 버튼은 아래 '한 판 더' 하나 (quality-rules H-1) -->
        <UiButton variant="secondary" icon="share" :loading="challenging" @click="emit('send-challenge', result.gameId)">친구에게 한 판 붙자</UiButton>
        <p class="t-micro mt-2 break-keep">친구가 링크로 풀면 같은 상황으로 나와 1:1이 돼요</p>
      </div>
      <!-- 이긴 순간이 자랑하고 싶은 때다: 오른쪽 위 작은 아이콘 말고 이름 붙은 버튼으로 (quality-rules D-1) -->
      <div v-else-if="result.result === 'WIN' && game?.dailyLimit !== 1" class="mt-3">
        <UiButton variant="secondary" icon="share" :disabled="sharingResult" @click="emit('open-share', result.gameId)">공유하기</UiButton>
      </div>
      <!-- 임기응변: 승패도 등급으로 겨룬다. 큰 숫자가 점수라 기다릴 때(등급이 크게)와 잣대가 달랐다 (경로 10 리뷰 I5) -->
      <div v-if="improvResult && !improvResult.empty" class="flex items-center justify-center gap-6 mt-6 feel-rise feel-rise-2">
        <span>
          <span class="block t-title tabular-nums">{{ improvResult.grade }}등급</span>
          <span class="block t-micro">나 · {{ result.myScore ?? 0 }}점</span>
        </span>
        <span class="t-caption">:</span>
        <span>
          <span class="block t-title tabular-nums text-fg-muted">{{ opponentImprov ? `${opponentImprov.grade}등급` : `${result.opponentScore ?? 0}점` }}</span>
          <span class="flex items-center justify-center t-micro max-w-[8rem]"><OpponentName :player="result.opponent" /><span v-if="opponentImprov" class="shrink-0">&nbsp;· {{ result.opponentScore ?? 0 }}점</span></span>
        </span>
      </div>
      <!-- 히어로 대결은 점수가 없다: 승패와 아래 싸움 중계가 전부다 -->
      <div v-else-if="!isHero" class="flex items-center justify-center gap-6 mt-6 feel-rise feel-rise-2">
        <span>
          <UiRollNumber class="t-title tabular-nums" :value="result.myScore ?? 0" />
          <span class="block t-micro">나{{ isVote ? ' (표)' : '' }}</span>
        </span>
        <span class="t-caption">:</span>
        <span>
          <span class="block t-title tabular-nums text-fg-muted">{{ result.opponentScore ?? 0 }}</span>
          <span class="flex items-center justify-center t-micro max-w-[8rem]"><OpponentName :player="result.opponent" /><span v-if="isVote" class="shrink-0">&nbsp;(표)</span></span>
        </span>
      </div>
      <p v-if="improvGrade && !(improvResult && !improvResult.empty)" class="t-heading mt-4">{{ improvGrade }}</p>
      <p v-else-if="improvResult && !improvResult.empty" class="t-caption mt-3">100명 중 {{ improvResult.rank }}등</p>
      <!-- 끝난 판에도 왜 그 등급인지 (3-5 UI) -->
      <p v-if="improvResult?.weak" class="t-body mt-2 break-keep"><template v-if="improvResult.strong">잘한 것 <b>{{ improvResult.strong }}</b> · </template>아쉬운 것 <b>{{ improvResult.weak }}</b></p>
      <!-- 오른 것은 형광으로 또렷하게, 내린 것은 담담하게 (quality-rules G4-1). 소식 카드와 같은 꼴: 점수 + 변화 -->
      <p v-if="result.ratingGamesLeft" class="t-caption mt-4 feel-rise feel-rise-3">{{ ratingSoon(result.ratingGamesLeft) }}</p>
      <p v-else-if="result.ratingChange != null" class="t-mono mt-4 feel-rise feel-rise-3">
        실력 점수 <UiCountTo :from="(result.ratingAfter ?? 0) - result.ratingChange" :to="result.ratingAfter ?? 0" :delay="500" /> <span :class="result.ratingChange > 0 ? 'text-signal-fg font-semibold' : ''">{{ result.ratingChange >= 0 ? '+' : '' }}{{ result.ratingChange }}</span>
      </p>
      <!-- '처음 몇 판은 크게 움직여요' 숫자 설명은 뺐다 (목적 판정 11/11 부분 2 다시 훑기) -->
    </template>
    <template v-else-if="result.myJudging">
      <!-- 기다리는 동안 화면이 움직인다: AI가 채점하면 AI 캐릭터(비비)가 까딱인다. 사람이 확인하는 판(투표)은 도는 표시 (quality-rules G3-3·G7-2) -->
      <UiSpinner v-if="isVote" class="mx-auto" />
      <MatchMascot v-else who="bibi" mood="wow" :size="72" class="mx-auto wait-bob" aria-hidden="true" />
      <p class="t-heading mt-4">{{ isVote ? '문장을 확인하고 있어요' : gameKey === 'ghosted' ? '답장을 기다리고 있어요' : gameKey === 'power-level' ? '히어로를 확인하고 있어요' : `${judgeName}${josaIga(judgeName)} 채점하고 있어요` }}</p>
      <p class="t-caption mt-1">몇 초면 끝나요. 다른 화면으로 가도 끝나면 {{ NOTICE }}</p>
    </template>
    <!-- 스코어 맞히기: 둘 다 냈고 실제 경기가 끝나길 기다린다 -->
    <template v-else-if="result.status === 'AWAITING_RESULT'">
      <p class="t-title">경기 결과를 기다려요</p>
      <p class="t-caption mt-1">{{ kickoffLabel(fixtureOf(result.problem).kickoff) }} 경기가 끝나면 채점하고 {{ NOTICE }}</p>
      <p class="t-body mt-5">내 예상 <b class="tabular-nums">{{ predictionLine(result.problem, result.myAnswer) }}</b></p>
      <p v-if="result.opponentAnswer" class="t-caption mt-1">{{ who(result.opponent) }}님 예상 {{ predictionLine(result.problem, result.opponentAnswer) }}</p>
    </template>
    <template v-else-if="result.status === 'VOTING'">
      <p class="t-title">투표 중이에요</p>
      <p class="t-caption mt-1">{{ until(result.votingEndsAt) }}까지 사람들이 투표해요. 끝나면 {{ NOTICE }}</p>
      <UiButton size="sm" variant="secondary" icon="share" class="mt-4" @click="emit('share-vote', result.gameId)">투표 링크 공유</UiButton>
    </template>
    <template v-else-if="result.status === 'CANCELED'">
      <p class="t-title">{{ (result.myScore ?? 0) > 0 && !result.myFeedback?.includes('채점') ? '상대 없이 끝난 판이에요' : '취소된 경기예요' }}</p>
      <!-- 왜 취소됐는지 (경로 전부 훑기 2절): AI 채점이 막혔거나, 먼저 연 사람이 시간 안에 내지 않았다 -->
      <p class="t-caption mt-1 break-keep">{{ result.myFeedback?.includes('채점') ? 'AI 채점이 막혀 이 판은 기록에 남지 않아요' : (result.myScore ?? 0) > 0 ? `내가 받은 점수는 ${Math.round(result.myScore ?? 0)}${game?.scoreUnit ?? '점'}. 승패가 없어 등급과 실력 점수는 그대로예요` : '시간 안에 답이 나지 않아 이 판은 기록에 남지 않아요' }}</p>
    </template>
    <template v-else-if="gameKey === 'predict' && result.status === 'WAITING'">
      <p class="t-heading">내 예상 {{ predictionLine(result.problem, result.myAnswer) }}</p>
      <p class="t-caption mt-1">같은 경기를 맞힐 상대를 찾고 있어요. 경기가 끝나면 채점해요</p>
      <UiButton size="sm" variant="secondary" icon="share" class="mt-4" :loading="challenging" @click="emit('send-challenge', result.gameId)">친구에게 한 판 붙자</UiButton>
    </template>
    <template v-else-if="isVote">
      <p class="t-heading">{{ (result.myScore ?? 0) > 0 ? '문장이 올라갔어요' : '투표에 올리지 못했어요' }}</p>
      <!-- 못 올린 이유를 말한다 (경로 전부 훑기 2절): 서버 한마디 첫 줄, 없으면 흔한 이유 -->
      <p class="t-caption mt-1 break-keep">{{ (result.myScore ?? 0) > 0 ? '같은 제시어로 다른 사람이 쓰면 24시간 투표가 시작돼요' : (result.myFeedback?.split('\n')[0] || '글이 너무 짧거나 쓸 수 없는 말이 들어 있었어요') }}</p>
      <div v-if="(result.myScore ?? 0) > 0 && result.status === 'WAITING'" class="flex flex-wrap justify-center gap-2 mt-4">
        <UiButton size="sm" variant="secondary" icon="share" :loading="challenging" @click="emit('send-challenge', result.gameId)">친구에게 도전장 보내기</UiButton>
        <UiButton v-if="waitStory && !storyFailed" size="sm" variant="secondary" icon="instagram" :disabled="!storyFile" @click="emit('story')">인스타 스토리</UiButton>
      </div>
    </template>
    <template v-else>
      <!-- 임기응변: 손님 결과와 같은 모양. 등급이 크게, 점수는 작게 (3-5 걷기 P6: "가입하니 점수가 커졌네") -->
      <!-- 등급이 안 나온 판(셋 다 빈 답)도 임기응변 틀 그대로 (손님 결과와 같다) -->
      <template v-if="improvResult?.empty">
        <p class="t-micro">임기응변 등급</p>
        <p class="t-title mt-2 break-keep">{{ improvResult.empty }}</p>
        <p v-if="improvResult.empty !== '시간 안에 내지 않았어요'" class="t-caption mt-2 break-keep">상황마다 한마디만 써도 등급이 나와요</p>
      </template>
      <template v-else-if="improvResult">
        <!-- 가입 전 결과와 같은 얼굴: 표정이 등급을 따른다 (quality-rules J-2) -->
        <VerdictFace :win="improvResult.grade <= 3" :mood="improvResult.grade <= 4 ? 'cheer' : improvResult.grade >= 7 ? 'sad' : 'smile'" class="mb-3" />
        <!-- 등급이 나온 순간: 올라오고, 1~3등급은 형광이 그어진다 (quality-rules J-1) -->
        <!-- 9에서 내려오다 내 등급에서 멈춘다: 숫자가 '나오는' 순간을 만든다 -->
        <p class="t-display tabular-nums feel-rise"><span :class="improvResult.grade <= 3 ? 'hl hl-draw' : ''"><UiCountTo :from="9" :to="improvResult.grade" :duration="800" /><span class="t-title ml-1">등급</span></span></p>
        <!-- 손님 결과처럼 점수는 빼고 등수만 (경로 2 리뷰 N5) -->
        <p class="t-caption mt-1 feel-rise feel-rise-2">100명 중 {{ improvResult.rank }}등</p>
        <!-- 전보다 좋은 등급이면 그 자리에서 말한다 (quality-rules G4-2) -->
        <p v-if="improvBestBefore && improvResult.grade < improvBestBefore" class="t-label !text-signal-fg mt-2 feel-rise feel-rise-3">개인 최고 등급이에요 · 전에는 {{ improvBestBefore }}등급</p>
        <!-- 보내기는 등급 바로 밑 (손님 결과와 같은 순서, 11/11 목적 다시 보기: 등급을 막 본 순간이 자랑 동기가 가장 세다) -->
        <div class="flex flex-wrap justify-center gap-2 mt-4">
          <!-- 그림을 못 찍었으면 눌리지 않는 버튼만 남기지 않고 거둔다 (11/11) -->
          <!-- 주 버튼은 친구에게 보내기 (11/14 피터 모델: 링크를 보내는 사람이 스토리 올리는 사람의 네 배). 기다리는 판일 때만 있어, 없으면 스토리가 주 버튼 -->
          <UiButton v-if="canChallenge" size="sm" variant="secondary" icon="share" :loading="challenging" @click="emit('send-challenge', result.gameId)">친구에게 한 판 붙자</UiButton>
          <UiButton v-if="gameKey === 'improv' && !storyFailed" size="sm" variant="secondary" icon="instagram" :disabled="!storyFile" @click="emit('story')">인스타 스토리</UiButton>
        </div>
        <!-- 올릴 이유 (11/14): 올리면 친구들이 같은 상황으로 들어오고, 풀 때마다 알림이 온다 -->
        <p v-if="canChallenge" class="t-micro mt-2 break-keep">친구가 링크로 풀면 같은 상황으로 승패가 나요</p>
        <p v-if="improvResult.weak" class="t-body mt-4 break-keep"><template v-if="improvResult.strong">잘한 것 <b>{{ improvResult.strong }}</b> · </template>아쉬운 것 <b>{{ improvResult.weak }}</b></p>
        <p v-if="improvResult.tip" class="t-caption mt-1 break-keep">다음엔 {{ improvResult.tip }}</p>
        <p v-if="improvResult.next" class="t-label mt-3"><span class="hl">{{ improvResult.next }}</span></p>
      </template>
      <!-- 히어로 대결: 상대가 오기 전에는 점수도 판정도 없다. 출전했다는 것만 말한다 -->
      <template v-else-if="isHero">
        <MatchMascot who="match" :mood="(result.myScore ?? 0) > 0 ? 'cheer' : 'sad'" :size="72" class="mx-auto" aria-hidden="true" />
        <p class="t-title mt-3">{{ (result.myScore ?? 0) > 0 ? '히어로가 출전했어요' : '출전하지 못했어요' }}</p>
        <p v-if="!((result.myScore ?? 0) > 0)" class="t-caption mt-1 break-keep">{{ result.myFeedback?.split('\n')[0] || '글이 너무 짧거나 쓸 수 없는 말이 들어 있었어요' }}</p>
      </template>
      <template v-else>
        <UiRollNumber class="t-display tabular-nums" :value="result.myScore ?? 0" />
        <!-- 읽씹 탈출은 숫자 밑에 '%'만 있어 무엇의 90%인지 몰랐다 (11/16) -->
        <p class="t-caption">{{ SCORE_NAME[gameKey] ?? game?.scoreUnit }}</p>
      </template>
      <!-- 신뢰 사다리·소식 도전: 아무나가 아니라 그 사람을 기다린다 (11/4 밤샘) -->
      <template v-if="ladderTo">
        <p class="t-heading mt-6">{{ ladderName }}님을 기다려요</p>
        <p class="t-caption mt-1">메시지로 한 판 붙자고 했어요. {{ ladderName }}님이 하루 안에 같은 {{ gameKey === 'improv' ? '상황을' : '문제를' }} 풀면 승패가 나요</p>
      </template>
      <!-- 친구에게 도전장을 보냈으면 하루 동안은 그 친구만 기다린다: 'N분 안에 AI가 풀어요'는 맞지 않았다 (11/11 다른 사람 전수표) -->
      <template v-else-if="challengeSentFor === result.gameId">
        <p class="t-heading mt-6">친구를 기다려요</p>
        <p class="t-caption mt-1">친구가 하루 안에 링크를 열어 풀면 승패가 나요. 하루가 지나면 다른 사람과 붙어요. 결과가 나오면 {{ NOTICE }}</p>
      </template>
      <!-- 상대가 정해져 같은 문제를 푸는 중 (11/14: 함께 시작한 둘을 붙인다. 예전엔 이때도 '상대를 찾고 있어요'였다) -->
      <template v-else-if="result.status === 'PLAYING' && result.opponent">
        <p class="t-heading mt-6">{{ isHero ? `${who(result.opponent)}님의 히어로와 붙어요` : `${who(result.opponent)}님이 풀고 있어요` }}</p>
        <p class="t-caption mt-1">{{ isHero ? '두 히어로가 다 나오면 바로 싸움을 붙여요.' : `같은 ${gameKey === 'improv' ? '상황을' : '문제를'} 풀고 있어요. 다 풀면 바로 승패가 나요.` }} 결과가 나오면 {{ NOTICE }}</p>
      </template>
      <template v-else>
        <p class="t-heading mt-6">{{ isHero ? '상대 히어로를 기다려요' : '상대를 찾고 있어요' }}</p>
        <p v-if="isHero" class="t-caption mt-1">같은 싸움터로 다른 사람이 히어로를 만들면 둘을 싸움 붙여요. 결과가 나오면 {{ NOTICE }} · {{ expiryLine(result.createdAt) }}</p>
        <p v-else class="t-caption mt-1">같은 {{ gameKey === 'improv' ? '상황을' : '문제를' }} 다른 사람이 풀면 승패가 나요. 결과가 나오면 {{ NOTICE }} · {{ expiryLine(result.createdAt) }}. 그때까지 아무도 안 풀면 승패 없이 끝나고 내 점수는 남아요</p>
        <!-- 기다리기를 그만둘 길 (11/14: 7일 뒤 저절로 닫힐 때까지 거둘 수 없었다). 등급·점수는 남는다 -->
        <button type="button" class="hit t-micro underline underline-offset-2 mt-2 min-h-[36px]" :disabled="canceling" @click="emit('cancel-waiting', result.gameId)">기다리기 그만두기</button>
      </template>
      <!-- AI가 대신 풀어 승패를 내던 것은 걷어 냈다 (11/14, 서버 bot/AiMode): 등급·점수가 결과고, 승패는 사람과 붙을 때만 뜻이 있다 -->
      <!-- 임기응변은 등급 밑에 이미 있다. 다른 게임은 여기 -->
      <div v-if="!improvResult || improvResult.empty" class="flex flex-wrap justify-center gap-2 mt-4">
        <UiButton v-if="result.status === 'COMPLETED' && game?.dailyLimit !== 1" size="sm" variant="secondary" icon="share" :disabled="sharingResult" @click="emit('open-share', result.gameId)">결과 보내기</UiButton>
        <UiButton v-if="!ladderTo && (result.myScore ?? 0) > 0 && result.status === 'WAITING'" size="sm" variant="secondary" icon="share" :loading="challenging" @click="emit('send-challenge', result.gameId)">친구에게 도전장 보내기</UiButton>
        <!-- 기다리는 판을 스토리로 (11/17 고병연: 임기응변만 이 순간에 스토리가 있었다). 그림을 못 찍었으면 거둔다 -->
        <UiButton v-if="waitStory && !storyFailed" size="sm" variant="secondary" icon="instagram" :disabled="!storyFile" @click="emit('story')">인스타 스토리</UiButton>
      </div>
    </template>
  </UiCard>
</template>

<script setup lang="ts">
// 방금 끝낸 판의 결과 카드: 승패·등급·기다림 (12/26 AppGameView에서 옮김)
import type { AppGame, Duel } from '@/composables/useAppGame'
import { improvFeedback } from '@/utils/improv'
import { VERDICT, SCORE_NAME, NOTICE, josaIga } from '@/utils/appGameText'
import { NEXT_ROUND } from '@/utils/verdict'
import { dayTime, ratingSoon, who } from '@/utils/format'
import { expiryLine } from '@/utils/appGame'
import { fixtureOf, kickoffLabel, predictionLine } from '@/utils/predict'
import MatchMascot from '../mascot/MatchMascot.vue'
import VerdictFace from '../mascot/VerdictFace.vue'
import OpponentName from './OpponentName.vue'
import { UiButton, UiCard, UiCountTo, UiRollNumber, UiSpinner } from '../ui'

type Improv = ReturnType<typeof improvFeedback>
defineProps<{
  gameKey: string
  game: AppGame | null
  result: Duel
  wonSeats: string[]
  improvResult: Improv
  opponentImprov: Improv
  improvGrade: string
  improvBestBefore: number | null
  isVote: boolean
  isHero: boolean
  judgeName: string
  canChallenge: boolean
  challenging: boolean
  sharingResult: boolean
  ladderTo: number | null
  ladderName: string
  challengeSentFor: number | null
  canceling: boolean
  waitStory: boolean
  storyFailed: boolean
  storyFile: File | null
}>()
const emit = defineEmits<{
  (e: 'send-challenge' | 'open-share' | 'share-vote' | 'cancel-waiting', gameId: number): void
  (e: 'story'): void
}>()
const until = (at?: string) => dayTime(at)
</script>
