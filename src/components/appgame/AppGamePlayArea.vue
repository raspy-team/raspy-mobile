<template>
  <!-- 기다리던 사람과 짝이 지어졌으면 누구와 겨루는지 (AI면 이름 뒤에 AI, 9e) -->
  <p v-if="play.opponent" class="t-caption flex items-center min-w-0 mb-3"><span class="shrink-0">상대&nbsp;·&nbsp;</span><OpponentName :player="play.opponent" /><span class="shrink-0">&nbsp;· 먼저 풀었어요</span></p>
  <TypingPlay
    v-if="gameKey === 'typing'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <RecipePlay
    v-else-if="gameKey === 'recipe'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <SentencePlay
    v-else-if="gameKey === 'sentence'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <SquatPlay
    v-else-if="gameKey === 'squat'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit-video="submitVideo"
  />
  <PredictPlay
    v-else-if="gameKey === 'predict'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <DialogPlay
    v-else-if="gameKey === 'debate' || gameKey === 'ghosted' || gameKey === 'trial'"
    :game-key="gameKey"
    :play-id="play.playId"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <ImprovPlay
    v-else-if="gameKey === 'improv'"
    :key="play.playId"
    :play-id="play.playId"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <QuizSetPlay
    v-else-if="gameKey === 'daily-chosung'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <LiteracyPlay
    v-else-if="gameKey === 'daily-literacy'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <NunchiPlay
    v-else-if="gameKey === 'nunchi'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <TimeSensePlay
    v-else-if="gameKey === 'time-sense'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <NumberSpotsPlay
    v-else-if="gameKey === 'number-spots'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <DailyNumberPlay
    v-else-if="gameKey === 'daily-number'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <RhythmCopyPlay
    v-else-if="gameKey === 'rhythm-copy'"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    @submit="submit"
  />
  <WritePlay
    v-else-if="WRITING[gameKey]"
    :problem="play.problem"
    :time-limit-seconds="secondsLeft(play)"
    :submitting="submitting"
    :guide="WRITING[gameKey].guide"
    :placeholder="WRITING[gameKey].placeholder"
    :vote="isVote"
    :max="gameKey === 'power-level' ? 200 : 120"
    :label="gameKey === 'power-level' ? '싸움터' : ''"
    @submit="submit"
  />
  <p v-if="submitError" class="t-caption text-danger mt-3">{{ submitError }}</p>
</template>

<script setup lang="ts">
// 푸는 중인 판: 게임마다 다른 판 (12/26 AppGameView에서 옮김)
import type { Play } from '@/composables/useAppGame'
import { WRITING } from '@/utils/appGameText'
import OpponentName from './OpponentName.vue'
import TypingPlay from './TypingPlay.vue'
import RecipePlay from './RecipePlay.vue'
import SentencePlay from './SentencePlay.vue'
import DialogPlay from './DialogPlay.vue'
import ImprovPlay from './ImprovPlay.vue'
import WritePlay from './WritePlay.vue'
import QuizSetPlay from './QuizSetPlay.vue'
import LiteracyPlay from './LiteracyPlay.vue'
import TimeSensePlay from './TimeSensePlay.vue'
import NunchiPlay from './NunchiPlay.vue'
import NumberSpotsPlay from './NumberSpotsPlay.vue'
import DailyNumberPlay from './DailyNumberPlay.vue'
import RhythmCopyPlay from './RhythmCopyPlay.vue'
import PredictPlay from './PredictPlay.vue'
import SquatPlay from './SquatPlay.vue'

defineProps<{ gameKey: string; play: Play; submitting: boolean; submitError: string; isVote: boolean; secondsLeft: (p: Play) => number }>()
const emit = defineEmits<{ (e: 'submit', answer: string): void; (e: 'submit-video', video: Blob): void }>()
const submit = (answer: string) => emit('submit', answer)
const submitVideo = (video: Blob) => emit('submit-video', video)
</script>
