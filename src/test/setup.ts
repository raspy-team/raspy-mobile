// 모든 시험 앞: 저장소를 비우고 진짜 시계로 돌린다
import { afterEach, beforeEach, vi } from 'vitest'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
})
