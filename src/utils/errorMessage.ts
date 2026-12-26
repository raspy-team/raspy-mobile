/** 서버가 준 오류 문구, 없으면 fallback (게임 화면들이 같은 모양으로 쓴다) */
export function errorMessage(e: unknown, fallback: string) {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message || fallback
}
