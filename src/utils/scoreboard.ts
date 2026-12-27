// 점수판(useScoreboard)의 계산만 모은 곳: 시계 글자·경기 기록 한 줄. 상태가 없어 시험하기 쉽다 (12/27 useScoreboard에서 옮김)
// 경기는 옛 api.js로 받아 타입이 없다

export interface ScoreLogEntry {
  elapsed: string
  message: string
  type: string
  user: any
}

/** 초를 '분:초'(두 자리)로. 0 이하는 00:00 */
export function getTimeStr(seconds: number) {
  if (seconds <= 0) return '00:00'
  const min = Math.floor(seconds / 60)
  const sec = seconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(min)}:${pad(sec)}`
}

/** 서버 경기 기록 하나를 사람의 말로. 모르는 기록은 null (화면에 넣지 않는다) */
export function scoreLogEntry(log: any, totalGameStartedAt: any, user1: any, user2: any): ScoreLogEntry | null {
  const start = new Date(totalGameStartedAt)
  const current = new Date(log.time)
  const diffSec = Math.floor((current.getTime() - start.getTime()) / 1000)
  const minutes = String(Math.floor(diffSec / 60)).padStart(2, '0')
  const seconds = String(diffSec % 60).padStart(2, '0')
  const elapsed = `${minutes}:${seconds}`

  // 사람의 말로: '-1점 실점 (변경자 - 김철수)'·'리셋함'·'알 수 없는 이벤트'는 개발자 말이었다 (경로 5 리뷰 S9)
  let message = ''
  const by = log.userSummary?.nickname
  if (log.type === 'SCORE') {
    const target = log.targetId == user1.id ? user1.nickname : user2.nickname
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
    return null
  }
  return { elapsed, message, type: log.type, user: log.userSummary }
}

/** 이긴 세트 수가 같으면 무승부, 아니면 '@닉네임' */
export function gameWinnerLabel(sets1: number, sets2: number, user1: any, user2: any) {
  if (sets1 > sets2) return '@' + user1.nickname
  if (sets2 > sets1) return '@' + user2.nickname
  return '무승부'
}
