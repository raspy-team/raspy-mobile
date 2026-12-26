import { describe, expect, it, vi } from 'vitest'
import { dayOnly, distance, josa, matchTime, ratingLine, record, tallyLine, timeAgo, waitText, who, withRo } from './format'

describe('josa: 받침에 맞는 조사 (지호이 이겼어요 막기)', () => {
  it.each([
    ['민준', '이/가', '민준이'],
    ['지호', '이/가', '지호가'],
    ['지호', '을/를', '지호를'],
    ['상대', '과/와', '상대와'],
    ['서울', '으로/로', '서울로'],
    ['부산', '으로/로', '부산으로'],
    ['학교', '으로/로', '학교로'],
    ['Team', '이/가', 'Team이'],
    ['Joe', '이/가', 'Joe가'],
    ['3', '이/가', '3이'],
    ['2', '이/가', '2가'],
    ['', '이/가', '가'],
  ])('%s + %s → %s', (w, pair, out) => {
    expect(josa(w, pair)).toBe(out)
  })

  it('숫자·영문의 으로/로는 읽는 소리로 (1은 ㄹ이라 로, 3은 으로)', () => {
    expect(withRo('1')).toBe('1로')
    expect(withRo('3')).toBe('3으로')
    expect(withRo('Team')).toBe('Team으로')
    expect(withRo('Paul')).toBe('Paul로')
  })
})

describe('기록 한 줄', () => {
  it('전적: 무승부가 없으면 무를 빼고, 한 판도 없으면 none', () => {
    expect(tallyLine({ wins: 1, draws: 0, losses: 3 })).toBe('4전 1승 3패')
    expect(tallyLine({ wins: 1, draws: 2, losses: 0 })).toBe('3전 1승 2무 0패')
    expect(tallyLine(null, '기록 없음')).toBe('기록 없음')
  })

  it('record: 아무것도 없으면 첫 경기 전', () => {
    expect(record({})).toBe('첫 경기 전')
    expect(record({ wins: 3, draws: 1, losses: 2 })).toBe('3승 1무 2패')
  })

  it('실력 점수는 공개 전(null)이면 숫자 없이 전적만, 안 해 봤으면 빈 글', () => {
    expect(ratingLine({ wins: 1, losses: 1, ruleRating: null })).toBe('1승 1패')
    expect(ratingLine({ wins: 3, losses: 2, ruleRating: 1520 })).toBe('1520점 · 3승 2패')
    expect(ratingLine({ wins: 0, losses: 0, ruleRating: 1500 })).toBe('')
  })

  it('AI는 이름 대신 AI (사람인 척하지 않는다)', () => {
    expect(who({ nickname: '민준', isBot: true })).toBe('AI')
    expect(who({ nickname: '민준' })).toBe('민준')
    expect(who(null)).toBe('상대')
  })
})

describe('때·거리', () => {
  it('timeAgo 경계', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-26T12:00:00'))
    expect(timeAgo('2026-12-26T11:59:30')).toBe('방금')
    expect(timeAgo('2026-12-26T11:58:00')).toBe('2분 전')
    expect(timeAgo('2026-12-26T09:00:00')).toBe('3시간 전')
    expect(timeAgo('2026-12-21T12:00:00')).toBe('5일 전')
    expect(timeAgo('')).toBe('')
  })

  it('경기 시각: 없거나 깨지면 시간 미정, 오늘·내일·다른 해', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-26T12:00:00'))
    expect(matchTime(null)).toBe('시간 미정')
    expect(matchTime('nope')).toBe('시간 미정')
    expect(matchTime('2026-12-26T19:00:00')).toMatch(/^오늘 /)
    expect(matchTime('2026-12-27T10:30:00')).toMatch(/^내일 /)
    expect(matchTime('2027-01-02T10:30:00')).toMatch(/^2027년 1월 2일 \(토\) /)
    expect(dayOnly('2026-12-30T10:00:00')).toBe('12월 30일')
  })

  it('거리: 같은 동은 비우고, 950m부터 km (1000m라고 쓰지 않게)', () => {
    expect(distance(null)).toBe('')
    expect(distance(30)).toBe('')
    expect(distance(60)).toBe('100m')
    expect(distance(940)).toBe('900m')
    expect(distance(950)).toBe('1.0km')
    expect(distance(1240)).toBe('1.2km')
    expect(distance(9949)).toBe('9.9km')
    expect(distance(12400)).toBe('12km')
  })

  it('AI 기다리는 시간', () => {
    expect(waitText(15)).toBe('15초')
    expect(waitText(60)).toBe('1분')
    expect(waitText(7200)).toBe('2시간')
  })
})
