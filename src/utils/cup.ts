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
