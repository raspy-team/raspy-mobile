<template>
  <div>
  <UiTopBar title="경기 결과" back="/game">
    <!-- 공유는 위 막대 아이콘 하나 (애플식: 아래 '공유' 버튼은 이름 없이도 안다) -->
    <!-- 확정 전에는 받은 사람이 볼 결과가 없어 소식에서 "그 경기를 찾지 못했어요"를 봤다: 확정된 뒤에만 (경로 5 리뷰 S13) -->
    <template #right><UiIconButton v-if="!isLoading && !resultError && confirmed && !disputed" icon="share" label="공유" @click="onShare" /></template>
  </UiTopBar>

  <!-- 결과를 보여줄 수 없을 때 (아직 안 끝난 경기 등) -->
  <main v-if="!isLoading && resultError" class="px-4 pt-4 max-w-xl mx-auto">
    <!-- 연결 오류도 "경기가 끝나면 볼 수 있어요"라 끝난 경기를 보러 온 사람이 결과가 없는 줄 알았다: 연결 오류는 다시 시도 (경로 5 리뷰 S11) -->
    <UiEmptyState :icon="resultMissing ? 'fas fa-circle-xmark' : ''" mascot="match" :title="resultError" :description="resultMissing ? '주소가 바뀌었거나 지워진 경기예요' : resultOffline ? '연결이 돌아오면 다시 해 주세요' : '경기가 끝나면 여기서 결과를 볼 수 있어요'">
      <UiButton v-if="resultOffline" @click="retryLoad">다시 시도</UiButton>
      <UiButton :variant="resultOffline ? 'ghost' : 'primary'" to="/game">내 경기로</UiButton>
    </UiEmptyState>
  </main>

  <main v-else class="px-4 pt-4 max-w-xl mx-auto space-y-8" :class="isParticipant && (confirmed || pending.canAnswer) ? 'pb-40' : 'pb-12'">
    <!-- 불러오는 중 -->
    <div v-if="isLoading" class="space-y-4 pt-6">
      <UiSkeleton class="h-8 w-1/2 mx-auto" />
      <UiSkeleton class="h-40 w-full" />
    </div>

    <template v-else>
      <!-- 결과 한 줄 + 점수판: 이 앱에서 감정이 가장 실리는 순간이라 글자와 숫자로 크게 -->
      <section>
        <!-- 이긴 순간: 매치 얼굴이 통통 튀어 오른다 -->
        <VerdictFace v-if="headline.mark && isParticipant" win :live="celebrate" :tier="championUser?.id === currentUserId ? 3 : 1" :size="64" class="mb-4" />
        <!-- 진 순간에도 같은 얼굴이 곁에 있다. 표정만 담담하게 (11/3, essence: 진 판도 기록, 다음 판) -->
        <VerdictFace v-else-if="headline.line && isParticipant" :size="64" class="mb-4" />
        <p class="text-center t-caption">{{ game.rule?.ruleTitle }}<template v-if="playedOn"> · {{ playedOn }}</template></p>
        <h1 class="t-display text-center mt-3 feel-rise" :class="headline.tone"><span :class="headline.mark ? (celebrate ? 'hl hl-draw' : 'hl') : ''">{{ headline.text }}</span></h1>
        <!-- 증인: 결과를 낸 순간 중계를 보던 관중 (docs/live-spectator-review.md C) -->
        <p v-if="witnesses" class="t-caption text-center mt-1">관중 {{ witnesses }}명이 지켜본 경기</p>
        <!-- 이 경기로 바뀐 내 실력 점수: 이긴 사람이 가장 먼저 궁금한 숫자라 결과 바로 밑에 -->
        <p v-if="myRating && confirmed && !myRating.provisional" class="mt-3 flex items-baseline justify-center gap-2 feel-rise feel-rise-2" :aria-label="`실력 점수 ${myRating.before}에서 ${withRo(myRating.after)}`">
          <span class="t-caption">실력 점수</span>
          <span class="t-heading tabular-nums">{{ myRating.before }} → {{ myRating.after }}</span>
          <span class="t-label tabular-nums" :class="ratingDelta > 0 ? 'text-signal-fg' : ''">{{ ratingDelta > 0 ? `+${ratingDelta}` : ratingDelta === 0 ? "±0" : ratingDelta }}</span>
        </p>
        <!-- 첫 몇 판은 점수가 크게 움직인다. 숫자(첫 판에 -162)를 보여 주면 이긴 쪽은 착각하고 진 쪽은 상처받는다 (UX ④: 숫자 대신 한 줄) -->
        <p v-if="myRating && confirmed && myRating.provisional" class="t-caption text-center mt-3">{{ ratingSoon(myRating.gamesLeft || 1) }}</p>

        <!-- 참가자 투표 중이면 자기 말고 한 명 뽑기, 셋 이상이 각자면 등수 표 -->
        <ResultRanking
          v-if="peerVoting || format === 'FREE_FOR_ALL'"
          :peer-voting="peerVoting"
          :format="format"
          :ranking="ranking"
          :current-user-id="currentUserId"
          :peer-votes="peerVotes"
          :side-count="resSides.length"
          :my-peer-vote="myPeerVote"
          :is-participant="isParticipant"
          :voting="voting"
          :places-entered="placesEntered"
          @vote="peerVote"
        />
        <ResultScoreboard v-else :sides="sides" :set-results="setResults" :winner-idx="winnerIdx" :big-score="bigScore" :set-left="setLeft" :set-right="setRight" />
        <!-- 확정된 결과에는 그렇다고 적는다: 기록에 남은 정식 결과다 (quality-rules S7-2). 아직 아닌 결과는 아래 '확인을 기다려요' 카드가 말한다 -->
        <p v-if="confirmed && !disputed && !peerVoting" class="t-micro text-center mt-6 flex items-center justify-center gap-1"><UiIcon name="circle-check" aria-hidden="true" />확정된 결과{{ confirmedAt ? ` · ${matchTime(confirmedAt)}` : '' }}</p>
        <!-- 다음 판: 이기든 지든 같은 규칙으로 바로. 점수(이 화면의 답) 바로 밑에 둔다: 예전엔 버튼이 점수보다 위였다 (quality-rules H-5) -->
        <template v-if="isParticipant && confirmed && !disputed && !peerVoting">
          <p v-if="headline.line" class="t-body text-center mt-8">{{ headline.line }}</p>
          <!-- 이긴 판에는 버튼이 셋이라 390폭에서 한 줄에 다 들어가지 않는다: 글자를 꺾지 않고 줄을 넘긴다 ("홈으/로"로 꺾였다) -->
          <div class="flex flex-wrap justify-center gap-2 mt-4 [&>*]:whitespace-nowrap">
            <!-- 1:1이면 이 상대와 다시: 예전엔 아무나 모집하는 새 경기를 열었다. 소식의 '도전'과 같은 '나랑도해'로 그 사람에게 (목적 판정 11/11 5번) -->
            <UiButton v-if="rematchTarget" size="sm" variant="tonal" icon="rotate-right" :loading="rematching" @click="rematch">{{ rematchTarget.nickname }}님과 한 판 더</UiButton>
            <UiButton v-else size="sm" variant="tonal" icon="rotate-right" :to="`/create-game?ruleId=${game.rule?.id}`">한 판 더</UiButton>
            <!-- 이긴 순간이 자랑하고 싶은 때다: 오른쪽 위 아이콘 말고 이름 붙은 버튼으로 (quality-rules D-1) -->
            <UiButton v-if="headline.mark" size="sm" variant="secondary" icon="share" @click="onShare">결과 자랑하기</UiButton>
            <!-- 다 끝났으면 홈으로 한 번에 (탭이 없는 화면이라 뒤로를 여러 번 눌렀다, 11/11) -->
            <UiButton size="sm" variant="ghost" icon="home" to="/">홈으로</UiButton>
          </div>
        </template>
      </section>

      <!-- 끝내 맞지 않은 결과 -->
      <UiCard v-if="disputed" class="flex items-start gap-3">
        <span class="w-10 h-10 rounded-full bg-surface-2 text-fg-muted flex items-center justify-center flex-shrink-0" aria-hidden="true">
          <UiIcon name="fas fa-triangle-exclamation" />
        </span>
        <div class="min-w-0">
          <p class="t-heading">결과가 끝내 맞지 않았어요</p>
          <p class="t-caption mt-0.5">세 번 돌려보내서 이 경기는 전적과 실력 점수에 남기지 않아요. 운영진이 확인할게요.</p>
        </div>
      </UiCard>

      <!-- 상대 확인을 기다리는 결과 -->
      <UiCard v-else-if="!confirmed" class="space-y-3">
        <div class="flex items-start gap-3">
          <span v-if="!pending.canAnswer" class="w-10 h-10 rounded-full bg-surface-2 text-fg-muted flex items-center justify-center flex-shrink-0" aria-hidden="true">
            <UiIcon name="fas fa-hourglass-half" />
          </span>
          <div class="min-w-0">
            <p class="t-heading">{{ pending.title }}</p>
            <p class="t-caption mt-0.5">{{ pending.description }}</p>
          </div>
        </div>
        <UiButton v-if="pending.canAnswer" variant="ghost" block @click="showCounter = true">점수 고쳐 보내기</UiButton>
        <!-- 낸 사람도 상대가 확인하기 전에는 고친다 (11/14: 잘못 넣은 점수를 고칠 길이 없었다). 투표로 정하는 경기는 빼고 -->
        <UiButton v-else-if="pending.canAmend" variant="ghost" block @click="showAmend = true">점수 고쳐 다시 내기</UiButton>
      </UiCard>

      <!-- 결과 화면 스크린샷 (다른 게임 안에서 한 경기, 9번). 누르면 크게 -->
      <a v-if="proofUrl" :href="proofUrl" target="_blank" rel="noopener" class="block">
        <p class="t-caption mb-2">결과 화면 스크린샷</p>
        <img :src="proofUrl" alt="결과 화면 스크린샷" class="w-full max-h-80 object-contain rounded-xl bg-surface-2" loading="lazy" />
      </a>

      <!-- 새 챔피언 -->
      <UiCard v-if="championUser" class="flex items-center gap-3">
        <!-- 내가 챔피언 자리를 차지한 순간은 매치가 신나게 (docs/mascots.md 이긴 순간). 남이 차지했으면 왕관만 -->
        <MatchMascot v-if="championUser.id === currentUserId" who="match" mood="cheer" :size="40" aria-hidden="true" />
        <span v-else class="w-10 h-10 rounded-full bg-signal text-signal-on flex items-center justify-center flex-shrink-0" aria-hidden="true">
          <UiIcon name="crown" />
        </span>
        <div class="min-w-0">
          <p class="t-heading">{{ championUser.id === currentUserId ? '새 챔피언이 됐어요' : `${championUser.nickname}님이 새 챔피언이에요` }}</p>
          <p class="t-caption mt-0.5">이 규칙의 챔피언은 다음 승자에게 넘어가요</p>
        </div>
      </UiCard>

      <!-- 할 일(평가)이 먼저, 사진은 고를 사람만. 이미 평가한 경기는 묻지 않는다 -->
      <ResultReviewForm v-if="canReview" :rv="rv" :opponent-name="opponent.nickname" :venue="game?.venue" />
      <!-- 평가를 보냈으면 칸을 접고 이 화면에 남는다 (예전엔 내 프로필로 데려갔다) -->
      <UiCard v-if="reviewSent" class="text-center py-5">
        <p class="t-heading">평가를 보냈어요</p>
        <p class="t-caption mt-1">상대 프로필의 받은 별점에 더해져요</p>
      </UiCard>

      <ResultMediaSection v-if="canReview || photoOnly" :media="media" :photo-only="photoOnly" />

      <!-- 관중이 찍은 장면: 선수·관중 모두 본다. 관중은 끝나고 하루 안까지 올린다 -->
      <!-- AI의 경기에는 현장이 없다: 관중 사진을 받지 않는다 (docs/ai-residents.md 6, 사람이 찾아가지 않게) -->
      <LiveMediaStrip v-if="game?.venue === 'IN_PERSON' && !aiGame" :game-id="Number(gameId)" />

      <!-- 친구 (공유는 위 막대로 옮겼다) -->
      <div class="flex gap-2">
        <!-- 이미 친구면 숨기고, 보냈으면 '요청 보냄' (예전엔 친구 사이에도 늘 '친구 요청'이 보였다) -->
        <UiButton v-if="isParticipant && format === 'DUEL' && friendState && !friendState.isFriend" variant="secondary" icon="fas fa-user-plus" class="flex-1" :disabled="friendState.sent" @click="sendFriendRequest">{{ friendState.sent ? '요청 보냄' : friendState.received ? '친구 수락' : '친구 추가' }}</UiButton>
      </div>

    </template>
  </main>

  <!-- 하단 고정: 확인할 사람은 확인, 확정된 뒤에는 참가자만 평가 제출 -->
  <div v-if="pending.canAnswer && !isLoading" class="bottom-bar fixed bottom-0 inset-x-0 z-nav bg-canvas border-t border-line pb-safe">
    <div class="max-w-xl mx-auto px-4 py-3">
      <UiButton block size="lg" :loading="isAnswering === 'confirm'" @click="confirmResult">결과가 맞아요</UiButton>
    </div>
  </div>
  <!-- 평가 보내기는 별을 다 누른 순간 아래에서 올라온다. 그 전에는 꺼진 막대로 화면을 가리지 않는다 (11/3) -->
  <Transition name="ui-sheet">
    <div v-if="canReview && !isLoading && !resultError && review.manner && review.performance" class="bottom-bar fixed bottom-0 inset-x-0 z-nav bg-canvas border-t border-line pb-safe">
      <div class="max-w-xl mx-auto px-4 py-3">
        <UiButton block size="lg" :loading="isSubmitting" @click="submitReviewAndGoHome">평가 보내기</UiButton>
      </div>
    </div>
  </Transition>

  <!-- 내가 낸 결과 고쳐 다시 내기 -->
  <ResultEntrySheet
    v-model="showAmend"
    amend
    counter
    :game-id="gameId"
    :opponent-name="format === 'TEAMS' ? '상대 팀' : opponent.nickname"
    :initial="mySetScores"
    :format="format"
    :sides="resSides"
    :my-side="mySide"
    :my-name="format === 'TEAMS' ? '우리 팀' : '나'"
    @submitted="onCountered"
  />
  <!-- 돌려보내기: 내가 생각하는 점수를 낸다 -->
  <ResultEntrySheet
    v-model="showCounter"
    counter
    :game-id="gameId"
    :opponent-name="format === 'TEAMS' ? '상대 팀' : opponent.nickname"
    :initial="mySetScores"
    :format="format"
    :sides="resSides"
    :my-side="mySide"
    :my-name="format === 'TEAMS' ? '우리 팀' : '나'"
    :warning="rejectsLeft <= 1 ? '이번에 돌려보내면 결과가 끝내 맞지 않은 것으로 보고 이 경기는 기록하지 않아요' : ''"
    @submitted="onCountered"
  />

  <!-- 숨겨진 카메라·동영상 입력 -->
  <input ref="cameraInputRef" type="file" accept="image/*" capture="environment" class="hidden" @change="onCameraChange" />
  <input ref="videoInputRef" type="file" accept="video/*" capture="environment" class="hidden" @change="onVideoChange" />
  <!-- 확정된 경기: 인스타 스토리·링크·글자로 보내기 (소식과 같은 시트) -->
  <ShareSheet :post="sharePost" :my-id="currentUserId || null" @close="sharePost = null" />
  </div>
</template>


<script setup>
// 경기 결과: 누가 이겼나 → 사진 고르기 → 상대·규칙 평가 → 보내기. 평가는 경기에 뛴 사람에게만 보인다
// 결과 읽기는 useGameResult, 평가는 useResultReview, 사진·영상은 useResultMedia (12/26 나눔)

import { ref, onMounted, onUnmounted, computed } from 'vue'
import { feel } from '../../utils/feel'
import { useRoute } from 'vue-router'
import api, { playWithMeTooAPI } from '../../api/api'
import { GET, POST } from '../../api/client'
import { refreshOnChange } from '../../websocket/userChannel'
import { useActiveGamePolling } from '../../composables/useActiveGamePolling'
import { matchTime, ratingSoon, who, withRo } from '../../utils/format'
import MatchMascot from '../../components/mascot/MatchMascot.vue'
import VerdictFace from '../../components/mascot/VerdictFace.vue'
import ResultEntrySheet from '../../components/game/ResultEntrySheet.vue'
import ResultRanking from '../../components/game/ResultRanking.vue'
import ResultScoreboard from '../../components/game/ResultScoreboard.vue'
import ResultReviewForm from '../../components/game/ResultReviewForm.vue'
import ResultMediaSection from '../../components/game/ResultMediaSection.vue'
import LiveMediaStrip from '../../components/live/LiveMediaStrip.vue'
import {
  UiButton, UiCard, UiEmptyState, UiIcon, UiIconButton, UiSkeleton, UiTopBar,
} from '../../components/ui'
import { shareGameInvite } from '../../utils/share'
import ShareSheet from '../../components/feed/story/ShareSheet.vue'
import { liveEnd } from '../../utils/liveActivity'
import { useToast } from '../../composables/useToast'
import { useGameResult } from '../../composables/useGameResult'
import { useResultReview } from '../../composables/useResultReview'
import { useResultMedia } from '../../composables/useResultMedia'

const { showToast } = useToast()
const route = useRoute()
const gameId = route.params.gameId

// 사진·영상 (점수판에서 찍어 이 기기에 담아 둔 것)
const media = useResultMedia(gameId)
const { cameraInputRef, videoInputRef, onCameraChange, onVideoChange } = media
const {
  game, user1, user2, setResults, winnerIdx, currentUserId, confirmed, confirmedAt, isAnswering, rejectsLeft,
  proofUrl, disputed, showCounter, showAmend, myRating, ratingDelta, serverCanReview, resultError, resultMissing, resultOffline, isLoading,
  format, resSides, placesEntered, peerVoting, peerVotes, myPeerVote, mySide, ranking, aiGame, isParticipant, opponent,
  championUser, sides, setLeft, setRight, bigScore, playedOn, headline, pending, mySetScores, load, celebrate, witnesses, loadWitnesses,
} = useGameResult(gameId, async () => {
  if (isParticipant.value) loadFriendState()
  // 저장된 사진 불러오기
  await media.loadPictures()
})
// 상대·규칙 평가
const rv = useResultReview(gameId, game, opponent, media.submitPictures)
const { isSubmitting, reviewSent, review, loadBeats, submitReviewAndGoHome } = rv

// 평가는 아직 안 남긴 1:1 경기에서만 묻는다 (이미 낸 사람에게 다시 묻지 않게)
const { pendingReviewGameIds } = useActiveGamePolling()
const canReview = computed(() => !reviewSent.value && isParticipant.value && confirmed.value && format.value === 'DUEL' && (serverCanReview.value || pendingReviewGameIds.value.includes(Number(gameId))))
// 평가 없이 사진만 올릴 수 있는 사람: 확정된 경기의 참가자 중 평가 칸이 없는 사람
const photoOnly = computed(() => !canReview.value && isParticipant.value && confirmed.value && !aiGame.value)

function retryLoad() {
  resultError.value = ''
  isLoading.value = true
  load().then(() => confirmed.value && loadBeats())
}

const voting = ref(null)
async function peerVote(targetId) {
  voting.value = targetId
  try {
    await POST('/api/games/{id}/result/peer-vote', { path: { id: Number(gameId) }, body: { targetId } })
    feel('success')
    await load()
  } catch (e) {
    showToast(e.response?.data?.message || '뽑지 못했어요')
  } finally {
    voting.value = null
  }
}
// 1:1 사람 상대면 '한 판 더'는 그 사람에게 (AI·팀·여럿은 같은 규칙으로 새 경기)
const rematchTarget = computed(() => (format.value === 'DUEL' && isParticipant.value && opponent.value?.id && !opponent.value.isBot ? opponent.value : null))
const rematching = ref(false)
async function rematch() {
  rematching.value = true
  try {
    await playWithMeTooAPI.sendRequest(rematchTarget.value.id, game.value.rule?.id)
    feel('tap')
    showToast(`${rematchTarget.value.nickname}님에게 한 판 붙자고 했어요. 받으면 메시지로 이어져요`)
  } catch (e) {
    showToast(e.response?.data?.message || '보내지 못했어요')
  } finally {
    rematching.value = false
  }
}

async function confirmResult() {
  isAnswering.value = 'confirm'
  try {
    await POST('/api/games/{id}/result/confirm', { path: { id: Number(gameId) } })
    feel('success')
    // 확인 칸이 사라지기만 하면 눌렸는지 모른다 (웹은 진동도 없다)
    showToast('확정했어요. 전적과 실력 점수에 반영돼요')
    await load()
  } catch (e) {
    showToast(e.response?.data?.message || '확인하지 못했어요. 다시 해 주세요')
  } finally {
    isAnswering.value = ''
  }
}

async function onCountered() {
  feel('success')
  await load()
  const by = format.value === 'TEAMS' ? '상대 팀이' : format.value === 'FREE_FOR_ALL' ? '다른 사람이' : `${opponent.value.nickname}님이`
  showToast(disputed.value ? '결과가 맞지 않아 이 경기는 기록하지 않아요' : `고친 결과를 보냈어요. ${by} 확인해요`)
}

let stopWatching = null
onMounted(() => {
  // 결과 화면이면 경기는 끝났다: 잠금화면 점수판을 끈다 (utils/liveActivity.ts)
  liveEnd(Number(gameId))
  // 소식 카드(이야기 줄)는 확정된 경기에만 있다. 확인 전에 부르면 404가 났다
  const withBeats = () => load().then(() => confirmed.value && loadBeats())
  withBeats()
  loadWitnesses()
  // 확인을 기다리는 동안 상대가 확인하거나 돌려보내면 다시 불러온다
  stopWatching = refreshOnChange(() => {
    if (!confirmed.value) withBeats()
  })
})
onUnmounted(() => stopWatching?.())

// 친구 요청
const friendState = ref(null)
const opponentId = () => (user1.value?.id === currentUserId.value ? user2.value?.id : user1.value?.id)
async function loadFriendState() {
  if (format.value !== 'DUEL' || !opponentId()) return
  friendState.value = (await api.get(`/api/friends/status/${opponentId()}`).catch(() => null))?.data ?? null
}
async function sendFriendRequest() {
  const received = friendState.value?.received
  try {
    // 상대가 먼저 보냈으면 받는다
    await api.post(received ? `/api/friends/accept/${opponentId()}` : `/api/friends/request/${opponentId()}`)
    showToast(received ? '친구가 됐어요' : '친구 요청을 보냈어요')
    friendState.value = { ...friendState.value, sent: !received, isFriend: !!received }
  } catch (e) {
    showToast(e?.response?.data?.message || '친구 요청을 보내지 못했어요')
  }
}

// 경기 공유: 확정된 경기는 소식 카드로 시트를 연다(인스타 스토리 그림이 첫 줄). 확정 전이면 경기 링크
const sharePost = ref(null)
async function onShare() {
  if (confirmed.value && !disputed.value) {
    try {
      const { data } = await GET('/api/feed/game/{gameId}', { path: { gameId: Number(gameId) } })
      if (data) return void (sharePost.value = data)
    } catch {
      // 소식 카드가 없는 경기(봇 연습 등)는 아래 링크로
    }
  }
  const opponentName = who(user1.value.id === currentUserId.value ? user2.value : user1.value)
  const msg = await shareGameInvite(Number(gameId), `${opponentName}님과의 경기 결과`, { title: '결과 보내기', button: '결과 보기', place: 'game_result' })
  if (msg) showToast(msg)
}
</script>
