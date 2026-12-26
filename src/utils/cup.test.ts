import { describe, expect, it, vi } from 'vitest'
import { diffText, practiceLead, PRACTICE_RANGE, randomTarget, rangeText, secText, verdict, whenText } from './cup'

describe('cup: 숫자·때 말하기', () => {
  it('초는 소수 둘째 자리까지, 오차는 셋째 자리까지', () => {
    expect(secText(7770)).toBe('7.77')
    expect(secText(3000)).toBe('3.00')
    expect(diffText(12)).toBe('0.012초')
    expect(diffText(1234)).toBe('1.234초')
  })

  it('범위가 한 점이면 하나만, 아니면 물결로', () => {
    expect(rangeText(7770, 7770)).toBe('7.77초')
    expect(rangeText(...PRACTICE_RANGE)).toBe('3.00~9.99초')
  })

  it('대회 때를 요일과 오전·오후로 (밤 9시는 오후 9시)', () => {
    expect(whenText('2027-01-09T21:00:00')).toBe('1/9(토) 오후 9시')
    expect(whenText('2027-01-01T09:30:00')).toBe('1/1(금) 오전 9시 30분')
  })

  it('정오는 오후 12시, 자정은 오전 12시', () => {
    expect(whenText('2026-12-26T12:00:00')).toBe('12/26(토) 오후 12시')
    expect(whenText('2026-12-26T00:05:00')).toBe('12/26(토) 오전 12시 5분')
  })
})

describe('cup: 결과 한마디', () => {
  it.each([
    [0, '딱!'],
    [10, '딱!'],
    [11, '와, 거의 다 왔어요'],
    [50, '와, 거의 다 왔어요'],
    [51, '아깝다'],
    [200, '아깝다'],
    [201, '조금 빗나갔어요'],
    [1000, '조금 빗나갔어요'],
    [1001, '많이 빗나갔어요'],
  ])('오차 %ims → %s', (ms, text) => {
    expect(verdict(ms)).toBe(text)
  })
})

describe('cup: 목표 초 고르기', () => {
  it('가장 작은 값과 가장 큰 값이 모두 나올 수 있고 0.01초 단위다', () => {
    const r = vi.spyOn(Math, 'random')
    r.mockReturnValue(0)
    expect(randomTarget(3000, 9990)).toBe(3000)
    r.mockReturnValue(0.999999)
    expect(randomTarget(3000, 9990)).toBe(9990)
    r.mockReturnValue(0.5)
    expect(randomTarget(3000, 9990) % 10).toBe(0)
  })

  it('범위가 한 점이면 늘 그 값', () => {
    expect(randomTarget(7770, 7770)).toBe(7770)
  })

  it('연습의 기다림은 3.3~4.5초', () => {
    const r = vi.spyOn(Math, 'random')
    r.mockReturnValue(0)
    expect(practiceLead()).toBe(3300)
    r.mockReturnValue(0.999999)
    expect(practiceLead()).toBe(4500)
  })
})
