<template>
  <UiCard class="py-8 text-center">
    <!-- 처음 온 사람의 길잡이는 콕이 (docs/mascots.md) -->
    <!-- 임기응변은 요리사 모자(콕이) 대신 매치 얼굴 (3-5 UI) -->
    <MatchMascot :who="gameKey === 'improv' ? 'match' : 'kok'" mood="wow" :size="72" class="mx-auto mb-3" />
    <!-- 임기응변: 이름은 위 막대에 이미 있다 (걷기 P1-2: 두 번 보였다). 큰 글자 자리는 광고 상황·소개가 쓴다 -->
    <p v-if="gameKey !== 'improv'" class="t-display">{{ meta.title }}</p>
    <!-- 광고에서 본 질문(?q=)을 그대로 보여 준다: 광고 → 처음 보는 화면 사이가 끊기지 않게 -->
    <!-- 임기응변: 광고·글이 보여 준 상황(?q=)이 곧 시작 화면이다 (걷기 C3·P1-1: "광고에서 본 교수님 질문은 어디 있어?") -->
    <template v-if="adSituation">
      <p class="t-caption mt-4 break-keep">{{ adSituation.who }}</p>
      <p class="t-title mt-1 break-keep">“{{ adSituation.line }}”</p>
      <!-- 한 줄 안에 반말과 존댓말이 섞였다 (경로 10 훑기) -->
      <p class="t-caption mt-2 break-keep">45초 안에 뭐라고 할까요? 교수님·선배·동기, 상황 셋이면 등급이 나와요</p>
    </template>
    <template v-else-if="adQuestion">
      <p class="t-title mt-4 break-keep">{{ adQuestion.q }}</p>
      <p class="t-body mt-1"><b>{{ adQuestion.a }}</b> <span class="text-fg-subtle">vs</span> <b>{{ adQuestion.b }}</b></p>
      <p class="t-caption mt-2 break-keep">남들은 뭘 골랐을까? 이 문제부터 열 문제, 문제당 3초</p>
    </template>
    <!-- 임기응변: 짧은 제목 + 본문 크기 설명 (320폭에서 제목 크기 다섯 줄이라 눈 둘 곳이 없었다, 3-5 UI U2) -->
    <template v-else-if="gameKey === 'improv'">
      <p class="t-title break-keep">{{ intro.title }}</p>
      <p class="t-body text-fg-muted mt-2 break-keep">{{ intro.body }}</p>
    </template>
    <p v-else class="t-body text-fg-muted mt-3 break-keep">{{ meta.line }}</p>
    <!-- 초대받은 1:1 (11/14): 누가 초대했는지만 말한다. 친구의 등급은 풀기 전에 보이지 않는다(풀고 나면 가입 전에 승패를 알게 된다).
         서버가 그 판을 도전장으로 받아 줄 때만 말한다 (버린 판이면 다른 문제가 나와 거짓이었다, 경로 3 훑기) -->
    <!-- 임기응변은 초대가 곧 제목이다(intro): 초대받아 온 사람에게 광고 문구가 제목이고 초대는 그 밑 작은 줄이었다 (11/14 화면 확인) -->
    <template v-if="invited && (gameKey !== 'improv' || adSituation)">
      <p class="t-heading mt-4 break-keep">{{ inviter ? `${inviter}님이` : '친구가' }} 경기에 초대했어요</p>
      <p class="t-caption mt-1 break-keep">같은 {{ gameKey === 'improv' ? '상황 셋으로' : '문제로' }} 1:1. 다 풀면 승패가 나요</p>
    </template>
    <p v-else-if="challenge?.answered" class="t-caption mt-4 break-keep">이미 푼 한 판이에요. 새 {{ gameKey === 'improv' ? '상황으로' : '문제로' }} 한 판 해요</p>
  </UiCard>
</template>

<script setup lang="ts">
// 가입 없이 한 판의 시작 전 카드 (GuestPlayView에서 옮김)
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import MatchMascot from '../mascot/MatchMascot.vue'
import { UiCard } from '../ui'

const props = defineProps<{
  gameKey: string
  meta: { title: string; line: string }
  adSituation: { who: string; line: string } | null
  adQuestion: { q: string; a: string; b: string } | null
  invited: boolean
  inviter: string
  challenge: { answered: boolean; name?: string } | null
}>()
const route = useRoute()
// 소개 한 줄은 들어온 곳마다 (상황·규칙은 같고 말만 다르다). 펨코(20~30대)에게 '대학생이 될 준비'는 남의 얘기였다 (걷기 P3)
const intro = computed(() =>
  props.invited
    ? { title: `${props.inviter ? `${props.inviter}님이` : '친구가'} 경기에 초대했어요`, body: '같은 상황 셋으로 1:1. 교수님·선배·처음 보는 동기한테 45초 안에 한마디. 다 풀면 승패가 나요' }
    : route.query.utm_source === 'fmkorea'
    ? { title: 'AI가 매기는 임기응변 등급', body: '교수님·선배·처음 보는 동기한테 45초 안에 한마디. 수능처럼 1~9등급이에요. 서울대 의대생은 4등급' }
    : route.query.utm_source === 'everytime'
      ? { title: '새내기 때로 돌아가면 몇 등급?', body: '교수님·선배·처음 보는 동기, 상황마다 45초. 서울대 의대생은 4등급' }
      // '우리 중'은 혼자 온 사람에게 누구인지 몰랐다 (경로 10 훑기)
      : { title: '서울대 의대생도 4등급 맞은 시험', body: '나는 대학생이 될 준비가 됐을까? 교수님·선배·처음 보는 동기, 상황마다 45초' },
)
</script>
