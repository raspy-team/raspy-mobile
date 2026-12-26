// 경기방 소켓 (점수·채팅)
import { Client, type StompSubscription } from '@stomp/stompjs'
import { WS_URL } from '@/config/server'
import { getToken } from '../utils/storage'

type RoomId = string | number
type Cb = () => void

let stompClient: Client | null = null
let subscription: StompSubscription | null = null
let currentRoomId: RoomId | null = null
let _onMessage: ((msg: any) => void) | null = null
let _onConnecting: Cb | null = null
let _onConnected: Cb | null = null
let _onDisconnected: Cb | null = null

export const socket = {
  /**
   * 방 번호가 바뀔 때마다 연결. 같은 방일 때는 재연결X.
   */
  connect(roomId: RoomId | null | undefined) {
    if (!roomId) {
      console.warn('[stomp] connect() called with empty roomId')
      return
    }
    if (currentRoomId === roomId && stompClient && stompClient.connected) {
      // 이미 같은 방에 연결돼있으면 무시
      if (_onConnected) _onConnected()
      return
    }
    // 방이 바뀌면 기존 소켓과 구독 완전 정리
    this.disconnect({ clearRoomId: false })
    currentRoomId = roomId
    const token = getToken()
    // 로그인이 풀렸으면 붙지 않는다: 토큰 없이("null") 붙으면 서버가 끊고, 끊길 때마다 2초 뒤 다시 붙어 끝없이 되풀이했다 (11/16)
    if (!token) { currentRoomId = null; return }

    if (_onConnecting) _onConnecting()

    stompClient = new Client({
      brokerURL: WS_URL,
      connectHeaders: { token },
      reconnectDelay: 5000,
      // 프레임마다 찍던 디버그 로그(메시지 본문 포함)는 끈다
      debug: () => {},
      onConnect: () => {
        if (_onConnected) _onConnected()
        socket._subscribe(currentRoomId)
      },
      onStompError: frame => {
        console.error('STOMP error:', frame.headers['message'], frame.body)
        if (_onDisconnected) _onDisconnected()
      },
      onWebSocketClose: () => {
        if (_onDisconnected) _onDisconnected()
        if (currentRoomId && !hiddenPause) {
          // 네트워크 단절 등 재연결
          setTimeout(() => socket.connect(currentRoomId), 2000)
        }
      },
    })
    stompClient.activate()
  },

  /**
   * 구독 (항상 현재 roomId만)
   */
  _subscribe(roomId: RoomId | null) {
    if (!stompClient || !stompClient.connected) {
      return
    }
    if (!roomId) {
      console.error('[stomp] subscribe ERROR: roomId is null/undefined!')
      return
    }
    if (subscription) {
      try {
        subscription.unsubscribe()
      } catch {
        // 이미 끊긴 구독이면 그냥 넘어간다
      }
      subscription = null
    }
    subscription = stompClient.subscribe(`/topic/ws/${roomId}`, ({ body }) => {
      if (_onMessage) _onMessage(JSON.parse(body))
    })
  },

  /**
   * 콜백 등록 (실제 메시지 받을 때)
   */
  onMessage(cb: ((msg: any) => void) | null) {
    _onMessage = cb
  },

  onConnecting(cb: Cb | null) {
    _onConnecting = cb
  },
  onConnected(cb: Cb | null) {
    _onConnected = cb
  },
  onDisconnected(cb: Cb | null) {
    _onDisconnected = cb
  },

  /**
   * 연결 완전 해제. clearRoomId=true면 roomId까지 클리어.
   */
  disconnect({ clearRoomId = false }: { clearRoomId?: boolean } = {}) {
    if (subscription) {
      try {
        subscription.unsubscribe()
      } catch {
        // 이미 끊긴 구독이면 그냥 넘어간다
      }
      subscription = null
    }
    if (stompClient) {
      stompClient.deactivate()
      stompClient = null
    }
    if (clearRoomId) {
      currentRoomId = null
    }
    if (_onDisconnected) _onDisconnected()
  },

  /** 보냈으면 true. 연결이 끊겨 있으면 false (예전엔 조용히 버려 입력만 지워졌다) */
  sendChat(roomId: RoomId, content: string) {
    if (stompClient && stompClient.connected) {
      stompClient.publish({
        destination: `/app/chat/${roomId}`,
        body: JSON.stringify({ content }),
      })
      return true
    }
    return false
  },
  /** 보냈으면 true. 연결이 끊겨 있으면 보내지 못하고 false (예전엔 조용히 버렸다) */
  sendGameEvent(roomId: RoomId, payload: unknown) {
    if (stompClient && stompClient.connected) {
      stompClient.publish({
        destination: `/app/score/${roomId}`,
        body: JSON.stringify(payload),
      })
      return true
    }
    return false
  },
}

// 앱을 내려놓으면 방 연결을 끊고, 다시 보면 같은 방에 다시 붙는다 (11/11 쌓이는 피로).
// 서버는 방에 붙어 있는 사람에게 메시지 알림을 보내지 않는다. 내려놓은 폰의 연결이 살아 있으면 알림을 못 받는다
let hiddenPause = false
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (!currentRoomId || !stompClient) return
      hiddenPause = true
      socket.disconnect({ clearRoomId: false })
    } else if (hiddenPause) {
      hiddenPause = false
      if (currentRoomId) socket.connect(currentRoomId)
    }
  })
}
