<template>
  <FreeForAllBoard
    v-if="game && game.format === 'FREE_FOR_ALL'"
    :game="game"
    :elapsed-time-str="elapsedTimeStr"
    @back="goBack"
    @result="showResultEntry = true"
    @cancel="openConfirm('경기를 취소할까요?', cancelGame, '사람이 다 안 왔거나 못 하게 됐을 때 써요. 기록에 남지 않아요.', '경기 취소')"
  />

  <div v-else-if="game && user1 && user2" class="h-dvh flex flex-col bg-canvas text-fg overflow-hidden pt-safe pb-safe">
    <!-- 위: 뒤로 · 규칙 이름 · 더보기 하나. 이름 없는 아이콘을 늘어놓지 않고, 자주 안 쓰는 일은 이름을 단 목록으로 (11/3) -->
    <header class="flex items-center gap-1 px-2 h-14 flex-shrink-0">
      <UiIconButton icon="fas fa-chevron-left" label="뒤로" @click="goBack" />
      <h1 class="flex-1 min-w-0 truncate text-base font-semibold tracking-[-0.02em]">{{ game.rule?.ruleTitle }}</h1>
      <UiIconButton icon="ellipsis" label="더보기" @click="showMenu = true" />
    </header>
    <!-- 관중: 지금 보는 사람 수 (누르면 중계). 응원은 소리로, 세트가 끝나면 한 장으로 (docs/live-spectator-review.md A·B) -->
    <!-- 보는 사람이 있다는 건 재미라 줄은 남긴다. 누르면 경기 중에 점수판을 떠나 연결이 끊겨 누르는 길은 뺐다 (목적 판정 11/11 5번) -->
    <p v-if="viewers" class="flex-shrink-0 mx-auto -mt-2 mb-1 t-micro tabular-nums inline-flex items-center gap-1">
      <span class="w-1.5 h-1.5 rounded-full bg-danger" aria-hidden="true"></span>관중 {{ viewers }}명이 보고 있어요
    </p>

    <!-- 규칙 요약 한 줄 + 시계 -->
    <section class="flex-shrink-0 text-center px-4">
      <p class="t-caption">
        <!-- '11점 선취 · 세트당 제한 없음'은 낱말이 어렵고 무엇이 없는지 몰랐다. 지금 몇 세트째 · 몇 점 먼저 · (있을 때만) 세트마다 시간 (11/5 밤샘 C) -->
        {{ [
          game.rule?.setsToWin > 1 ? `${currentSet}/${game.rule.setsToWin}세트` : null,
          game.rule?.pointsToWin == -1 ? null : `${game.rule?.pointsToWin}점 먼저`,
          game.limitSeconds != null && game.limitSeconds !== -1 && limitTimeStr ? `세트마다 ${limitTimeStr}` : null,
        ].filter(Boolean).join(' · ') }}
      </p>
      <p class="mt-2 text-4xl font-bold tabular-nums" :class="isOvertime ? 'text-danger-fg' : 'text-fg'">{{ elapsedTimeStr }}</p>
      <p v-if="isOvertime" class="text-sm text-danger-fg mt-1">시간이 지났어요 · 추가 시간</p>
      <!-- 다른 게임 안에서 하는 경기: 그 게임 아이디를 시트로 (9번) -->
      <UiButton v-if="game.rule?.extGame" variant="ghost" size="sm" icon="gamepad" class="mt-1" @click="showExtIds = true">{{ game.rule.extGameLabel || '게임' }} 아이디</UiButton>
    </section>

    <!-- 점수판: 선수 칸 전체가 +1 버튼 (경기 중에 대충 눌러도 되게 크게) -->
    <section class="flex-1 min-h-0 grid grid-cols-2 gap-3 px-4 py-4">
      <ScoreSide
        v-for="side in sides"
        :key="side.idx"
        :side="side"
        :locked="scoreLocked"
        :set-dots="setDots"
        :first-hint="!currentScore1 && !currentScore2"
        @score="(d) => socket_sendScore(side.idx, d)"
      />
    </section>

    <!-- 아래: 다음 단계 둘만. 되돌릴 수 없는 '취소·처음부터'는 손이 자주 가는 이 줄에 두지 않고 더보기로 -->
    <footer class="flex-shrink-0 px-4 pb-4 flex gap-2">
      <!-- 한 세트짜리 규칙은 세트를 끝내는 게 곧 경기를 끝내는 것이라 숨긴다 (UX ④) -->
      <UiButton v-if="(game.rule?.setsToWin || 1) > 1 && !isSetOver && !isGameOver && !isCountingDown" size="lg" variant="secondary" class="flex-1" @click="manualFinishSet">세트 끝내기</UiButton>
      <!-- 점수를 내는 동안 주 행동은 점수 칸이다. 경기 끝내기는 승부가 난 뒤에만 채운 버튼으로 (0:0에도 가장 눈에 띄어 잘못 누르기 쉬웠다, 11/5 밤샘 C) -->
      <UiButton size="lg" :variant="isGameOver ? 'primary' : (game.rule?.setsToWin || 1) > 1 && !isSetOver ? 'ghost' : 'secondary'" class="flex-1" @click="isGameOver ? socket_finishGame() : openConfirm('경기를 끝낼까요?', socket_finishGame, `지금 점수로 결과를 내요. ${game.format === 'TEAMS' ? '상대 팀' : user2.nickname + '님'}이 확인하면 기록돼요.`, '경기 끝내기', false)">
        경기 끝내기
      </UiButton>
    </footer>

    <ScoreboardMenuSheet
      v-model="showMenu"
      :watch-off="watchOff"
      :sound-on="soundOn"
      :nothing-scored="nothingScored"
      @share-live="shareLive"
      @toggle-watch-off="toggleWatchOff"
      @toggle-sound="toggleSound"
      @rule="game.showRuleDetail = true"
      @log="showLogModal = true"
      @photo="triggerPhotoCapture"
      @video="triggerVideoCapture"
      @entry="showResultEntry = true"
      @reset="openConfirm('처음부터 다시 할까요?', socket_resetGame, '모든 점수와 세트가 지워져요.', '처음부터')"
      @cancel="openConfirm('경기를 취소할까요?', cancelGame, '상대가 안 왔거나 못 하게 됐을 때 써요. 기록에 남지 않아요.', '경기 취소')"
    />

    <!-- 세트 사이 라커룸: 그 세트 동안 관중이 보낸 응원 한 장 -->
    <UiSheet :model-value="!!lastBreak" title="관중석에서" @update:model-value="(v) => { if (!v) lastBreak = null }">
      <LiveBreakCard v-if="lastBreak" :data="lastBreak" :game-id="Number(gameId)" player />
    </UiSheet>
    <SetStartOverlay
      v-if="(showStartButton || (isSetOver && !isGameOver) || isCountingDown) && !showResultEntry"
      :is-counting-down="isCountingDown"
      :current-set="currentSet"
      :countdown="countdown"
      :current-score1="currentScore1"
      :current-score2="currentScore2"
      :user1-sets-won="user1SetsWon"
      :user2-sets-won="user2SetsWon"
      :format="game.format"
      :nothing-scored="nothingScored"
      @start="showStartButton ? socket_startSet() : socket_nextSet()"
      @entry="showResultEntry = true"
      @cancel="openConfirm('경기를 취소할까요?', cancelGame, '상대가 안 왔거나 못 하게 됐을 때 써요. 기록에 남지 않아요.', '경기 취소')"
    />

    <!-- 연결이 끊겼을 때 -->
    <div v-if="socketStatus !== 'connected'" class="fixed inset-x-0 top-0 z-toast pt-safe">
      <div class="mx-4 mt-2 rounded-xl bg-surface-2 border border-line-strong px-4 py-3 flex items-center gap-3 text-sm">
        <UiSpinner size="sm" class="text-fg-muted" label="다시 연결하는 중" />
        연결이 끊겼어요. 다시 연결되면 두 폰의 점수를 서버 기록으로 맞춰요. 그동안 점수는 잠가 둘게요
      </div>
    </div>

    <MatchModal v-if="game.showRuleDetail" :rule="game.rule" @close="game.showRuleDetail = false" />
  </div>
  <!-- 연결 오류로 못 불러왔으면 모집 카드로 보내지 않고 여기서 다시 (경로 5 리뷰 S5: 경기 중 새로 고침한 사람이 점수판을 잃었다) -->
  <div v-else-if="loadFailed" class="h-dvh flex flex-col items-center justify-center gap-3 bg-canvas pt-safe pb-safe px-8 text-center">
    <p class="t-heading">점수판을 불러오지 못했어요</p>
    <p class="t-caption">연결이 돌아오면 다시 눌러 주세요. 점수는 서버에 남아 있어요</p>
    <UiButton class="mt-2" @click="init">다시 시도</UiButton>
    <UiButton variant="ghost" @click="goBack">뒤로</UiButton>
  </div>
  <!-- 불러오는 동안 빈 화면이었다: '경기 시작'을 누르고 아무것도 없는 화면을 봤다 (목적 판정 11/11 5번) -->
  <div v-else class="h-dvh flex flex-col items-center justify-center gap-3 bg-canvas pt-safe pb-safe" aria-busy="true">
    <UiSpinner />
    <p class="t-caption">점수판을 여는 중이에요</p>
  </div>

  <!-- 숨겨진 카메라·동영상 입력 -->
  <input ref="cameraInputRef" type="file" accept="image/*" capture="environment" class="hidden" @change="onCameraChange" />
  <input ref="videoInputRef" type="file" accept="video/mp4,video/quicktime,video/*" class="hidden" @change="onVideoChange" />

  <UiSheet v-model="showExtIds" :title="game?.rule?.extGameLabel ? `${game.rule.extGameLabel} 아이디` : '게임 아이디'">
    <ExtGamePlayers v-if="showExtIds" :game-id="gameId" />
  </UiSheet>

  <ResultEntrySheet
    v-model="showResultEntry"
    :game-id="gameId"
    :format="game?.format"
    :sides="game?.sides || []"
    :my-side="mySideIndex"
    :my-name="game?.format === 'TEAMS' ? '우리 팀' : '나'"
    :opponent-name="user2?.nickname"
    :set-count="game?.rule?.setsToWin || 1"
    :proof="!!game?.rule?.extGame"
    @submitted="goToResult"
  />

  <GameLogSheet v-model="showLogModal" :logs="logs" />
</template>

<script setup>
// 점수판: 두 폰이 소켓으로 같은 점수를 본다. 점수·세트·시계는 useScoreboard, 관중은 useLiveCrowd, 사진·영상은 useGameMedia (12/26 나눔)
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { feel } from '../../utils/feel'
import { useRoute, useRouter } from 'vue-router'
import { returnBack } from '@/utils/backNav'
import api from '../../api/api'
import { getMyId } from '@/utils/me'
import { socket } from '../../websocket'
import LiveBreakCard from '../../components/live/LiveBreakCard.vue'
import MatchModal from '../../components/MatchModal.vue'
import ResultEntrySheet from '../../components/game/ResultEntrySheet.vue'
import ExtGamePlayers from '../../components/external/ExtGamePlayers.vue'
import FreeForAllBoard from '../../components/game/FreeForAllBoard.vue'
import ScoreboardMenuSheet from '../../components/game/ScoreboardMenuSheet.vue'
import SetStartOverlay from '../../components/game/SetStartOverlay.vue'
import { UiButton, UiIconButton, UiSheet, UiSpinner } from '../../components/ui'
import { confirmDialog } from '../../composables/useConfirm'
import { useToast } from '../../composables/useToast'
import { useScoreboard } from '../../composables/useScoreboard'
import { useLiveCrowd } from '../../composables/useLiveCrowd'
import { useGameMedia } from '../../composables/useGameMedia'
import { useWakeLock } from '../../composables/useWakeLock'
import ScoreSide from '../../components/game/ScoreSide.vue'
import GameLogSheet from '../../components/game/GameLogSheet.vue'

const route = useRoute()
const router = useRouter()
const { showToast } = useToast()
const gameId = route.params.gameId

const {
  game, currentSet, currentScore1, currentScore2, user1SetsWon, user2SetsWon, isSetOver, isGameOver,
  elapsedTimeStr, limitTimeStr, logs, user1, user2, mySideIndex, showStartButton, countdown, isCountingDown,
  sides, setDots, nothingScored, isOvertime,
  toLocalMs, startSet, addScore, manualFinishSet, applyManualFinishSet, applyFinish, startTimer, stopTimer, updateElapsed,
  addLog, syncClock, forgetStartedSet,
  applyDetail: applyBoard,
} = useScoreboard(gameId, { finishGame: () => socket_finishGame(), goToResult: () => goToResult(), send: (e) => sendOrWarn(e) })

// 관중 (docs/live-spectator-review.md A·B): 중계 채널을 함께 듣는다. 응원은 박수 소리, 세트가 끝나면 한 장
const { viewers, lastBreak, soundOn, watchOff, toggleWatchOff, toggleSound, listenCrowd, shareLive } = useLiveCrowd(gameId, () => game.rule?.ruleTitle)
// 사진·영상 찍기: 기기의 카메라 입력 하나로
const { cameraInputRef, videoInputRef, triggerPhotoCapture, triggerVideoCapture, onCameraChange, onVideoChange } = useGameMedia(gameId)
// 경기 중 화면이 꺼지지 않게 (점수를 누르는 사이 폰이 잠기면 경기 흐름이 끊긴다)
const { keepScreenOn } = useWakeLock()

// 소켓 연결 상태
const socketStatus = ref('connected') // 'connected', 'connecting', 'disconnected'
const chatRoomId = ref(null)
const showLogModal = ref(false)
const showResultEntry = ref(false)
const showExtIds = ref(false)
const showMenu = ref(false)

// 되돌리기 어려운 행동(처음부터, 경기 끝내기)은 한 번 더 묻는다
// 되돌릴 수 없는 일(취소·처음부터)은 빨간 글자로, 다음 단계(경기 끝내기)는 보통 글자로 묻는다
async function openConfirm(title, cb, message = '', confirmText = '확인', danger = true) {
  if (await confirmDialog({ title, message, confirmText, danger })) cb()
}

// 연결이 끊긴 동안에도 막는다: 누른 점수가 서버로 가지 않고 사라지기 때문
const scoreLocked = computed(() => isSetOver.value || isGameOver.value || isCountingDown.value || showStartButton.value || socketStatus.value !== 'connected')

function goToResult() {
  // 이미 이 경기 점수판을 떠났으면 그대로 둔다 (내가 끝내고 넘어간 뒤 '끝' 신호가 또 올 때)
  if (!router.currentRoute.value.path.endsWith(`/games/${gameId}/play`)) return
  // 결과에서 뒤로 가면 끝난 점수판이 아니라 그 전 화면으로
  router.replace(`/games/${gameId}/result`)
}

// 알림으로 바로 들어와 앱 안 기록이 없으면 갈 곳이 없었다 (경로 전부 훑기 5)
function goBack() {
  if (window.history.state?.back) router.back()
  else returnBack(router, '/game')
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    keepScreenOn() // 다른 앱에 다녀오면 화면 켜짐 유지가 풀린다
    // 페이지가 다시 활성화될 때 소켓 연결을 시도합니다.
    // socket.connect 내부 로직에 의해 이미 연결된 상태라면 아무 작업도 수행하지 않습니다.
    socket.connect(chatRoomId.value)

    updateElapsed()
    if (!isSetOver.value && !isGameOver.value) {
      startTimer()
    }
  }
}

const loadFailed = ref(false)
let socketReady = false
onMounted(() => {
  listenCrowd()
  init()
})

async function init() {
  // 옛 안드로이드·iOS 앱의 카메라 콜백은 뺐다: 옛 앱이 없고, Capacitor iOS는 UA에 raspy-ios가 붙어 없는 다리를 부르다 떨어졌다. 파일 입력 하나로 (목적 판정 11/11 5번)

  loadFailed.value = false
  const currentUserId = await getMyId().catch(() => null)

  // 시작 전 경기(신청만 있거나 승인 전)는 점수판이 없다: 경기 화면으로. 끝난 경기는 결과로 (11/4 밤샘)
  const res = await api.get(`/api/games/${gameId}/detail`).catch(() => null)
  if (!res) {
    loadFailed.value = true
    return
  }
  if (res.data.gameStatus != 'IN_PROGRESS') {
    // 결과 확인을 기다리는 경기도 결과로: 확인하러 온 사람이 모집 카드를 봤다 (목적 판정 11/11 5번)
    router.replace(['COMPLETED', 'RESULT_PENDING'].includes(res?.data.gameStatus) ? `/games/${gameId}/result` : `/games/${gameId}`)
    return
  }
  applyDetail(res.data, currentUserId)
  connectSocket()
}

// 서버 기록으로 점수판을 맞춘다 (처음 열 때, 다시 연결됐을 때, 처음부터 다시 신호를 받았을 때)
function applyDetail(data, currentUserId) {
  chatRoomId.value = data.chatRoomId
  applyBoard(data, currentUserId)
}

// 다시 연결됐을 때: 화면을 처음부터 다시 그리지 않고(다른 앱에 다녀올 때마다 깜빡였다) 서버 기록만 다시 받아 맞춘다
async function resync() {
  const currentUserId = await getMyId().catch(() => null)
  const res = await api.get(`/api/games/${gameId}/detail`).catch(() => null)
  if (!res) return
  if (res.data.gameStatus != 'IN_PROGRESS') {
    router.replace(['COMPLETED', 'RESULT_PENDING'].includes(res.data.gameStatus) ? `/games/${gameId}/result` : `/game`)
    return
  }
  applyDetail(res.data, currentUserId)
}

function connectSocket() {
  if (socketReady) return
  socketReady = true
  // 소켓 핸들러 등록
  socket.onConnecting(() => {
    socketStatus.value = 'connecting'
  })
  let everConnected = false
  socket.onConnected(() => {
    socketStatus.value = 'connected'
    // 끊긴 사이 상대 폰에서 오른 점수를 놓쳤을 수 있다. 다시 연결되면 서버 기록으로 맞춘다
    if (everConnected) resync()
    everConnected = true
  })
  socket.onDisconnected(() => {
    socketStatus.value = 'disconnected'
  })

  socket.onMessage((payload) => {
    if (payload.type === 'SCORE') {
      addScore(payload.targetId, payload.delta)
      addLog(payload)
    } else if (payload.type === 'SET') {
      // 시작 시각은 서버가 정한다. 보낸 시각(time)으로 이 폰 시계와의 차이를 다시 맞춘다
      if (payload.time) syncClock(payload.time)
      startSet(payload.setIndex || currentSet.value, payload.setStartedAt ? toLocalMs(payload.setStartedAt) : Date.now() + 5000)
      addLog(payload)
    } else if (payload.type === 'FINISH') {
      // 승부가 안 났으면 점수로 정하고 승자를 적는다
      applyFinish()
      addLog(payload)
      // 상대가 끝냈어도 결과 화면으로 간다. 거기서 결과를 확인(또는 돌려보내기)하고 평가한다
      // (전엔 점수판에 그대로 남아, 뒤로 가면 확인·평가 기회 없이 나가게 됐다)
      stopTimer()
      setTimeout(goToResult, 600)
    } else if (payload.type === 'END_SET') {
      if (payload.setIndex === currentSet.value && !isSetOver.value && !isGameOver.value) applyManualFinishSet()
      addLog(payload)
    } else if (payload.type === 'CANCELED') {
      showToast(`${payload.nickname}님이 경기를 취소했어요`)
      returnBack(router, '/game')
    } else if (payload.type === 'RESET') {
      // 처음부터 다시: 화면을 새로 그리지 않고 서버 기록(0:0, 1세트)으로 맞춘다
      forgetStartedSet()
      resync()
      addLog(payload)
    }
  })
  socket.connect(chatRoomId.value)

  document.addEventListener('visibilitychange', handleVisibilityChange)
  keepScreenOn()
}

function socket_sendScore(userIndex, scoreDelta) {
  const sent = socket.sendGameEvent(chatRoomId.value, {
    type: 'SCORE',
    userId: userIndex === 1 ? user1.value.id : user2.value.id,
    setIndex: currentSet.value,
    scoreDelta: scoreDelta,
  })
  if (sent) return feel(scoreDelta > 0 ? 'score' : 'tap')
  feel('error')
  showToast('연결이 끊겨 점수가 올라가지 않았어요. 연결되면 다시 눌러 주세요')
}

// 시작은 했지만 점수가 하나도 없을 때: 상대가 안 왔거나 못 하게 됐다. 기록에 남지 않는다
async function cancelGame() {
  try {
    await api.post(`/api/games/${gameId}/cancel`)
    showToast('경기를 취소했어요')
    returnBack(router, '/game')
  } catch (e) {
    showToast(e.response?.data?.message || '취소하지 못했어요')
  }
}


// 끊긴 동안 누르면 아무 일도 없어 고장 난 줄 알았다: 점수 칸처럼 다시 누르라고 알린다 (목적 판정 11/11 5번)
function sendOrWarn(event) {
  if (socket.sendGameEvent(chatRoomId.value, event)) return true
  feel('error')
  showToast('연결이 끊겼어요. 연결되면 다시 눌러 주세요')
  return false
}

function socket_startSet() {
  sendOrWarn({ type: 'START', setIndex: currentSet.value, userId: 0, scoreDelta: 0 })
}

function socket_nextSet() {
  sendOrWarn({ type: 'SET', setIndex: currentSet.value, userId: 0, scoreDelta: 0 })
}

function socket_finishGame() {
  sendOrWarn({ type: 'FINISH' })
}

function socket_resetGame() {
  sendOrWarn({ type: 'RESET' })
}

onUnmounted(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange)

  // 소켓 핸들러 정리. 메시지 처리기와 연결도 끊는다: 남겨 두면 점수판을 떠난 뒤에도 상대의 '경기 취소'·'처음부터 다시'가 지금 화면을 옮겼다 (경로 5 리뷰 S4)
  socket.onConnecting(null)
  socket.onConnected(null)
  socket.onDisconnected(null)
  socket.onMessage(null)
  socket.disconnect({ clearRoomId: true })
})
</script>
