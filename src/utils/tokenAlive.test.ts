import { describe, expect, it } from 'vitest'
import { tokenAlive } from './tokenAlive'
import { fakeJwt, jwtIn } from '../test/jwt'

const KEY = 'raspy_access_token2'

describe('tokenAlive', () => {
  it('토큰이 없으면 로그인 전', () => {
    expect(tokenAlive()).toBe(false)
  })

  it('끝나려면 한참 남은 토큰은 살아 있다', () => {
    localStorage.setItem(KEY, jwtIn(3600))
    expect(tokenAlive()).toBe(true)
  })

  it('이미 끝난 토큰은 없는 것으로 친다 (친구 초대 링크가 가입 화면에 막히던 일)', () => {
    localStorage.setItem(KEY, jwtIn(-60))
    expect(tokenAlive()).toBe(false)
  })

  it('5초 안에 끝날 토큰도 끝난 것으로 본다 (첫 요청이 401로 튕기지 않게)', () => {
    localStorage.setItem(KEY, jwtIn(3))
    expect(tokenAlive()).toBe(false)
  })

  it('exp가 없는 토큰은 살아 있다고 본다', () => {
    localStorage.setItem(KEY, fakeJwt())
    expect(tokenAlive()).toBe(true)
  })

  it('점이 없는 옛 꼴은 있다는 것만 본다', () => {
    localStorage.setItem(KEY, 'opaque-token')
    expect(tokenAlive()).toBe(true)
  })

  it('가운데가 깨져 읽지 못하면 있다는 것만 본다', () => {
    localStorage.setItem(KEY, 'a.%%%.c')
    expect(tokenAlive()).toBe(true)
  })
})
