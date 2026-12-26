// 경기 중 화면이 꺼지지 않게 (점수를 누르는 사이 폰이 잠기면 경기 흐름이 끊긴다). 12/26 GamePlayView에서 옮김
import { onUnmounted } from 'vue'

export function useWakeLock() {
  let wakeLock: WakeLockSentinel | null = null
  async function keepScreenOn() {
    try {
      if (document.visibilityState === 'visible' && !wakeLock) {
        wakeLock = (await navigator.wakeLock?.request('screen')) ?? null
        wakeLock?.addEventListener('release', () => (wakeLock = null))
      }
    } catch {
      // 지원하지 않는 기기·저전력 모드는 넘어간다
    }
  }
  onUnmounted(() => { wakeLock?.release().catch(() => {}) })
  return { keepScreenOn }
}
