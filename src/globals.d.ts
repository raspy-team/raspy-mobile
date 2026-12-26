// 브라우저 전역에 붙는 것들 (앱 껍데기·지도·구글·저장소 대체). 타입이 없는 외부 SDK라 쓰는 만큼만 적는다
export {}

declare global {
  interface Window {
    /** iOS 앱 껍데기(WKWebView)의 메시지 통로 */
    webkit?: { messageHandlers?: Record<string, { postMessage: (msg: unknown) => void } | undefined> }
    /** 옛 안드로이드 앱 껍데기가 넣는 다리 */
    AndroidApp?: Record<string, ((...args: unknown[]) => unknown) | undefined>
    /** 카카오 지도 SDK (utils/kakaoMap.ts가 읽어 온다) */
    kakao?: any
    /** 구글 Places SDK (utils/autocomplete.ts) */
    google?: any
    /** 저장소가 막혀 메모리 저장소로 바꿔 끼웠다 (utils/storageShim.ts) */
    __memoryStorage?: boolean
  }
  interface Navigator {
    /** iOS 사파리: 홈 화면에 추가한 앱으로 열렸나 */
    standalone?: boolean
  }
}

// api.js가 읽는 요청 옵션
declare module 'axios' {
  interface AxiosRequestConfig {
    /** 실패해도 '서버에 연결하지 못했어요' 띠를 띄우지 않고, 503을 다시 보내지 않는다 */
    quiet?: boolean
    /** 401이어도 api.js가 /init으로 보내지 않는다 (부른 쪽이 갈 곳을 정한다) */
    skipAuthRedirect?: boolean
  }
}
