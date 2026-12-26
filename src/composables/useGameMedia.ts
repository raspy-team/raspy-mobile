// 경기 중 사진·영상 찍기: 기기의 카메라 입력 하나로 찍어 이 기기 안(IndexedDB)에 담아 둔다. 결과 화면에서 골라 올린다 (12/26 GamePlayView에서 옮김)
import { ref } from 'vue'
import { addGamePicture, addGameVideo, compressVideo } from '../utils/gamePictureStorage'
import { compressImage } from '../utils/image'
import { useToast } from './useToast'

export function useGameMedia(gameId: string) {
  const { showToast } = useToast()
  const cameraInputRef = ref<HTMLInputElement | null>(null)
  const videoInputRef = ref<HTMLInputElement | null>(null)

  function triggerPhotoCapture() {
    cameraInputRef.value?.click()
  }
  function triggerVideoCapture() {
    videoInputRef.value?.click()
  }

  // 카메라 파일 선택 완료
  async function onCameraChange(e: Event) {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return

    // File을 base64로 변환
    const reader = new FileReader()

    reader.onload = async (event) => {
      try {
        const dataUrl = event.target!.result as string

        // 이미지 압축 (기본값 사용: 800px, quality 0.3)
        const compressed = await compressImage(dataUrl)

        // IndexedDB에 저장
        await addGamePicture(gameId, compressed)

        // 휴대폰 사진첩이 아니라 이 기기 안에 담아 둔다. 결과 화면에서 골라 올려야 남는다 (경로 5 리뷰 S10)
        showToast('사진을 담아 뒀어요. 경기가 끝나면 결과 화면에서 올려요')
      } catch (error) {
        console.error('사진 저장 실패:', error)
        if ((error as Error).message === 'QUOTA_EXCEEDED') {
          showToast('폰 저장 공간이 모자라요. 사진 몇 장을 지우고 다시 해 주세요')
        } else {
          showToast('사진을 저장하지 못했어요')
        }
      }
    }

    reader.onerror = () => {
      console.error('파일 읽기 실패')
      showToast('사진을 저장하지 못했어요')
    }

    reader.readAsDataURL(file)

    // input 초기화 (같은 파일 재선택 가능하도록)
    input.value = ''
  }

  // 동영상 파일 선택 완료
  async function onVideoChange(e: Event) {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return

    showToast('동영상 처리 중...')

    try {
      // 동영상 압축 (최대 2분)
      const { dataUrl, duration } = await compressVideo(file, 120)

      // IndexedDB에 저장
      await addGameVideo(gameId, dataUrl, duration)

      showToast(`영상(${Math.floor(duration)}초)을 담아 뒀어요. 경기가 끝나면 결과 화면에서 올려요`)
    } catch (error) {
      console.error('동영상 저장 실패:', error)
      if ((error as Error).message === 'QUOTA_EXCEEDED') {
        showToast('폰 저장 공간이 모자라요. 사진·영상 몇 개를 지우고 다시 해 주세요')
      } else {
        showToast('동영상을 저장하지 못했어요')
      }
    }

    // input 초기화
    input.value = ''
  }

  return { cameraInputRef, videoInputRef, triggerPhotoCapture, triggerVideoCapture, onCameraChange, onVideoChange }
}
