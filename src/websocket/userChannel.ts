// 로그인한 동안 내 채널(/topic/user/{내 id})을 하나 열어둔다.
// 서버가 "바뀜" 신호(type, gameId)를 보내면 구독한 화면이 필요한 것만 다시 불러온다. 몇 초마다 묻는 폴링을 대신한다.
import { Client, type StompSubscription } from '@stomp/stompjs'
import { WS_URL } from '@/config/server'
import { getMyId } from '@/utils/me'
import { forgetResponses } from '../api/api'
import { getToken } from '../utils/storage'

/** 내 채널 신호: 서버가 보내는 { type, gameId ... }, 다시 붙었을 때 { type: 'RECONNECTED' } */
export type UserEvent = { type: string; gameId?: number; [k: string]: unknown }
type Topic = { cb: (body: any) => void; sub: StompSubscription | null; headers: Record<string, string> }

let client: Client | null = null
const listeners = new Set<(event: UserEvent) => void>()
const lobbyListeners = new Set<() => void>()
// 화면이 잠깐 듣는 공개 채널 (예: 경기 중계 /topic/game-live/{id}). 연결이 다시 붙으면 다시 구독한다
const topics = new Map<string, Topic>() // destination → { cb, sub, headers }

let guestClient = false
export async function openUserChannel() {
  const token = getToken()
  // 손님 연결로 중계를 보다가 로그인했으면 내 채널로 다시 붙는다
  if (client && guestClient && token) closeUserChannel()
  if (client) return
  if (!token) {
    // 로그인 전: 중계 같은 공개 채널을 들을 때만 손님으로 붙는다 (경로 5 리뷰 S1: 중계 링크가 가입 벽이었다)
    if (topics.size) openGuestChannel()
    return
  }
  let myId: number | null
  try {
    myId = await getMyId()
  } catch {
    return
  }
  const c = new Client({
    brokerURL: WS_URL,
    connectHeaders: { token },
    reconnectDelay: 5000,
    onConnect: () => {
      c.subscribe(`/topic/user/${myId}`, ({ body }) => {
        const event = JSON.parse(body)
        forgetResponses() // 바뀐 것이 있다: 뒤로 갈 때 쓰려고 받아 둔 답을 버린다 (api/api.js)
        listeners.forEach((cb) => cb(event))
      })
      // 지금 기다리는 사람 목록이 바뀌었다 (모두에게 같은 신호). 목록을 보는 화면만 다시 불러온다
      c.subscribe('/topic/lobbies', () => lobbyListeners.forEach((cb) => cb()))
      topics.forEach((t, destination) => { t.sub = c.subscribe(destination, ({ body }) => t.cb(JSON.parse(body)), t.headers) })
      // 끊겨 있던 사이 놓친 신호가 있을 수 있으니 다시 붙으면 한 번 새로고침하게 알린다
      forgetResponses()
      listeners.forEach((cb) => cb({ type: 'RECONNECTED' }))
    },
  })
  client = c
  c.activate()
}

function openGuestChannel() {
  guestClient = true
  const c = new Client({
    brokerURL: WS_URL,
    connectHeaders: { guest: '1' },
    reconnectDelay: 5000,
    onConnect: () => {
      topics.forEach((t, destination) => { t.sub = c.subscribe(destination, ({ body }) => t.cb(JSON.parse(body)), t.headers) })
    },
  })
  client = c
  c.activate()
}

export function closeUserChannel() {
  client?.deactivate()
  client = null
  guestClient = false
}

/** 신호를 받을 함수를 등록한다. 돌려받은 함수를 부르면 해제된다 */
export function onUserEvent(cb: (event: UserEvent) => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/**
 * 화면에서 쓰는 형태: 신호가 오거나, 앱으로 다시 돌아왔을 때(탭 전환·잠금 해제) refresh를 부른다.
 * 돌려받은 함수로 정리한다.
 */
export function refreshOnChange(refresh: () => unknown) {
  const off = onUserEvent(() => refresh())
  const onVisible = () => document.visibilityState === 'visible' && refresh()
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    off()
    document.removeEventListener('visibilitychange', onVisible)
  }
}

/** 지금 기다리는 사람 목록이 바뀔 때. 돌려받은 함수로 해제한다 */
export function onLobbyChange(cb: () => void) {
  lobbyListeners.add(cb)
  return () => lobbyListeners.delete(cb)
}

/** 공개 채널 하나를 듣는다. headers는 구독 머리글(예: 중계를 익명으로 볼 때 { anon: 'true' }). 돌려받은 함수로 그만 듣는다 */
export function subscribeTopic(destination: string, cb: (body: any) => void, headers: Record<string, string> = {}) {
  const t: Topic = { cb, sub: null, headers }
  topics.set(destination, t)
  if (client?.connected) t.sub = client.subscribe(destination, ({ body }) => cb(JSON.parse(body)), headers)
  openUserChannel()
  return () => {
    t.sub?.unsubscribe()
    topics.delete(destination)
  }
}

/** 서버로 보낸다 (광장 걷기·말). 연결이 아직 없으면 false (화면이 잠깐 뒤 다시 보낸다) */
export function publish(destination: string, body: unknown = {}) {
  if (!client?.connected) return false
  client.publish({ destination, body: JSON.stringify(body) })
  return true
}

/** 연결이 붙었는지 (광장 화면이 연결을 기다릴 때) */
export function isChannelOpen() {
  return !!client?.connected
}
