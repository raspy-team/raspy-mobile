import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { gameWinnerLabel, getTimeStr, scoreLogEntry } from './scoreboard'

vi.mock('../api/api', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: [] })) } }))
vi.mock('./liveActivity', () => ({ liveEnd: vi.fn(), liveSync: vi.fn() }))
vi.mock('./feel', () => ({ feel: vi.fn() }))

const u1 = { id: 1, nickname: '민준' }
const u2 = { id: 2, nickname: '지호' }
const t0 = '2026-12-27T10:00:00Z'

describe('getTimeStr: 점수판 시계 글자', () => {
  it.each([[0, '00:00'], [-5, '00:00'], [9, '00:09'], [65, '01:05'], [600, '10:00']])('%s초 → %s', (s, out) => {
    expect(getTimeStr(s)).toBe(out)
  })
})

describe('scoreLogEntry: 경기 기록을 사람의 말로', () => {
  it('점수: 누른 사람이 본인이면 덧붙이지 않는다', () => {
    const e = scoreLogEntry({ type: 'SCORE', targetId: 1, delta: 1, time: '2026-12-27T10:01:05Z', userSummary: u1 }, t0, u1, u2)
    expect(e).toEqual({ elapsed: '01:05', message: '민준 +1점', type: 'SCORE', user: u1 })
  })
  it('점수 내림: 남이 누르면 누가 눌렀는지', () => {
    const e = scoreLogEntry({ type: 'SCORE', targetId: 2, delta: -2, time: t0, userSummary: u1 }, t0, u1, u2)
    expect(e?.message).toBe('지호 점수 2점 내림 · 민준님이 눌렀어요')
  })
  it('세트·처음부터·끝', () => {
    expect(scoreLogEntry({ type: 'SET', setIndex: 2, time: t0, userSummary: u2 }, t0, u1, u2)?.message).toBe('지호님이 2세트를 시작했어요')
    expect(scoreLogEntry({ type: 'END_SET', setIndex: 1, time: t0 }, t0, u1, u2)?.message).toBe('1세트를 끝냈어요')
    expect(scoreLogEntry({ type: 'RESET', time: t0, userSummary: u1 }, t0, u1, u2)?.message).toBe('민준님이 처음부터 다시 했어요')
    expect(scoreLogEntry({ type: 'FINISH', time: t0 }, t0, u1, u2)?.message).toBe('경기를 끝냈어요')
  })
  it('모르는 기록은 넣지 않는다', () => {
    expect(scoreLogEntry({ type: 'PING', time: t0 }, t0, u1, u2)).toBeNull()
  })
})

describe('gameWinnerLabel', () => {
  it('세트가 많은 쪽, 같으면 무승부', () => {
    expect(gameWinnerLabel(2, 1, u1, u2)).toBe('@민준')
    expect(gameWinnerLabel(0, 1, u1, u2)).toBe('@지호')
    expect(gameWinnerLabel(1, 1, u1, u2)).toBe('무승부')
  })
})

describe('useScoreboard: 나눈 뒤에도 점수·세트 규칙 그대로', () => {
  async function board(rule: Record<string, unknown>) {
    const { useScoreboard } = await import('../composables/useScoreboard')
    const hooks = { finishGame: vi.fn(), goToResult: vi.fn(), send: vi.fn(() => true) }
    let sb!: ReturnType<typeof useScoreboard>
    // 화면 안에서 부른다 (onUnmounted가 붙을 곳이 있게)
    const scope = mount(defineComponent({ setup() { sb = useScoreboard('7', hooks); return () => h('div') } }))
    sb.applyDetail({
      rule: { pointsToWin: 3, setsToWin: 3, winBy: 'MOST_SETS_AND_POINTS', ...rule },
      limitSeconds: -1, user1: u1, user2: u2, score1: 0, score2: 0, set1: 0, set2: 0, currentSet: 1,
      totalGameStartedAt: t0, setStartedAt: new Date(Date.now() - 1000).toISOString(), serverNow: new Date().toISOString(),
    }, 2)
    return { sb, hooks, scope }
  }

  it('내 편이 왼쪽: 상대가 user1이어도 나를 user1 칸에', async () => {
    const { sb, scope } = await board({})
    expect(sb.user1.value.id).toBe(2)
    expect(sb.user2.value.id).toBe(1)
    scope.unmount()
  })

  it('목표 점수에 닿으면 세트를 얻고, 과반 세트면 경기를 끝내 결과로', async () => {
    const { sb, hooks, scope } = await board({})
    for (let i = 0; i < 3; i++) sb.addScore(2, 1)
    expect(sb.user1SetsWon.value).toBe(1)
    expect(sb.isSetOver.value).toBe(true)
    expect(sb.currentSet.value).toBe(2)
    sb.addScore(2, 1) // 세트가 끝난 뒤 점수는 받지 않는다
    expect(sb.currentScore1.value).toBe(3)
    sb.startSet(2, Date.now() - 1)
    for (let i = 0; i < 3; i++) sb.addScore(2, 1)
    expect(sb.isGameOver.value).toBe(true)
    expect(hooks.finishGame).toHaveBeenCalledOnce()
    expect(hooks.goToResult).toHaveBeenCalledOnce()
    scope.unmount()
  })

  it('경기 끝 신호: 세트 승부가 없으면 점수로 정한다', async () => {
    const { sb, scope } = await board({})
    sb.addScore(1, 1)
    sb.applyFinish()
    expect(sb.isGameOver.value).toBe(true)
    expect(sb.user2SetsWon.value).toBe(1)
    scope.unmount()
  })
})
