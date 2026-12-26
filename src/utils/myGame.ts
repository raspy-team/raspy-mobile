// '내 경기'(GameView)의 경기 한 장을 보고 정하는 것들. 화면과 시트들이 같은 기준을 쓴다 (12/26 GameView에서 옮김)
// 경기는 옛 api.js로 받아 타입이 없다
import { isRemote } from './gameFormat'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MyGame = any

export const isMulti = (game: MyGame) => !!game?.format && game.format !== 'DUEL'

export function dmTarget(g: MyGame): { id: number; name: string } | null {
  if (g.type === 'sent') return { id: g.ownerId, name: g.ownerNickname }
  if (g.opponentId) return { id: g.opponentId, name: g.opponentNickname }
  return null
}

// 시작 전이면 두 선수 모두 바꿀 수 있다 (MyGameCard의 canSchedule과 같은 기준)
export const canReschedule = (g: MyGame) => g.type === 'my-game' ? ['MATCHING', 'SCHEDULED'].includes(g.status) : g.status === 'APPROVED' && ['MATCHING', 'SCHEDULED'].includes(g.gameStatus)

// 경기 날(그날 0시부터)인가. 그 전의 확정 경기는 '기다리는 중' (MyGameCard와 같은 기준)
export function isMatchDay(g: MyGame) {
  if (!g.matchDate) return true
  const today = new Date(); today.setHours(0, 0, 0, 0)
  return new Date(g.matchDate).getTime() < today.getTime() + 86_400_000
}

// 할 일: 진행 중, 상대가 낸 결과 확인, 내가 시작해야 하는 확정 경기, 승인 기다리는 신청자가 있는 경기
export function bucket(g: MyGame, myId: number | undefined) {
  if (g.status === 'IN_PROGRESS' || g.gameStatus === 'IN_PROGRESS') return 'todo'
  // 결과 확인: 상대가 낸 결과는 내 할 일, 내가 낸 결과는 기다리는 중
  if (g.status === 'RESULT_PENDING' || g.gameStatus === 'RESULT_PENDING') {
    return g.resultSubmittedById === (g.myId ?? myId) ? 'waiting' : 'todo'
  }
  if (g.proposedMatchDate && g.proposedById !== (g.myId ?? myId)) return 'todo'
  if (canReschedule(g) && dmTarget(g) && (!g.matchDate || (!g.matchLocation && !isRemote(g.venue)))) return 'todo'
  if (g.type === 'my-game') {
    if (g.status === 'COMPLETED' || g.status === 'CANCELED') return 'done'
    // 경기 날의 '경기 시작'은 선수 누구에게나 할 일이다 (서버가 연 사람만 받던 것을 풀었다, 11/14)
    if (g.status === 'SCHEDULED' && isMatchDay(g)) return 'todo'
    if (g.status === 'MATCHING' && g.applicants.some((a: MyGame) => !a.approved)) return 'todo'
    return 'waiting'
  }
  if (g.status === 'APPROVED' && g.gameStatus === 'SCHEDULED' && isMatchDay(g)) return 'todo'
  return g.status === 'REJECTED' ? 'done' : 'waiting'
}

// 경기 시간이 잡힌 만나서 하는 경기 (앞뒤 하루). 카드 안에서 서버가 지금 할 일이 있는지 정한다
// 결과를 낸 뒤(확인 기다림·끝·취소)에는 '도착했어요'·노쇼 안내를 거둔다 (11/4 밤샘: 결과 확인 카드 밑에 도착 칸이 남았다)
const OVER = ['REQUESTED', 'REJECTED', 'RESULT_PENDING', 'COMPLETED', 'CANCELED']
export const needsMeetCard = (g: MyGame) => !!g && !isRemote(g.venue) && !!g.matchDate && !!dmTarget(g) && (() => { const d = Date.now() - new Date(g.matchDate).getTime(); return d > -86_400_000 && d < 2 * 86_400_000 })() && !OVER.includes(g.status) && !OVER.includes(g.gameStatus)
export const needsSafety = (g: MyGame) => !!g && !isRemote(g.venue) && !!dmTarget(g) && canReschedule(g)
export const canDelete = (g: MyGame) => g.type === 'my-game' && g.isOwner !== false && ['MATCHING', 'SCHEDULED'].includes(g.status)
export const canUnapprove = (g: MyGame) => g.type === 'my-game' && g.isOwner !== false && g.status === 'SCHEDULED' && !isMulti(g) && !!g.opponentId
// 친구에게 일정 알리기 (기능 검토 #1, 처음 보는 사람을 만날 때)
export const canTellFriend = (g: MyGame) => !!dmTarget(g) && !!g.matchDate && !['COMPLETED', 'CANCELED', 'REJECTED', 'REQUESTED'].includes(g.status)

// 승인된 뒤 시작 전이면 빠질 수 있다 (내가 연 경기는 삭제). 전에는 빠지는 길이 없어 노쇼가 되거나 주최자에게 부탁했다 (11/4 밤샘)
const BEFORE_START = ['MATCHING', 'SCHEDULED']
export const canLeave = (g: MyGame) => !!g && !(g.matchDate && !isRemote(g.venue) && new Date(g.matchDate).getTime() < Date.now()) && (g.type === 'sent'
  ? g.status === 'APPROVED' && BEFORE_START.includes(g.gameStatus)
  : g.type === 'my-game' && g.isOwner === false && BEFORE_START.includes(g.status))
// 만나서 하는 경기 3시간 안 (서버 MeetService.LATE_LEAVE와 같게)
const LATE_LEAVE_MS = 3 * 3600_000
export const isLate = (g: MyGame) => !isRemote(g.venue) && !!g.matchDate && new Date(g.matchDate).getTime() - Date.now() < LATE_LEAVE_MS

// 시간·장소가 둘 다 정해져 있었을 때만 '바꾸기'. 하나라도 미정이면 처음 정하는 것
export const scheduleDecided = (g: MyGame) => !!g?.matchDate && !!g?.matchLocation
