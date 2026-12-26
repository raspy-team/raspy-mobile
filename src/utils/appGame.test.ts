import { describe, expect, it, vi } from 'vitest'
import { canResumeDuel, collapseWaitingDuels, expiryLine, judgeLabel, structureLabel } from './appGame'

const NOW = new Date('2026-12-26T12:00:00').getTime()
const later = new Date(NOW + 3600_000).toISOString()
const earlier = new Date(NOW - 3600_000).toISOString()

describe('canResumeDuel: 이어서 할 수 있는 판', () => {
  const open = { playMode: 'NON_REALTIME', status: 'WAITING', myScore: null, deadlineAt: later }

  it('마감 전이고 아직 안 냈으면 이어서', () => {
    expect(canResumeDuel(open, NOW)).toBe(true)
  })

  it.each([
    ['실시간', { playMode: 'REALTIME' }],
    ['취소됨', { status: 'CANCELED' }],
    ['끝남', { status: 'COMPLETED' }],
    ['이미 점수', { myScore: 0 }],
    ['이미 답', { myAnswer: '답' }],
    ['채점 중', { myJudging: true }],
    ['마감 지남', { deadlineAt: earlier }],
    ['마감 없음', { deadlineAt: null }],
  ])('%s이면 아니다', (_name, patch) => {
    expect(canResumeDuel({ ...open, ...patch }, NOW)).toBe(false)
  })
})

describe('collapseWaitingDuels: 상대 기다리는 판은 게임마다 한 줄', () => {
  const idle = (key: string, id: number) => ({ id, key, playMode: 'NON_REALTIME', status: 'WAITING', myScore: 10 })

  it('같은 게임의 기다리는 판은 첫 판 하나에 몇 판인지 단다', () => {
    const out = collapseWaitingDuels([idle('a', 1), idle('b', 2), idle('a', 3), idle('a', 4)])
    expect(out.map((d) => [d.id, d.waitingCount])).toEqual([
      [1, 3],
      [2, 1],
    ])
  })

  it('할 일이 있는 판(상대 있음·채점 중·안 냄·실시간)은 접지 않는다', () => {
    const list = [
      idle('a', 1),
      { ...idle('a', 2), opponent: { id: 9 } },
      { ...idle('a', 3), myJudging: true },
      { ...idle('a', 4), myScore: null },
      { ...idle('a', 5), playMode: 'REALTIME' },
    ]
    expect(collapseWaitingDuels(list).map((d) => d.id)).toEqual([1, 2, 3, 4, 5])
  })

  it('받은 목록은 건드리지 않는다', () => {
    const list = [idle('a', 1), idle('a', 2)]
    collapseWaitingDuels(list)
    expect(list[0]).not.toHaveProperty('waitingCount')
  })
})

describe('글', () => {
  it('만료까지 남은 날 (7일), 하루 이하면 오늘 만료', () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    expect(expiryLine(new Date(NOW).toISOString())).toBe('만료까지 7일')
    expect(expiryLine(new Date(NOW - 6.5 * 86400_000).toISOString())).toBe('오늘 만료')
    expect(expiryLine(undefined)).toBe('')
  })

  it('구조·판정 이름, 모르는 값은 빈 글', () => {
    expect(structureLabel('REALTIME')).toBe('실시간 경기')
    expect(structureLabel('X')).toBe('')
    expect(judgeLabel('OUTCOME')).toBe('실제 경기로 채점')
    expect(judgeLabel(undefined)).toBe('')
  })
})
