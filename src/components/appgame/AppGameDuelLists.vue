<template>
  <!-- 아직 안 끝난 내 대결은 시작 버튼 바로 밑에 -->
  <UiSection v-if="unfinished.length" title="진행 중" class="mt-8">
    <UiList>
      <UiListItem v-for="d in unfinished" :key="d.gameId" :title="duelTitle(d)" :subtitle="duelSubtitle(d)" @click="emit('open-unfinished', d)">
        <template #trailing><UiBadge>{{ duelBadge(d) }}</UiBadge></template>
      </UiListItem>
    </UiList>
  </UiSection>

  <!-- 챔피언: 내가 속한 자리(소속·동네·전국). 하루 퍼즐은 맞붙는 판이 없어 벨트가 없다 -->
  <!-- 준비 중(AI 키 없음 등)인 게임은 이길 수 없으니 챔피언 자리를 보이지 않는다 (11/5 9e) -->
  <!-- 처음 하러 온 사람에게는 챔피언 자리를 미룬다: '한 판 하기' 바로 밑에서 눈을 뺏었다 (목적 판정 11/11 부분 2 다시 훑기, 고병연 확인) -->
  <!-- 학교 대항 순위: 게임 첫 화면에서도 (11/14) -->
  <ImprovSchools v-if="gameKey === 'improv'" class="mt-8" />
  <ChampionSeatsCard v-if="game.dailyLimit !== 1 && game.available && played" :rule-id="game.ruleId" :app-game-key="game.key" class="mt-8" />

  <!-- 나머지는 탭 하나로: 내 대결 · 투표 -->
  <!-- 빈 탭은 그리지 않는다. 탭이 하나뿐이면 탭 없이 목록만 (목적 판정 11/11 부분 2 다시 훑기) -->
  <UiTabs v-if="tabs.length > 1" v-model="tab" :options="tabs" class="mt-8" />
  <div v-else class="mt-8"></div>


  <section v-if="tab === 'mine'" class="mt-4">
    <UiList v-if="finished.length">
      <UiListItem v-for="d in finished" :key="d.gameId" :title="duelTitle(d)" :subtitle="duelSubtitle(d)" @click="emit('open', d)">
        <template #trailing>
          <UiBadge :tone="d.result === 'WIN' ? 'primary' : 'neutral'">{{ duelBadge(d) }}</UiBadge>
        </template>
      </UiListItem>
    </UiList>
    <!-- 끝난 판이 없으면 아무것도 그리지 않는다: 바로 위 '한 판 하기'와 '첫 판을 해 보세요'가 같은 말이었다 (11/13 실제 기기 한 바퀴) -->
  </section>

  <section v-else class="mt-4">
    <div v-if="votes.length" class="space-y-3">
      <VoteCard v-for="(c, i) in votes" :key="c.gameId" :card="c" @voted="emit('voted', i, $event)" />
    </div>
    <UiEmptyState v-else mascot="dol" title="지금 투표할 경기가 없어요" description="다른 사람들의 문장이 모이면 여기에 올라와요" />
  </section>
</template>

<script setup lang="ts">
// 게임 첫 화면 아래: 진행 중인 판, 학교 대항·챔피언, 내 경기·투표 탭 (12/26 AppGameView에서 옮김)
import type { components } from '@/api/schema'
import type { AppGame, Duel } from '@/composables/useAppGame'
import { VERDICT, GRADED, josaIga } from '@/utils/appGameText'
import { dayTime, who } from '@/utils/format'
import { predictionLine } from '@/utils/predict'
import ImprovSchools from './ImprovSchools.vue'
import VoteCard from './VoteCard.vue'
import ChampionSeatsCard from '../champion/ChampionSeatsCard.vue'
import { UiBadge, UiEmptyState, UiList, UiListItem, UiSection, UiTabs } from '../ui'

type Vote = components['schemas']['AppVoteCard']
const props = defineProps<{
  gameKey: string
  game: AppGame
  played: boolean
  unfinished: Duel[]
  finished: Duel[]
  votes: Vote[]
  tabs: { value: string; label: string; count: number }[]
  isVote: boolean
  judgeName: string
  canResume: (d: Duel) => boolean
}>()
const tab = defineModel<'mine' | 'vote'>('tab', { required: true })
const emit = defineEmits<{
  (e: 'open-unfinished' | 'open', d: Duel): void
  (e: 'voted', i: number, card: Vote): void
}>()
const until = (at?: string) => dayTime(at)
const canResume = (d: Duel) => props.canResume(d)
function duelTitle(d: Duel) {
  if (d.opponent) return `${who(d.opponent)}님과`
  // 풀다 만 판은 아직 낸 것이 없다: '상대를 찾는 중'이라고 하면 사실이 아니다 (quality-rules B-2)
  if (canResume(d)) return '풀던 판'
  return d.status === 'CANCELED' ? '상대 없이 끝난 경기' : '상대를 찾는 중'
}
function duelSubtitle(d: Duel) {
  const unit = props.game?.scoreUnit ?? ''
  // 임기응변은 등급으로: 목록만 '78 : 35점'이라 결과 화면(2등급 : 8등급)과 다른 말이었다 (11/14)
  // 히어로 대결은 점수가 없다: 어디서 싸웠는지를 적는다
  if (props.gameKey === 'power-level') return d.status === 'COMPLETED' ? `싸움터 ${d.problem}` : d.status === 'CANCELED' ? '상대 없이 끝났어요' : `싸움터 ${d.problem} · 상대 히어로를 기다려요`
  // 등급으로 끝나는 게임은 등급으로: 목록만 '78 : 35점'이라 결과 화면(2등급 : 8등급)과 다른 말이었다 (11/14 임기응변, 11/15 나머지)
  if (d.status === 'COMPLETED' && GRADED.includes(props.gameKey) && /^\d등급/.test(d.myFeedback || '')) {
    const g = (f?: string | null, sc?: number | null) => f?.match(/\d등급/)?.[0] ?? `${sc ?? 0}점`
    return `나 ${g(d.myFeedback, d.myScore)} · ${who(d.opponent)} ${g(d.opponentFeedback, d.opponentScore)}`
  }
  if (d.status === 'COMPLETED') return `${d.myScore ?? 0} : ${d.opponentScore ?? 0}${unit}`
  if (d.status === 'CANCELED') return d.myFeedback || '시간 안에 내지 않아 취소됐어요'
  if (d.status === 'VOTING') return `투표 마감 ${until(d.votingEndsAt)}`
  if (d.status === 'AWAITING_RESULT' || (props.gameKey === 'predict' && d.myAnswer)) return `내 예상 ${predictionLine(d.problem, d.myAnswer)}`
  if (d.myJudging) return props.isVote ? '문장을 확인하고 있어요' : props.gameKey === 'ghosted' ? '답장을 기다리고 있어요' : `${props.judgeName}${josaIga(props.judgeName)} 채점하고 있어요`
  if (props.isVote) return d.myAnswer ?? ''
  // 실시간 판은 '내기'가 없다: 하는 중인 판으로 돌아가게 (11/5 9e)
  if (d.playMode === 'REALTIME') return d.opponent ? '하는 중이에요 · 눌러서 돌아가기' : '상대를 기다리는 중이에요'
  return d.myScore != null ? (props.gameKey === 'improv' && d.myFeedback?.match(/\d등급/) ? `내 등급 ${d.myFeedback.match(/\d등급/)![0]}` : `내 기록 ${d.myScore}${unit}`) : '아직 내기 전이에요'
}
function duelBadge(d: Duel) {
  if (d.status === 'COMPLETED') return VERDICT[d.result || 'DRAW']
  if (d.status === 'CANCELED') return '취소'
  if (d.status === 'VOTING') return '투표 중'
  // '기다리는 중'과 '결과 기다림'이 어떻게 다른지 몰랐다: 무엇을 기다리는지 말한다 (경로 전부 훑기 2절)
  if (d.status === 'AWAITING_RESULT') return '경기 결과 기다림'
  if (d.myJudging) return props.isVote ? '확인 중' : '채점 중'
  if (d.playMode === 'REALTIME') return d.opponent ? '하는 중' : '상대 기다림'
  if (canResume(d)) return '이어서 하기'
  return d.opponent ? '상대가 푸는 중' : '상대 찾는 중'
}
</script>
