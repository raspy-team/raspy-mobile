// 기록 대회 '몇 초에 멈추기' (12/21): 숫자·때를 말하는 법을 화면마다 같게
/** 7770 → "7.77" */
export const secText = (ms: number, digits = 2) => (ms / 1000).toFixed(digits)
/** 오차는 천분의 일 초까지: 앞자리가 같은 사람이 많다 */
export const diffText = (ms: number) => `${secText(ms, 3)}초`

const DAY = ['일', '월', '화', '수', '목', '금', '토']
/** "1/9(토) 밤 9시" 대신 헷갈리지 않게 "1/9(토) 오후 9시". 서버 때는 한국 시각이다 */
export function whenText(iso: string) {
  const [d, t] = iso.split('T')
  const [y, m, day] = d.split('-').map(Number)
  const [h, min] = t.split(':').map(Number)
  const w = DAY[new Date(y, m - 1, day).getDay()]
  return `${m}/${day}(${w}) ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${min ? ` ${min}분` : ''}`
}

/** 결과 한마디 */
export function verdict(errorMs: number) {
  if (errorMs <= 10) return '딱!'
  if (errorMs <= 50) return '와, 거의 다 왔어요'
  if (errorMs <= 200) return '아깝다'
  if (errorMs <= 1000) return '조금 빗나갔어요'
  return '많이 빗나갔어요'
}

/** 서버 CupService.SUPERSEDED: 다른 기기(새 창)에서 새로 시작해 이 도전이 닫혔다. 잘못이 아니니 빨갛게 보이지 않는다 */
export const SUPERSEDED = '다른 기기에서 새로 시작해 이 도전은 끝났어요'

/** 연습(대회가 없거나 가입 전): 대회 기본 범위와 같게 3.00~9.99초 */
export const PRACTICE_RANGE = [3000, 9990] as const

/** 서버 CupService.randomTarget과 같게: 범위 안에서 고르게, 0.01초 단위 */
export function randomTarget(minMs: number, maxMs: number) {
  const lo = Math.round(minMs / 10)
  const hi = Math.round(maxMs / 10)
  return (lo + Math.floor(Math.random() * (hi - lo + 1))) * 10
}

/** 연습의 카운트다운 + 기다림 (서버 COUNTDOWN_MS + DELAY 0.3~1.5초) */
export const practiceLead = () => 3000 + 300 + Math.floor(Math.random() * 1201)

/** "3.00~9.99초" (한 점이면 "7.77초") */
export const rangeText = (minMs: number, maxMs: number) => (minMs === maxMs ? `${secText(minMs)}초` : `${secText(minMs)}~${secText(maxMs)}초`)
