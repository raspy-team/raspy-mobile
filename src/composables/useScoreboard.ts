// 점수판(GamePlayView)의 상태: 점수·세트·시계·카운트다운·경기 기록. 소켓 신호와 서버 기록을 이 규칙으로 맞춘다 (12/26 GamePlayView에서 옮김)
// 경기는 옛 api.js로 받아 타입이 없다
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ref, computed, reactive, watch, onUnmounted } from 'vue'
import api from '../api/api'
import { TEAM_NAMES } from '../utils/gameFormat'
import { liveEnd, liveSync } from '../utils/liveActivity'
import { feel } from '../utils/feel'
import { confirmDialog } from './useConfirm'

interface Hooks {
  /** 승부가 나면 서버에 경기 끝을 알린다 */
  finishGame: () => void
  /** 결과 화면으로 */
  goToResult: () => void
  /** 세트 끝내기 신호를 보낸다 (끊겼으면 알린다) */
  send: (event: Record<string, unknown>) => boolean
}

export function useScoreboard(gameId: string, hooks: Hooks) {
  const game = reactive<any>({})
  const currentSet = ref(1)
  const currentScore1 = ref(0)
  const currentScore2 = ref(0)
  const user1SetsWon = ref(0)
  const user2SetsWon = ref(0)
  const isSetOver = ref(false)
  const isGameOver = ref(false)
  const showFinishModal = ref(false)
  const winner = ref('-')
  const elapsedSeconds = ref(0)
  const elapsedTimeStr = ref('00:00')
  const limitTimeStr = ref('')
  const timerRef = ref<any>(null)
  // 서버 시각 - 이 폰 시각. 세트 시작 시각(서버 기준)을 이 폰 시계로 바꿔서, 두 폰의 타이머가 같은 순간에 시작하게 한다
  let clockOffset = 0
  const toLocalMs = (serverTime: string | number | Date) => new Date(serverTime).getTime() - clockOffset
  let countdownTimer: any = null
  let startedSetIndex = 0 // 이미 시작한 세트. 같은 세트의 시작 신호가 또 와도 점수를 지우지 않는다
  const logs = ref<{ elapsed: string; message: string; type: string; user: any }[]>([])
  const user1 = ref<any>(null)
  const user2 = ref<any>(null)
  // 서버 sides 안에서 내 편의 자리 (결과 입력이 편 순서로 보낸다)
  const mySideIndex = ref(0)
  const gameWinner = ref('')
  const showStartButton = ref(false)
  const countdown = ref(0)
  const isCountingDown = ref(false)
  const timeOverNotified = ref(false)

  // 점수판 두 칸 (왼쪽 user1, 오른쪽 user2)
  const sides = computed(() => [
    { idx: 1, user: user1.value, score: currentScore1.value, sets: user1SetsWon.value },
    { idx: 2, user: user2.value, score: currentScore2.value, sets: user2SetsWon.value },
  ])
  // 세트 승리 표시 점 개수: 과반 세트
  const setDots = computed(() => Math.floor((game.rule?.setsToWin || 1) / 2) + 1)
  // 아직 아무 점수도 없다: 이때만 경기를 취소할 수 있다 (상대가 안 왔을 때). 점수가 있으면 '경기 끝내기'로
  const nothingScored = computed(() => currentSet.value === 1 && !currentScore1.value && !currentScore2.value && !logs.value.some((l) => l.type === 'SCORE'))
  const isOvertime = computed(() => game.limitSeconds !== -1 && game.limitSeconds != null && elapsedSeconds.value >= game.limitSeconds)

  // 서버가 정한 시각(startAtMs, 이 폰 시계 기준)에 세트를 시작한다. 그때까지는 두 폰이 같은 카운트다운을 보여준다
  function startSet(setIndex: number, startAtMs: number) {
    if (setIndex !== startedSetIndex) {
      currentScore1.value = 0
      currentScore2.value = 0
      currentSet.value = setIndex
      startedSetIndex = setIndex
    }
    isSetOver.value = false
    showStartButton.value = false
    showFinishModal.value = false
    winner.value = '-'
    timeOverNotified.value = false

    clearInterval(countdownTimer)
    const tick = () => {
      const left = Math.ceil((startAtMs - Date.now()) / 1000)
      if (left > 0) {
        isCountingDown.value = true
        countdown.value = left
        return
      }
      clearInterval(countdownTimer)
      isCountingDown.value = false
      game.setStartedAt = new Date(startAtMs)
      elapsedSeconds.value = 0
      startTimer()
    }
    tick()
    if (isCountingDown.value) countdownTimer = setInterval(tick, 250)
  }

  function addScore(userIdx: number, delta: number) {
    // 카운트다운 중에 온 점수는 버리지 않는다. 버리면 두 폰의 점수가 달라져 한쪽만 경기가 끝난다
    if (isSetOver.value || isGameOver.value) return

    if (userIdx == user1.value.id) {
      // pointsToWin이 설정되어 있으면 그 이상으로 증가 불가
      if (game.rule.pointsToWin !== -1 && delta > 0 && currentScore1.value >= game.rule.pointsToWin) {
        return
      }
      currentScore1.value = Math.max(0, currentScore1.value + delta)
    } else {
      // pointsToWin이 설정되어 있으면 그 이상으로 증가 불가
      if (game.rule.pointsToWin !== -1 && delta > 0 && currentScore2.value >= game.rule.pointsToWin) {
        return
      }
      currentScore2.value = Math.max(0, currentScore2.value + delta)
    }

    checkSetOver()
  }

  function checkSetOver() {
    // pointsToWin 도달 시에만 자동으로 세트 종료
    if (game.rule.pointsToWin != -1 && currentScore1.value >= game.rule.pointsToWin) {
      user1SetsWon.value++
      finishSet(1)
      return
    }
    if (game.rule.pointsToWin != -1 && currentScore2.value >= game.rule.pointsToWin) {
      user2SetsWon.value++
      finishSet(2)
      return
    }

    // 제한시간이 지나도 세트를 자동 종료하지 않음 (UI만 빨간색으로 표시)
    // 수동으로 '세트종료' 버튼을 눌러야 다음 세트로 진행
  }

  // '세트 끝내기'는 서버에 알려 두 폰이 같은 순간 함께 끝낸다. 예전엔 누른 폰에서만 끝나 두 폰의 세트 수가 갈렸다 (경로 5 리뷰, 막힘)
  async function manualFinishSet() {
    // 목표 점수 전에 끝내면 무승부 세트다. 말없이 무승부가 됐다 (경로 5 리뷰 S8)
    const draw = game.rule.winBy != 'MOST_SETS_AND_POINTS' || currentScore1.value === currentScore2.value
    if (draw && !(await confirmDialog({
      title: `${currentSet.value}세트를 끝낼까요?`,
      message: game.rule.winBy != 'MOST_SETS_AND_POINTS' && game.rule.pointsToWin != -1
        ? `아직 ${game.rule.pointsToWin}점에 닿은 사람이 없어 이 세트는 무승부가 돼요`
        : '점수가 같아 이 세트는 무승부가 돼요',
      confirmText: '세트 끝내기',
    }))) return
    hooks.send({ type: 'END_SET', setIndex: currentSet.value, userId: 0, scoreDelta: 0 })
  }

  // 서버가 알린 '세트 끝내기'를 두 폰이 같은 규칙으로 처리한다
  function applyManualFinishSet() {
    // 수동으로 세트 종료 (시간 초과 시)
    if (game.rule.winBy == 'MOST_SETS_AND_POINTS') {
      if (currentScore1.value > currentScore2.value) {
        user1SetsWon.value++
        finishSet(1)
      } else if (currentScore2.value > currentScore1.value) {
        user2SetsWon.value++
        finishSet(2)
      } else {
        finishSet(0) // 무승부
      }
    } else {
      finishSet(0) // 무승부
    }
  }

  function finishSet(who: number) {
    feel('success')
    isSetOver.value = true
    clearInterval(timerRef.value)
    if (who === 1) {
      winner.value = user1.value.nickname
    } else if (who === 2) {
      winner.value = user2.value.nickname
    }
    showFinishModal.value = true
    const setsToWin = game.rule.setsToWin
    const requiredWins = Math.ceil(setsToWin / 2)
    if (user1SetsWon.value >= requiredWins || user2SetsWon.value >= requiredWins) {
      isGameOver.value = true
      isSetOver.value = false
      hooks.finishGame()
      hooks.goToResult()
    } else {
      currentSet.value++
    }
  }

  // 서버가 알린 '경기 끝': 세트 승부가 안 났으면 점수로 정하고 승자를 적는다
  function applyFinish() {
    isGameOver.value = true
    const setsToWin = game.rule.setsToWin
    const requiredWins = Math.ceil(setsToWin / 2)
    if (user1SetsWon.value < requiredWins && user2SetsWon.value < requiredWins) {
      if (game.rule.winBy == 'MOST_SETS_AND_POINTS') {
        if (currentScore1.value > currentScore2.value) user1SetsWon.value++
        else if (currentScore2.value > currentScore1.value) user2SetsWon.value++
      }
    }
    if (user1SetsWon.value > user2SetsWon.value) {
      gameWinner.value = '@' + user1.value.nickname
    } else if (user2SetsWon.value > user1SetsWon.value) {
      gameWinner.value = '@' + user2.value.nickname
    } else {
      gameWinner.value = '무승부'
    }
  }

  function startTimer() {
    if (isGameOver.value) return
    clearInterval(timerRef.value)
    updateElapsed()
    timerRef.value = setInterval(updateElapsed, 1000)
  }
  const stopTimer = () => clearInterval(timerRef.value)

  function updateElapsed() {
    if (!game.setStartedAt || isSetOver.value || isCountingDown.value) return
    const startedAt = new Date(game.setStartedAt)
    const now = new Date()
    const elapsed = Math.floor((now.getTime() - startedAt.getTime()) / 1000)

    // 제한시간이 있는 경우 시간 계산
    if (game.limitSeconds !== -1) {
      elapsedSeconds.value = elapsed
      // 남은 시간 계산 (0 미만 가능 - 오버타임)
      const remainingSeconds = game.limitSeconds - elapsed
      elapsedTimeStr.value = getTimeStr(Math.abs(remainingSeconds))
      limitTimeStr.value = getTimeStr(game.limitSeconds)
    } else {
      // 제한 없음
      elapsedSeconds.value = elapsed
      elapsedTimeStr.value = getTimeStr(elapsedSeconds.value)
      limitTimeStr.value = '제한 없음'
    }

    if (!isSetOver.value && !isGameOver.value) {
      checkSetOver()
    }

    // 시간 초과 알림
    if (
      game.limitSeconds !== -1 &&
      elapsedSeconds.value >= game.limitSeconds &&
      !timeOverNotified.value
    ) {
      timeOverNotified.value = true
      // 진동
      feel('alert')
      // 소리는 넣지 않는다. 있던 /notification.mp3 파일이 없어 매번 오류만 났다 (진동으로 알린다)
    }
  }

  function getTimeStr(seconds: number) {
    if (seconds <= 0) return '00:00'
    const min = Math.floor(seconds / 60)
    const sec = seconds % 60
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${pad(min)}:${pad(sec)}`
  }

  function addLog(log: any) {
    const start = new Date(game.totalGameStartedAt)
    const current = new Date(log.time)
    const diffSec = Math.floor((current.getTime() - start.getTime()) / 1000)
    const minutes = String(Math.floor(diffSec / 60)).padStart(2, '0')
    const seconds = String(diffSec % 60).padStart(2, '0')
    const elapsed = `${minutes}:${seconds}`

    // 사람의 말로: '-1점 실점 (변경자 - 김철수)'·'리셋함'·'알 수 없는 이벤트'는 개발자 말이었다 (경로 5 리뷰 S9)
    let message = ''
    const by = log.userSummary?.nickname
    if (log.type === 'SCORE') {
      const target = log.targetId == user1.value.id ? user1.value.nickname : user2.value.nickname
      message = log.delta > 0 ? `${target} +${log.delta}점` : `${target} 점수 ${-log.delta}점 내림`
      if (by && by !== target) message += ` · ${by}님이 눌렀어요`
    } else if (log.type === 'SET') {
      message = `${by ? by + '님이 ' : ''}${log.setIndex ? log.setIndex + '세트를 ' : '세트를 '}시작했어요`
    } else if (log.type === 'END_SET') {
      message = `${by ? by + '님이 ' : ''}${log.setIndex}세트를 끝냈어요`
    } else if (log.type === 'RESET') {
      message = `${by ? by + '님이 ' : ''}처음부터 다시 했어요`
    } else if (log.type === 'FINISH') {
      message = `경기를 끝냈어요`
    } else {
      return
    }

    logs.value.push({
      elapsed,
      message,
      type: log.type,
      user: log.userSummary,
    })
  }

  // 서버 기록으로 점수판을 맞춘다 (처음 열 때, 다시 연결됐을 때, 처음부터 다시 신호를 받았을 때)
  function applyDetail(data: any, currentUserId: any) {
    const res = { data }

    // reactive에 직접 대입 (전체 덮어쓰기)
    Object.assign(game, res.data)
    game.showRuleDetail = false
    if (res.data.serverNow) clockOffset = new Date(res.data.serverNow).getTime() - Date.now()
    if (res.data.setStartedAt) game.setStartedAt = new Date(toLocalMs(res.data.setStartedAt))

    const g = res.data
    if (g.format === 'TEAMS' && g.sides?.length === 2) {
      // 팀 경기: 팀마다 첫 사람에게 점수를 붙이고(서버가 팀으로 합친다) 칸에는 팀 이름을 보인다. 내 팀이 왼쪽
      const mine = g.sides.findIndex((s: any) => s.members.some((m: any) => m.id == currentUserId))
      mySideIndex.value = Math.max(0, mine)
      const [left, right] = mySideIndex.value === 0 ? g.sides : [g.sides[1], g.sides[0]]
      const asUser = (side: any) => ({
        id: side.members[0].id,
        nickname: `${TEAM_NAMES[side.key] || '팀'} · ${side.members.map((m: any) => m.nickname).join('·')}`,
        profileUrl: side.members[0].profileUrl,
      })
      user1.value = asUser(left)
      user2.value = asUser(right)
      currentScore1.value = left.score
      currentScore2.value = right.score
      user1SetsWon.value = left.sets
      user2SetsWon.value = right.sets
    } else {
      const isLeftUser1 = g.user1.id == currentUserId
      user1.value = isLeftUser1 ? g.user1 : g.user2
      user2.value = isLeftUser1 ? g.user2 : g.user1

      currentScore1.value = isLeftUser1 ? g.score1 : g.score2
      currentScore2.value = isLeftUser1 ? g.score2 : g.score1

      user1SetsWon.value = isLeftUser1 ? g.set1 : g.set2
      user2SetsWon.value = isLeftUser1 ? g.set2 : g.set1
      mySideIndex.value = g.sides?.findIndex((s: any) => s.members.some((m: any) => m.id == currentUserId)) ?? 0
    }
    currentSet.value = g.currentSet || 0

    if (game.rule.pointsToWin != -1 && currentScore1.value >= game.rule.pointsToWin) {
      isSetOver.value = true
      isGameOver.value = false
      user1SetsWon.value += 1
      currentSet.value += 1
    } else if (game.rule.pointsToWin != -1 && currentScore2.value >= game.rule.pointsToWin) {
      isSetOver.value = true
      isGameOver.value = false
      user2SetsWon.value += 1
      currentSet.value += 1
    } else if (game.limitSeconds !== -1 && elapsedSeconds.value >= game.limitSeconds) {
      isSetOver.value = true
      isGameOver.value = false
      if (game.rule.winBy == 'MOST_SETS_AND_POINTS') {
        if (currentScore1.value > currentScore2.value) {
          user1SetsWon.value += 1
          currentSet.value += 1
        } else if (currentScore2.value > currentScore1.value) {
          user2SetsWon.value += 1
          currentSet.value += 1
        }
      }
    } else {
      isSetOver.value = false
      isGameOver.value = false
      const startAtMs = game.setStartedAt ? game.setStartedAt.getTime() : Date.now()
      if (g.setStarted === false && game.limitSeconds !== -1) {
        // 시간 제한이 있는 1세트는 둘이 준비되면 시작 버튼으로
        showStartButton.value = true
      } else if (startAtMs > Date.now()) {
        // 카운트다운 중에 새로고침했으면 남은 카운트다운부터
        startSet(currentSet.value, startAtMs)
      } else {
        // 이미 진행 중인 세트면 타이머를 이어서 (새로고침해도 시작 버튼이 다시 뜨지 않게)
        startedSetIndex = currentSet.value
        startTimer()
      }
    }

    // 경기 기록은 덤이다. 못 받아도 점수판·연결은 그대로 연다 (경로 5 리뷰 S6: 기록 실패에 소켓을 아예 붙이지 않아 점수가 안 올라갔다)
    api.get(`/api/games/${gameId}/game-logs`).then(({ data: rawLogs }: any) => {
      logs.value = []
      rawLogs.forEach((log: any) => addLog(log))
    }).catch(() => {})
  }

  // 서버가 보낸 시각으로 이 폰 시계와의 차이를 다시 맞춘다
  function syncClock(serverTime: string) {
    clockOffset = new Date(serverTime).getTime() - Date.now()
  }
  // 처음부터 다시: 다음 시작 신호에 점수를 지우게 한다
  function forgetStartedSet() {
    startedSetIndex = 0
  }

  // 아이폰 잠금화면 점수판 (Live Activity, utils/liveActivity.ts): 점수·세트·진행이 바뀔 때마다 맞춘다. 경기가 끝나면 끈다.
  // 점수판 화면을 떠나도 경기 중이면 잠금화면에 남는다 (폰을 주머니에 넣고 잠금화면에서 누를 수 있게)
  watch(
    () => [user1.value?.id, user2.value?.id, currentSet.value, currentScore1.value, currentScore2.value, user1SetsWon.value, user2SetsWon.value, isSetOver.value, isGameOver.value, isCountingDown.value, showStartButton.value, game.setStartedAt],
    () => {
      if (!user1.value?.id || !user2.value?.id) return
      if (isGameOver.value) return liveEnd(Number(gameId))
      liveSync(
        { gameId: Number(gameId), title: game.rule?.ruleTitle || '경기', user1Id: user1.value.id, user2Id: user2.value.id, name1: user1.value.nickname || '', name2: user2.value.nickname || '' },
        {
          setIndex: currentSet.value,
          score1: currentScore1.value,
          score2: currentScore2.value,
          sets1: user1SetsWon.value,
          sets2: user2SetsWon.value,
          canScore: !isSetOver.value && !isCountingDown.value && !showStartButton.value,
          setStartedAt: game.setStartedAt ? new Date(game.setStartedAt).getTime() : null,
        },
      )
    },
  )

  onUnmounted(() => {
    clearInterval(timerRef.value)
    clearInterval(countdownTimer)
  })

  return {
    game, currentSet, currentScore1, currentScore2, user1SetsWon, user2SetsWon, isSetOver, isGameOver,
    elapsedTimeStr, limitTimeStr, logs, user1, user2, mySideIndex, showStartButton, countdown, isCountingDown,
    sides, setDots, nothingScored, isOvertime,
    toLocalMs, startSet, addScore, manualFinishSet, applyManualFinishSet, applyFinish, startTimer, stopTimer, updateElapsed,
    addLog, applyDetail, syncClock, forgetStartedSet,
  }
}
