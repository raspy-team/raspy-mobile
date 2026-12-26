import { describe, expect, it } from 'vitest'
import { parseRegion } from './regionParser'

describe('parseRegion: 구글 주소 → 서버 지역', () => {
  it('대한민국을 떼고 시/도를 줄인 이름으로', () => {
    expect(parseRegion('대한민국 서울특별시 강남구 역삼동 1')).toEqual({ region1: '서울', region2: '강남구', fullAddress: '서울 강남구 역삼동 1' })
  })

  it('"시 구" 두 낱말 지역을 먼저 찾는다', () => {
    expect(parseRegion('경기도 고양시 일산동구 장항동')?.region2).toBe('고양시 일산동구')
  })

  it('한 낱말 시/군도 찾는다', () => {
    expect(parseRegion('경기도 가평군 가평읍')?.region2).toBe('가평군')
  })

  it.each([[''], ['서울특별시'], ['도쿄도 신주쿠구'], ['서울특별시 없는구 어딘가']])('%s 는 실패(null)', (a) => {
    expect(parseRegion(a)).toBeNull()
  })
})
