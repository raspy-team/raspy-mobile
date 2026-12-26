// 시험용 로그인 토큰: 서명은 보지 않으니 exp만 맞으면 된다 (tokenAlive는 exp만 읽는다)
export function fakeJwt(expSec?: number): string {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `${b64({ alg: 'HS256' })}.${b64(expSec == null ? { sub: '1' } : { sub: '1', exp: expSec })}.sig`
}

/** 지금부터 sec초 뒤 끝나는 토큰 */
export const jwtIn = (sec: number) => fakeJwt(Math.floor(Date.now() / 1000) + sec)
