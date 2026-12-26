// 경기 결과의 평가: 상대 매너·실력 별, 한마디, 규칙 평가 (12/26 GameResultView에서 옮김)
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ref, computed, type Ref, type ComputedRef } from 'vue'
import api from '../api/api'
import { feel } from '../utils/feel'
import { containsProfanity } from '../utils/profanity'
import { useToast } from './useToast'

export function useResultReview(gameId: string, game: Ref<any>, opponent: ComputedRef<any>, submitPictures: () => Promise<unknown>) {
  const { showToast } = useToast()
  const isSubmitting = ref(false)
  const reviewSent = ref(false)
  const review = ref<{ manner: number; performance: number; text: string; meetAgain: boolean | null }>({ manner: 0, performance: 0, text: '', meetAgain: null })
  // 소식 카드의 이야기 줄(feed_story beats) 중 셋. 남의 연승을 끊었다 같은 줄은 한마디로 쓰기 어색해 뺀다
  const beatChoices = ref<string[]>([])
  async function loadBeats() {
    try {
      const { data } = await api.get(`/api/feed/game/${gameId}`)
      beatChoices.value = (data?.story?.beats || [])
        .filter((b: any) => b?.text && b.kind !== 'STREAK_STOP')
        .map((b: any) => b.text)
        .slice(0, 3)
    } catch {
      beatChoices.value = []
    }
  }
  const ruleRating = ref(0) // 규칙 평가 점수 (0~5)
  const ruleReview = ref('') // 규칙 평가 의견

  // 자동 제출 함수들
  function setManner(n: number) {
    feel('select')
    review.value.manner = n
  }
  function setPerformance(n: number) {
    feel('select')
    review.value.performance = n
  }
  function setRuleRating(n: number) {
    feel('select')
    ruleRating.value = n
  }

  let playerReviewSaved = false
  function submitReviewAndGoHome() {
    // 리뷰 제출 전 유효성 검사
    if (review.value.manner === 0 || review.value.performance === 0) {
      showToast('매너와 실력에 별을 눌러 주세요')
      return
    }
    if (containsProfanity(review.value.text) || containsProfanity(ruleReview.value)) {
      showToast('쓰면 안 되는 말이 들어 있어요. 고쳐서 다시 보내 주세요')
      return
    }

    // 바로 제출
    isSubmitting.value = true
    submitPictures()
      .then((): Promise<unknown> => {
        // 상대방 리뷰 제출
        // 화면이 "○○님은 어땠나요?"라고 묻는 그 사람을 평가한다 (팀·각자 경기는 서버가 대상을 꼭 받는다)
        // 앞서 상대 평가만 저장되고 규칙 평가가 실패했으면 다시 보낼 때 건너뛴다. 예전엔 "이미 평가했어요"에 막혀 끝내 보내지 못했다 (경로 5 리뷰 S12)
        if (playerReviewSaved) return Promise.resolve()
        return api.post(`/api/games/${gameId}/review`, { ...review.value, targetId: opponent.value.id })
          .then(() => (playerReviewSaved = true))
          .catch((e: any) => {
            if (/이미/.test(e.response?.data?.message || '')) return (playerReviewSaved = true)
            throw e
          })
      })
      .then((): Promise<unknown> => {
        // 규칙 평가 제출 (점수가 있을 때만)
        if (ruleRating.value > 0) {
          return api.post(`/api/rules/${game.value.rule.id}/rating`, {
            gameId: game.value.id,
            rating: ruleRating.value,
            comment: ruleReview.value || null,
          })
        }
        return Promise.resolve()
      })
      .then(() => {
        feel('success')
        isSubmitting.value = false
        reviewSent.value = true
      })
      .catch((error: any) => {
        isSubmitting.value = false
        console.error('제출 실패:', error)
        showToast(error.response?.data?.message || '보내지 못했어요. 잠시 뒤 다시 해 주세요')
      })
  }

  const reviewMore = ref(false)
  const reviewRows = computed(() => [
    { key: 'manner', label: '매너', value: review.value.manner, set: setManner },
    { key: 'performance', label: '실력', value: review.value.performance, set: setPerformance },
  ])

  return { isSubmitting, reviewSent, review, beatChoices, loadBeats, ruleRating, ruleReview, setRuleRating, submitReviewAndGoHome, reviewMore, reviewRows }
}
