<template>
  <!-- 상대 평가 -->
  <UiSection :title="`${opponentName || '상대'}님은 어땠나요?`">
    <UiCard class="space-y-5">
      <div v-for="row in reviewRows" :key="row.key">
        <p class="t-label mb-1">{{ row.label }}</p>
        <div class="flex items-center -ml-2" role="radiogroup" :aria-label="row.label">
          <button
            v-for="n in 5"
            :key="n"
            type="button"
            role="radio"
            :aria-checked="row.value === n"
            :aria-label="`${n}점`"
            class="w-11 h-11 flex items-center justify-center text-2xl"
            :class="n <= row.value ? 'text-primary' : 'text-line-strong'"
            @click="row.set(n)"
          >
            <UiIcon :name="n <= row.value ? 'fas fa-star' : 'far fa-star'" aria-hidden="true" />
          </button>
          <span v-if="row.value" class="t-caption ml-1">{{ row.value }}/5</span>
        </div>
      </div>
      <!-- 별 두 줄과 '또 만나고 싶나요'만 먼저. 한마디·규칙·사진은 남기고 싶은 사람만 (UX ④: 한 화면에 아홉 가지였다) -->
      <!-- 한마디는 상대 프로필에 내 이름과 함께 보인다: 쓰기 전에 알린다. 아쉬운 점은 공개 글이 아니라 아래 '또 만나서 하고 싶나요'(상대에게 안 보임)가 받는다 (11/11 감정과 체면 전수표) -->
      <UiInput v-if="reviewMore" v-model="review.text" multiline :rows="3" label="한마디" optional hint="상대 프로필과 소식에 내 이름과 함께 보여요" placeholder="같이 해서 좋았던 점" />
      <!-- 기록에서 뽑은 사실 한 줄 (소식 이야기 줄). 누르면 한마디에 넣는다. 고르지 않아도 된다 -->
      <div v-if="reviewMore && beatChoices.length" class="-mt-2">
        <p class="t-micro mb-2">기록에서 한 줄 고르기</p>
        <div class="flex flex-wrap gap-2">
          <UiChip v-for="b in beatChoices" :key="b" :selected="review.text === b" @click="review.text = review.text === b ? '' : b">{{ b }}</UiChip>
        </div>
      </div>
      <!-- 또 만나고 싶나요? (만나서 한 경기만, 안전·신뢰 B). 상대에게 보이지 않고 신뢰 온도에만 -->
      <div v-if="venue === 'IN_PERSON'">
        <p class="t-label mb-1">또 만나서 하고 싶나요? <span class="t-micro">상대에게 안 보여요</span></p>
        <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="또 만나서 하고 싶나요?">
          <UiChip :selected="review.meetAgain === true" @click="review.meetAgain = review.meetAgain === true ? null : true">네, 또 하고 싶어요</UiChip>
          <UiChip :selected="review.meetAgain === false" @click="review.meetAgain = review.meetAgain === false ? null : false">아니요</UiChip>
        </div>
      </div>
      <button v-if="!reviewMore" type="button" class="hit t-caption underline underline-offset-2" @click="reviewMore = true">더 남기기</button>
    </UiCard>
  </UiSection>

  <!-- 규칙 평가 -->
  <UiSection v-if="reviewMore" title="이 규칙은 어땠나요?">
    <UiCard class="space-y-4">
      <div class="flex items-center -ml-2" role="radiogroup" aria-label="규칙 평가">
        <button
          v-for="n in 5"
          :key="n"
          type="button"
          role="radio"
          :aria-checked="ruleRating === n"
          :aria-label="`${n}점`"
          class="w-11 h-11 flex items-center justify-center text-2xl"
          :class="n <= ruleRating ? 'text-primary' : 'text-line-strong'"
          @click="setRuleRating(n)"
        >
          <UiIcon :name="n <= ruleRating ? 'fas fa-star' : 'far fa-star'" aria-hidden="true" />
        </button>
        <span class="t-caption ml-1">{{ ruleRating ? `${ruleRating}/5` : '선택' }}</span>
      </div>
      <UiInput v-if="ruleRating" v-model="ruleReview" multiline :rows="2" label="규칙 의견" optional placeholder="고치면 좋을 점이 있나요?" />
    </UiCard>
  </UiSection>
</template>

<script setup lang="ts">
// 경기 결과의 평가 칸: 상대 별·한마디·또 만나기, 규칙 별 (GameResultView에서 옮김). 상태와 보내기는 화면의 useResultReview가 갖는다
import type { useResultReview } from '../../composables/useResultReview'
import { UiCard, UiChip, UiIcon, UiInput, UiSection } from '../ui'

const props = defineProps<{ rv: ReturnType<typeof useResultReview>; opponentName?: string; venue?: string }>()
const { review, reviewRows, reviewMore, beatChoices, ruleRating, ruleReview, setRuleRating } = props.rv
</script>
