import { describe, expect, it, vi } from 'vitest'
import { localIso, quickTimes } from './when'

const at = (iso: string) => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(iso))
  return quickTimes().map((t) => [t.label, t.date()])
}

describe('quickTimes: 경기 시간 빠른 고르기', () => {
  it('로컬 시각 문자열 (서버는 한국 시각 LocalDateTime)', () => {
    expect(localIso(new Date(2026, 0, 5, 7, 3))).toBe('2026-01-05T07:03:00')
  })

  it('저녁 6시가 넘어도 오늘 고를 칸(곧)이 있다', () => {
    // 2026-12-23 수요일 18:30
    const list = at('2026-12-23T18:30:00')
    expect(list[0]).toEqual(['오늘 오후 8시', '2026-12-23T20:00:00'])
    expect(list.map((l) => l[0])).not.toContain('오늘 저녁 7시')
  })

  it('밤 10시가 넘으면 오늘 칸은 없다', () => {
    expect(at('2026-12-23T22:30:00').map((l) => l[0])).toEqual(['내일 저녁 7시', '토요일 오후 2시'])
  })

  it('금요일엔 토요일 2시가 내일이고, 내일 저녁보다 먼저', () => {
    const list = at('2026-12-25T10:00:00')
    expect(list.map((l) => l[0])).toEqual(['오늘 오후 12시', '오늘 저녁 7시', '내일 오후 2시', '내일 저녁 7시'])
  })

  it('토요일 오후면 다음 주 토요일', () => {
    const list = at('2026-12-26T15:00:00')
    expect(list.find((l) => String(l[0]).includes('토요일'))).toEqual(['다음 주 토요일 오후 2시', '2027-01-02T14:00:00'])
  })

  it('토요일 정오 전엔 오늘 2시, 다음 정각이 2시면 겹쳐 쓰지 않는다', () => {
    expect(at('2026-12-26T10:00:00').map((l) => l[0])).toContain('오늘 오후 2시')
    const noon = at('2026-12-26T12:10:00').map((l) => l[0])
    expect(noon.filter((l) => l === '오늘 오후 2시')).toHaveLength(1)
  })
})
