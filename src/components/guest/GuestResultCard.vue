<template>
  <UiCard class="text-center py-8">
    <VerdictFace :who="gameKey === 'improv' ? 'match' : 'kok'" :win="!!improv?.grade && improv.grade <= 3" :mood="improv ? (improv.grade && improv.grade <= 4 ? 'cheer' : improv.grade >= 7 ? 'sad' : 'smile') : result.score > 0 ? 'cheer' : 'smile'" class="mb-3" />
    <p v-if="gameKey === 'nunchi'" class="t-micro">눈치 점수</p>
    <p v-if="improv?.empty" class="t-micro">임기응변 등급</p>
    <!-- 등급이 안 나온 판(셋 다 빈 답·마감 넘김)도 임기응변 틀 그대로, 할 일은 '다시 하기' 하나 -->
    <template v-if="improv?.empty">
      <p class="t-title mt-2 break-keep">{{ improv.empty }}</p>
      <!-- 시간을 넘긴 사람은 이미 썼을 수 있다: '한마디만 써도'는 그 사람에게 틀린 말이라, 그때는 위 한 줄만 둔다 (11/16 검토) -->
      <p v-if="improv.empty !== '시간 안에 내지 않았어요'" class="t-caption mt-2 break-keep">상황마다 한마디만 써도 등급이 나와요</p>
      <UiButton block size="lg" class="mt-5" :loading="starting" @click="emit('again')">다시 하기</UiButton>
    </template>
    <template v-else-if="improv">
      <!-- 게임 이름은 위 막대에 있다. 점수는 '다음 등급까지'에서만 쓴다 (경로 10 훑기: 같은 말 둘, 숫자 넷) -->
      <!-- 등급이 나온 순간: 올라오고, 1~3등급은 형광이 그어진다 (quality-rules J-1) -->
      <p class="t-display tabular-nums feel-rise"><span :class="improv.grade <= 3 ? 'hl hl-draw' : ''">{{ improv.grade }}<span class="t-title ml-1">등급</span></span></p>
      <p class="t-caption mt-1 feel-rise feel-rise-2">100명 중 {{ improv.rank }}등</p>
      <!-- 초대받은 1:1 (11/14): 승패와 친구의 답은 가입하면 본다. 처음부터 가입을 걸면 안 누르니, 다 푼 지금 건다 -->
      <div v-if="result.versus" class="mt-5 rounded-xl bg-surface-2 px-4 py-4">
        <p class="t-heading break-keep">{{ friendName === '친구' ? '친구와' : `${friendName}님과` }}의 승부가 났어요</p>
        <p class="t-caption mt-1 break-keep">누가 이겼는지, {{ friendName === '친구' ? '친구가' : `${friendName}님이` }} 뭐라고 답했는지는 가입하면 바로 보여요</p>
        <UiButton block class="mt-3" @click="emit('join', 'versus_join')">누가 이겼는지 보기</UiButton>
      </div>
      <!-- 보내기는 등급 바로 밑: 등급을 막 본 순간이 자랑하고 싶은 마음이 가장 센 때다. '한 판 더'를 다음 목표 옆으로 올리며
           보내기가 그 아래로 밀려났었다 (11/11 목적 다시 보기: 자랑·교류 동기, 3단계가 재는 것이 공유율) -->
      <!-- 320폭에서는 두 버튼의 글이 두 줄로 꺾였다: 좁으면 위아래로 쌓는다 (11/14) -->
      <div class="grid grid-cols-1 gap-2 mt-5">
        <!-- 그림을 못 찍었으면 눌리지 않는 버튼만 남기지 않고 거둔다 (11/11) -->
        <!-- 주 버튼은 친구에게 보내기 (11/14 피터 모델: 링크를 보내는 사람이 스토리 올리는 사람의 네 배) -->
        <!-- 초대받은 판은 위의 '누가 이겼는지 보기'가 주 버튼이다: 흰 버튼이 위아래로 둘이었다 (quality-rules H-1) -->
        <UiButton icon="share" :variant="result.versus ? 'secondary' : 'primary'" :loading="sharing === 'challenge'" @click="emit('challenge')">친구에게 한 판 붙자</UiButton>
        <UiButton v-if="!storyFailed" variant="secondary" icon="instagram" :disabled="!storyReady" @click="emit('story')">인스타 스토리</UiButton>
      </div>
      <!-- 링크 스티커 안내는 누르기 전에: 공유가 끝난 뒤 뜬 토스트는 인스타 편집기에 있는 동안 못 봤다 (경로 10 훑기) -->
      <!-- 한 번 올려 본 사람에게는 같은 말이라 뺀다 (11/11 쌓이는 피로: 판마다 같은 안내) -->
      <!-- 올릴 이유 (11/14): 등급 자랑만이 아니라, 올리면 친구들이 같은 상황으로 들어오고 그 답과 승패가 나에게 온다 -->
      <p class="t-micro mt-2 break-keep">친구가 링크로 풀면 같은 상황으로 승패가 나요</p>
      <!-- 왜 이 등급인가, 다음엔 무엇을 (걷기 P1-7) -->
      <p v-if="improv.weak" class="t-body mt-4 break-keep"><template v-if="improv.strong">잘한 것 <b>{{ improv.strong }}</b> · </template>아쉬운 것 <b>{{ improv.weak }}</b></p>
      <p v-if="improv.tip" class="t-caption mt-1 break-keep">다음엔 {{ improv.tip }}</p>
      <!-- 다음 판의 목표 (3-5 마지막 걷기: "다음 판 목표가 안 보임") -->
      <p v-if="improv.next" class="t-label mt-3"><span class="hl">{{ improv.next }}</span></p>
      <!-- 한 판 더는 다음 목표 바로 밑 (네 화면 아래 회색 글자였다, 경로 10 훑기) -->
      <UiButton v-if="!startLimit" class="mt-4" size="sm" variant="secondary" :loading="starting" @click="emit('again')">한 판 더</UiButton>
      <!-- 하루 판 수를 넘기면 버튼만 사라졌다: 까닭과 가입 버튼은 카드 여럿 아래, 화면 밖에 있었다. 누른 그 자리에 둔다 (11/16 검토) -->
      <template v-else>
        <p v-if="startError" class="t-caption text-danger mt-4 break-keep">{{ startError }}</p>
        <UiButton class="mt-2" size="sm" @click="emit('join', 'limit_join')">가입하고 계속하기</UiButton>
      </template>
    </template>
    <template v-if="!improv">
    <UiRollNumber class="t-display tabular-nums" :value="result.score" />
    <p class="t-caption">{{ result.scoreUnit }}</p>
    </template>
    <!-- 같은 말 둘("상위 n%" + "m명 중 k등")을 하나로, 임기응변과 같은 말로 (경로 3 훑기) -->
    <p v-if="topPercent != null && !improv" class="t-heading mt-5">100명 중 <span class="hl">{{ topPercent }}등</span></p>
    <p v-if="result.feedback && !improv" class="t-body mt-3 whitespace-pre-line">{{ result.feedback }}</p>
    <!-- 친구의 도전장으로 온 판 -->
    <p v-if="review?.challengerScore != null" class="t-heading mt-4">
      친구 {{ review.challengerScore }}점 ·
      {{ result.score > review.challengerScore ? '내가 이겼어요' : result.score < review.challengerScore ? '친구가 이겼어요' : '비겼어요' }}
    </p>
  </UiCard>
</template>

<script setup lang="ts">
// 가입 없이 한 판의 결과 카드: 점수·임기응변 등급·보내기 (GuestPlayView에서 옮김)
import { computed } from 'vue'
import type { components } from '@/api/schema'
import type { improvFeedback } from '@/utils/improv'
import VerdictFace from '../mascot/VerdictFace.vue'
import { UiButton, UiCard, UiRollNumber } from '../ui'

type Schemas = components['schemas']
export type GuestJoin = 'result_join' | 'intro_join' | 'limit_join' | 'versus_join' | 'school_join'

const props = defineProps<{
  gameKey: string
  result: Schemas['GuestResultResponse']
  review: Schemas['Review'] | null
  improv: ReturnType<typeof improvFeedback> | null
  startLimit: boolean
  startError: string
  starting: boolean
  sharing: '' | 'challenge' | 'share'
  storyFailed: boolean
  storyReady: boolean
}>()
const emit = defineEmits<{ join: [name: GuestJoin]; again: []; challenge: []; story: [] }>()

const topPercent = computed(() => {
  const r = props.result
  if (!r?.rank || !r.rankOf || r.rankOf < 2) return null
  return Math.max(1, Math.round((r.rank / r.rankOf) * 100))
})
// 결과 줄의 상대 이름 (가입한 친구의 도전장이면 그 이름, 아니면 '친구')
const friendName = computed(() => props.result.challengerName || '친구')
</script>
