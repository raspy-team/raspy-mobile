<template>
  <div class="min-h-dvh bg-canvas">
    <UiTopBar :title="game?.title || '게임'" back>
      <!-- 결과 공유는 위 막대 아이콘 (애플식). 하루 퍼즐은 칸 그림, 나머지는 소식 카드 링크 -->
      <template #right>
        <UiIconButton v-if="result && DAILY_SHARE.includes(key) && result.myFeedback" icon="share" label="오늘 결과 공유" @click="shareDaily(result.myFeedback)" />
        <UiIconButton v-else-if="result && result.status === 'COMPLETED' && game?.dailyLimit !== 1" icon="share" label="결과 공유" :disabled="sharingResult" @click="openShare(result.gameId)" />
      </template>
    </UiTopBar>

    <main class="max-w-xl mx-auto px-4 pt-4 pb-16">
      <!-- 게임 첫 화면·결과도 당겨서 새로 고친다 (11/15 고병연). 푸는 중에는 당겨지지 않는다 -->
      <UiPullIndicator v-if="!play" :pull="pull" :refreshing="refreshing" />
      <!-- 시작 전 3·2·1: 끝날 때까지 문제를 가린다 -->
      <AppCountdown v-if="play && counting" :until="new Date(play.startedAt).getTime()" :offset="getOffset()" :opponent="play.opponent ? who(play.opponent) : undefined" @done="counting = false" />

      <!-- 플레이 중: 게임마다 다른 판 -->
      <AppGamePlayArea v-else-if="play" :game-key="key" :play="play" :submitting="submitting" :submit-error="submitError" :is-vote="isVote" :seconds-left="secondsLeft" @submit="submit" @submit-video="submitVideo" />

      <!-- 방금 끝낸 판 -->
      <template v-else-if="result">
        <AppGameResultCard
          :game-key="key" :game="game" :result="result" :won-seats="wonSeats" :improv-result="improvResult" :opponent-improv="opponentImprov" :improv-grade="improvGrade" :improv-best-before="improvBestBefore"
          :is-vote="isVote" :is-hero="isHero" :judge-name="judgeName" :can-challenge="canChallenge" :challenging="challenging" :sharing-result="sharingResult" :ladder-to="ladderTo" :ladder-name="ladderName"
          :challenge-sent-for="challengeSentFor" :canceling="canceling" :wait-story="waitStory" :story-failed="storyFailed" :story-file="storyFile"
          @send-challenge="sendChallenge" @open-share="openShare" @share-vote="shareVote" @cancel-waiting="cancelWaiting" @story="onStory"
        />
        <!-- 다음 행동은 결과 바로 밑에. 긴 답·한마디는 그 아래 -->
        <!-- 하루 한 판 게임(오늘의 초성)은 '한 판 더'를 눌러도 할 수 없어 빼고, 공유가 다음 행동이 된다 -->
        <UiButton v-if="game?.dailyLimit !== 1" block size="lg" class="mt-4" :loading="starting" :disabled="!game?.available" @click="start">{{ improvResult?.empty ? '다시 하기' : '한 판 더' }}</UiButton>
        <!-- 다 끝났으면 홈으로 한 번에 (탭이 없는 화면이라 뒤로를 여러 번 눌렀다, 11/11) -->
        <!-- '돌아가기'는 왼쪽 위 뒤로와 같은 일이라 뺐다 (quality-rules R-1). 뒤로 = 이 게임의 첫 화면, 아래 = 홈 -->
        <UiButton block variant="ghost" icon="home" class="mt-2" to="/">홈으로</UiButton>
        <!-- 학교 대항: 내 등급이 우리 학교 평균에 어떻게 들어갔나 (11/14, 다시 올 이유) -->
        <ImprovSchools v-if="key === 'improv' && improvResult && !improvResult.empty" class="mt-4" :grade="improvResult.grade" />
        <!-- 끝난 판은 소식 카드와 같은 그림·링크로 보낸다 (11/4 밤샘: 이기고 스토리에 올릴 길이 소식 탭에만 있었다) -->
        <!-- 임기응변은 한마디(등급·인물 반응)를 위 카드와 상황 카드에 나눠 보여 주므로 따로 두지 않는다 (등급이 두 번 보였다) -->
        <AppGameResultDetails :game-key="key" :game="game" :result="result" :improv-result="improvResult" :opponent-improv="opponentImprov" :is-vote="isVote" :is-hero="isHero" :judge-name="judgeName" />
      </template>

      <!-- 게임 첫 화면 -->
      <template v-else>
        <UiEmptyState v-if="missing" class="pt-16" icon="fas fa-circle-xmark" title="없는 게임이에요" description="주소가 바뀌었거나 사라진 게임이에요">
          <UiButton class="mt-4" to="/games">게임 목록 보기</UiButton>
        </UiEmptyState>
        <UiEmptyState v-else-if="loadFailed" class="pt-16" icon="fas fa-triangle-exclamation" title="게임을 불러오지 못했어요" description="잠시 뒤 다시 해 주세요">
          <UiButton class="mt-4" @click="retry">다시 시도</UiButton>
        </UiEmptyState>
        <div v-else-if="!game" class="space-y-3">
          <UiSkeleton class="h-28 w-full" />
          <UiSkeleton class="h-14 w-full" />
        </div>
        <template v-else>
          <!-- 위쪽 칸(친구와의 승부)이 도착한 뒤 한 번에 그린다: 늦게 끼어들어 '한 판 하기'가 손가락 밑에서 274px 밀렸다 (quality-rules T-2) -->
          <div v-if="!settled" class="space-y-3" role="status" aria-label="불러오는 중">
            <UiSkeleton class="h-32 w-full rounded-xl" />
            <UiSkeleton class="h-[52px] w-full rounded-xl" />
            <p class="late-note t-caption text-center pt-2">내 기록을 불러오는 중이에요</p>
          </div>
          <div v-show="settled">
          <!-- 가입 전 한 판을 하고 막 가입한 사람: 그 판이 어디 갔는지 먼저 (3-5 걷기 P5: "내 4등급은? 60은 뭐지") -->
          <JoinedFromCard v-if="joinedFrom" :joined-from="joinedFrom" :versus-count="versusCount" />
          <!-- 가입 전 도전장으로 붙은 친구(아직 손님)와의 승패·친구 답 (11/14 초대받은 1:1) -->
          <ImprovVersus v-if="key === 'improv'" ref="versusRef" class="mb-4" @loaded="(rows) => (versusCount = rows.length)" />
          <!-- 처음 해 보는 게임: 회색 한 줄 + 버튼뿐이라 화면의 80%가 비었다 (11/14 전수 평가). 임기응변 첫 화면처럼 얼굴·큰 한마디·어떻게 하나 -->
          <AppGameIntroCard :game-key="key" :game="game" :played="played" :joined-from="joinedFrom" />
          <!-- 하루 한 번 게임을 오늘 이미 냈으면 버튼 대신 한 줄 (누르면 '오늘은 다 했어요'만 떴다, 11/5 밤샘 C 검토) -->
          <p v-if="dailyDone" class="t-body text-center mt-5">오늘 몫을 냈어요. 새 문제는 내일 0시에 나와요</p>
          <UiButton v-else block size="lg" class="mt-4" :loading="starting" :disabled="!game.available" @click="start">{{ ladderTo && !noLadder ? `${ladderName}님과 한 판` : '한 판 하기' }}</UiButton>
          <p v-if="!game.available" class="t-caption text-center mt-2">준비 중인 게임이에요</p>
          <ImprovPulse v-if="key === 'improv' && !joinedFrom" />
          <!-- 막 가입한 사람이 나갈 길이 뒤로 화살표뿐이었다: 앱의 나머지로 (11/13 실제 기기 한 바퀴) -->
          <UiButton v-if="joinedFrom" block variant="ghost" class="mt-2" to="/">홈으로</UiButton>
          <p v-else class="t-caption text-center mt-2">
            <!-- 하루 한 판 퍼즐은 상대를 기다리는 게 아니라 같은 문제를 푼 사람들과 견준다 -->
            <!-- 도전장이 없는 게임(공유 판·실시간 대전)으로 '○○님에게 도전'이 왔으면 처음부터 그렇다고 말하고 그냥 한 판 (목적 판정 11/11 부분 2: 누를 수 있는 버튼이 늘 거절했다) -->
            <template v-if="noLadder">이 게임은 보내기가 없어요 · 그냥 한 판 해요</template>
            <!-- 실시간은 버튼이 이미 '○○님과 한 판'이라 같은 말을 다시 쓰지 않는다 (11/13 실제 기기 한 바퀴: 프로필에서 상대를 골라 왔는데 버튼은 '한 판 하기'였다) -->
            <template v-else-if="ladderTo && game.playMode === 'REALTIME'">누르면 {{ ladderName }}님에게 바로 알림이 가요</template>
            <template v-else-if="ladderTo && fromFeed">한 판 하면 {{ ladderName }}님에게 같은 {{ key === 'improv' ? '상황으로' : '문제로' }} 한 판 붙자고 해요</template>
            <template v-else-if="ladderTo">한 판 하면 {{ ladderName }}님에게 같은 {{ key === 'improv' ? '상황으로' : '문제로' }} 도전장이 가요</template>
            <template v-else-if="game.dailyLimit === 1">하루 한 번</template>
            <!-- 처음 하는 사람에게는 한 번뿐인 것을 시작 전에 말한다: 시간 제한과 고칠 수 없음 (quality-rules G6-5). 해 본 사람에게는 되풀이하지 않는다 -->
            <template v-else-if="!played && game.playMode === 'NON_REALTIME' && game.timeLimitSeconds && key !== 'improv'">제한 시간 {{ limitText }} · 한 번 내면 고칠 수 없어요</template>
            <!-- '하루 20판'은 다 할 사람이 없는 수라 정보가 아니다. 한도에 닿으면 서버가 말한다 (목적 판정 11/11 부분 2) -->
          </p>
          <p v-if="startError" class="t-caption text-danger text-center mt-2">{{ startError }}</p>
          <!-- 내기가 실패해도 쓴 답을 잃지 않는다: 같은 판에 같은 답을 다시 낸다 (경로 2 리뷰 N10, 가로 훑기 4절). 예전엔 '다시 열어 이어서 낼 수 있어요'라 했지만 다시 열면 빈 칸이었다 -->
          <UiButton v-if="pendingSubmit" block variant="secondary" class="mt-2" :loading="submitting" @click="resubmit">쓴 답 다시 내기</UiButton>

          <AppGameDuelLists
            v-model:tab="tab" :game-key="key" :game="game" :played="played" :unfinished="unfinished" :finished="finished" :votes="votes" :tabs="tabs" :is-vote="isVote" :judge-name="judgeName" :can-resume="canResume"
            @open-unfinished="openUnfinished" @open="(d) => (result = d)" @voted="(i, c) => (votes[i] = c)"
          />
          </div>
        </template>
      </template>
    </main>
    <StoryLinkGuide v-model="guideOpen" :line="waitStory ? '친구가 그 링크로 풀면 나와 승패가 나요' : undefined" @go="guideGo" />
    <ShareSheet v-if="sharePost" :post="sharePost" :my-id="myId" @close="sharePost = null" />
  </div>
  <SaveImageSheet :src="saveView" @close="saveView = null" />
</template>

<script setup lang="ts">
// 앱 게임 한 개 (/play/:key): 대결 시작 → 3·2·1 → 플레이 → 결과. 아래에 내 대결과 기록 순위
// 대결 결과 알림을 누르면 ?duel={id}로 들어와 그 결과를 바로 보여준다
// 상태·흐름은 useAppGame, 보내기는 useAppGameShare, 화면 조각은 components/appgame/AppGame* (12/26 나눔)
import { onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import { confirmDialog } from '@/composables/useConfirm'
import { useSettled } from '@/stores/net'
import { who } from '@/utils/format'
import { liveRoute } from '@/utils/battle'
import { canResumeDuel } from '@/utils/appGame'
import { confirmLeave } from '@/utils/backNav'
import { usePullToRefresh } from '@/composables/usePullToRefresh'
import { GET, POST } from '@/api/client'
import { refreshOnChange } from '@/websocket/userChannel'
import { errorMessage } from '@/utils/errorMessage'
import { DAILY_SHARE } from '@/utils/appGameText'
import { useAppGame, type Duel } from '@/composables/useAppGame'
import { useAppGameShare } from '@/composables/useAppGameShare'
import { useJoinedFrom } from '@/composables/useJoinedFrom'
import { useToast } from '@/composables/useToast'
import SaveImageSheet from '../../components/share/SaveImageSheet.vue'
import StoryLinkGuide from '../../components/share/StoryLinkGuide.vue'
import AppCountdown from '../../components/appgame/AppCountdown.vue'
import AppGamePlayArea from '../../components/appgame/AppGamePlayArea.vue'
import AppGameResultCard from '../../components/appgame/AppGameResultCard.vue'
import AppGameResultDetails from '../../components/appgame/AppGameResultDetails.vue'
import AppGameIntroCard from '../../components/appgame/AppGameIntroCard.vue'
import AppGameDuelLists from '../../components/appgame/AppGameDuelLists.vue'
import JoinedFromCard from '../../components/appgame/JoinedFromCard.vue'
import ImprovVersus from '../../components/appgame/ImprovVersus.vue'
import ImprovSchools from '../../components/appgame/ImprovSchools.vue'
import ImprovPulse from '../../components/appgame/ImprovPulse.vue'
import { UiButton, UiEmptyState, UiPullIndicator, UiIconButton, UiSkeleton, UiTopBar } from '../../components/ui'
// 공유 시트(스토리 그림 찍기 포함, 압축 100KB 넘음)는 처음 열 때 받는다. 화면을 열 때마다 받아 첫 화면을 늦췄다 (11/11 몸과 시간)
const ShareSheet = defineAsyncComponent(() => import('../../components/feed/story/ShareSheet.vue'))

const settled = useSettled()
const {
  route, router, key, game, played, duels, play, counting, getOffset, result, ladderTo, ladderName, fromFeed,
  limitText, wonSeats, improvBestBefore, votes, isVote, unfinished, finished, dailyDone, tab, tabs, noLadder,
  starting, submitting, startError, submitError, missing, loadFailed, load, begin, start, submit, resubmit, submitVideo,
  pendingSubmit, secondsLeft, myId, improvResult, opponentImprov, improvGrade, isHero, judgeName,
} = useAppGame()
// 푸는 중에 뒤로를 잘못 누르면 쓰던 답이 말없이 사라졌다: 한 번 묻는다 (11/15 뒤로 가기 훑기). 판의 시간은 서버가 재므로 나가도 계속 간다
confirmLeave(router, () => !!play.value && !submitting.value, () => confirmDialog({ title: '푸는 중인 판을 나갈까요?', message: '쓰던 답은 사라지고 시간은 계속 가요. 시간 안에 돌아오면 이어서 할 수 있어요', confirmText: '나가기', cancelText: '계속하기', danger: true }))
const { showToast } = useToast()
const { pull, refreshing } = usePullToRefresh(() => (play.value ? Promise.resolve() : load().catch(() => {})))
const {
  challenging, canChallenge, challengeSentFor, canceling, cancelWaiting, sendChallenge, shareDaily,
  sharePost, sharingResult, openShare, shareVote, storyFile, storyFailed, waitStory, guideOpen, onStory, guideGo, saveView,
} = useAppGameShare({ router, key, game, result, ladderTo, isVote, isHero, improvResult })
const { versusRef, versusCount, joinedFrom } = useJoinedFrom(key.value)

/**
 * 주소의 ?challenge·?resume를 지운다 (새로고침해도 다시 받지 않게).
 * router.replace를 쓰면 화면이 주소마다 새로 만들어져(App.vue) 방금 받은 판이 사라진다
 */
function dropQuery() {
  window.history.replaceState(window.history.state, '', route.path)
}

function closeResult() {
  result.value = null
  if (route.query.duel) router.replace({ query: {} })
}

// 끝나지 않은 실시간 판은 결과 카드 대신 그 판으로 (대기실·대전 화면)
// 새로고침·뒤로 가기로 판을 놓쳤으면 내지 않은 판을 이어서 한다 (서버가 같은 판을 돌려준다).
// 예전에는 빈 결과 카드('상대를 찾고 있어요', 0점)가 떠서 낸 것처럼 보였다
function canResume(d: Duel) {
  return canResumeDuel(d, Date.now() + getOffset())
}
function openUnfinished(d: Duel) {
  if (d.playMode === 'REALTIME') router.push(liveRoute(d.key))
  else if (canResume(d)) start()
  else result.value = d
}

let stop: (() => void) | undefined
onMounted(async () => {
  try {
    await load()
  } catch {
    loadFailed.value = true
    return
  }
  // 도전 링크로 왔으면 그 문제로 바로 시작
  const challengeId = Number(route.query.challenge)
  if (challengeId) {
    try {
      begin((await POST('/api/app-games/challenges/{gameId}/accept', { path: { gameId: challengeId } })).data)
    } catch (e) {
      startError.value = errorMessage(e, '받지 못했어요')
    }
    dropQuery()
  }
  // 내 경기의 '이어서 하기'로 왔으면 내지 않은 판을 바로 이어서 (서버가 같은 판을 돌려준다)
  if (route.query.resume) {
    dropQuery()
    await start()
  }
  // 홈 '한 판 더'(?again=1): 게임 첫 화면을 거치지 않고 바로 판으로 (경로 4 리뷰 G3)
  if (route.query.again && !play.value && !result.value) {
    dropQuery()
    await start()
  }
  const duelId = Number(route.query.duel)
  if (duelId) {
    // 알림의 대결이 없어졌거나 내 것이 아니면 알리고 게임 화면에 둔다 (예전엔 잡히지 않은 오류로 아래 등록까지 멈췄다)
    try {
      result.value = duels.value.find((d) => d.gameId === duelId)
        ?? (await GET('/api/app-games/duels/{gameId}', { path: { gameId: duelId } })).data
    } catch (e) {
      showToast((e as { response?: { data?: { message?: string } } }).response?.data?.message || '그 경기를 찾지 못했어요')
      router.replace({ query: {} })
    }
  }
  // 상대가 플레이해서 결과가 나오면 서버가 신호를 보낸다
  stop = refreshOnChange(() => {
    if (!play.value) load().catch(() => {})
  })
})
onBeforeUnmount(() => stop?.())
async function retry() {
  loadFailed.value = false
  try { await load() } catch { loadFailed.value = true }
}
</script>
