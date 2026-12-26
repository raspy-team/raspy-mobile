// '내 경기'(GameView)의 경기 시작: 장소 → 바로 시작 (인증샷은 결과 화면으로, 11/13). 12/26 GameView에서 옮김
import { local, LS } from '@/utils/storage'
import { ref, computed, onMounted, onBeforeUnmount, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api/api'
import { isRemote } from '../utils/gameFormat'
import { feel } from '../utils/feel'
import { compressImage, dataUrlToFile } from '../utils/image'
import type { MyGame } from '../utils/myGame'
import { useToast } from './useToast'

/** busy는 화면과 함께 쓴다. openPlaceForm은 장소가 없을 때 여는 시트 (StartPlaceSheet.open) */
export function useGameStart(busy: Ref<boolean>, openPlaceForm: () => void) {
  const router = useRouter()
  const { showToast } = useToast()
  const startGame = ref<MyGame | null>(null)
  const showCameraModal = ref(false)
  const capturedPhotoFile = ref<File | null>(null)

  // 인증샷 창의 한 줄: 어디서 하는지와 사진이 어디에 보이는지만
  const startSubtitle = computed(() => [startGame.value?.matchLocation?.trim(), '사진은 소식에 보여요'].filter(Boolean).join(' · '))

  function openStart(game: MyGame) {
    startGame.value = game
    // 화상·다른 게임은 장소를 묻지 않는다
    if (isRemote(game.venue)) return goCamera()
    // 장소가 정해져 있으면 확인 창 없이 바로 인증샷으로 (UX ④: 창이 두 번 떴다). 장소는 카드의 '바꾸기'로 미리 바꾼다
    if (game.matchLocation && game.matchLocation.trim()) goCamera()
    else openPlaceForm()
  }

  // 시작 사진을 세 번 연달아 건너뛴 사람은 시트 없이 바로 시작한다. 사진은 점수판 '더보기 › 사진 찍기'로 언제든 (11/11 쌓이는 피로 전수표)
  const skipKey = LS.START_PHOTO_SKIPS
  const skips = () => { try { return Number(local.get(skipKey) || 0) } catch { return 0 } }
  // 시작은 한 번에: 인증샷 창은 띄우지 않는다 (11/13 앱 기능 좁히기: 코트에 마주 선 순간 매번 단계 하나를 더 거쳤다).
  // 사진은 끝난 뒤 결과 화면에서 원하면 붙인다 (자랑하고 싶은 때도, 사진이 쓰이는 결과 카드·공유 그림도 끝이다)
  function goCamera() {
    capturedPhotoFile.value = null
    confirmStart()
  }

  function onPhotoCapture(file: File | null) {
    capturedPhotoFile.value = file
    try { local.set(skipKey, file ? '0' : String(skips() + 1)) } catch { /* 다음에도 시트가 열릴 뿐 */ }
    confirmStart()
  }

  async function confirmStart() {
    if (busy.value) return
    busy.value = true
    try {
      const form = new FormData()
      if (capturedPhotoFile.value) form.append('photo', capturedPhotoFile.value)
      await api.post(`/api/games/${startGame.value.id}/start`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
      showCameraModal.value = false
      feel('success')
      router.push(`/games/${startGame.value.id}/play`)
    } catch (e) {
      showToast((e as MyGame).response?.data?.message || '경기를 시작하지 못했어요')
    } finally {
      busy.value = false
    }
  }

  // iOS 앱의 네이티브 카메라는 결과를 전역 콜백으로 돌려준다
  async function handleNativeCamera(base64Image: string) {
    try {
      onPhotoCapture(dataUrlToFile(await compressImage(base64Image), 'camera-photo.jpg'))
    } catch {
      showToast('사진을 저장하지 못했어요')
    }
  }
  const w = window as MyGame
  onMounted(() => {
    w.onCameraResult = handleNativeCamera
    w.onGameViewCameraResult = handleNativeCamera
  })
  onBeforeUnmount(() => {
    if (w.onCameraResult === handleNativeCamera) w.onCameraResult = null
    if (w.onGameViewCameraResult === handleNativeCamera) w.onGameViewCameraResult = null
  })

  return { startGame, showCameraModal, startSubtitle, openStart, goCamera, onPhotoCapture }
}
