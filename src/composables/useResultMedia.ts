// 경기 결과의 사진·영상: 점수판에서 찍어 이 기기(IndexedDB)에 담아 둔 것을 고르고 순서를 바꿔 올린다 (12/26 GameResultView에서 옮김)
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ref, computed } from 'vue'
import api from '../api/api'
import { confirmDialog } from './useConfirm'
import { useToast } from './useToast'
import {
  getGamePictures,
  removeGamePicture,
  addGamePicture,
  addGameVideo,
  compressVideo,
} from '../utils/gamePictureStorage'
import { compressImage, dataUrlToFile } from '../utils/image'

export function useResultMedia(gameId: string) {
  const { showToast } = useToast()
  const cameraInputRef = ref<HTMLInputElement | null>(null)
  const videoInputRef = ref<HTMLInputElement | null>(null)

  // 사진 관련 상태
  const allPictures = ref<any[]>([])
  const selectedPictures = ref<any[]>([])
  const draggedIndex = ref<number | null>(null)
  const touchStartIndex = ref<number | null>(null)
  const touchCurrentIndex = ref<number | null>(null)
  const isDragging = ref(false)

  // 선택되지 않은 사진들
  const unselectedPictures = computed(() => {
    const selectedIds = new Set(selectedPictures.value.map((p) => p.id))
    return allPictures.value.filter((p) => !selectedIds.has(p.id))
  })

  // 카메라 열기
  const openCamera = () => {
    if (allPictures.value.length >= 5) {
      showToast('사진·동영상은 5개까지 남길 수 있어요')
      return
    }
    cameraInputRef.value?.click()
  }

  // 동영상 촬영기 열기
  const openVideoRecorder = () => {
    if (allPictures.value.length >= 5) {
      showToast('사진·동영상은 5개까지 남길 수 있어요')
      return
    }
    videoInputRef.value?.click()
  }

  // 카메라 파일 선택 완료
  const onCameraChange = async (e: any) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (allPictures.value.length >= 5) {
      showToast('사진·동영상은 5개까지 남길 수 있어요')
      e.target.value = ''
      return
    }

    const reader = new FileReader()

    reader.onload = async (event) => {
      try {
        const dataUrl = event.target!.result as string

        // 이미지 압축 (기본값 사용: 1200px, quality 0.6)
        const compressed = await compressImage(dataUrl)

        // IndexedDB에 저장
        await addGamePicture(gameId, compressed)

        // 목록 갱신
        allPictures.value = await getGamePictures(gameId)

        showToast('사진을 저장했어요')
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

    // input 초기화
    e.target.value = ''
  }

  // 동영상 파일 선택 완료
  const onVideoChange = async (e: any) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (allPictures.value.length >= 5) {
      showToast('사진·동영상은 5개까지 남길 수 있어요')
      e.target.value = ''
      return
    }

    showToast('동영상을 저장하는 중이에요')

    try {
      // 동영상 압축 (최대 2분)
      const { dataUrl, duration } = await compressVideo(file, 120)

      // IndexedDB에 저장
      await addGameVideo(gameId, dataUrl, duration)

      // 목록 갱신
      allPictures.value = await getGamePictures(gameId)

      showToast(`동영상을 저장했어요 (${Math.floor(duration)}초)`)
    } catch (error) {
      console.error('동영상 저장 실패:', error)
      if ((error as Error).message === 'QUOTA_EXCEEDED') {
        showToast('폰 저장 공간이 모자라요. 사진·영상 몇 개를 지우고 다시 해 주세요')
      } else {
        showToast('동영상을 저장하지 못했어요')
      }
    }

    // input 초기화
    e.target.value = ''
  }

  // 동영상 길이 포맷팅 (초 -> mm:ss)
  const formatDuration = (seconds: number) => {
    if (!seconds) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // 사진 선택
  const selectPicture = (pic: any) => {
    if (selectedPictures.value.length >= 5) {
      showToast('5개까지 고를 수 있어요')
      return
    }
    selectedPictures.value.push(pic)
  }

  // 사진 선택 해제
  const deselectPicture = (picId: string) => {
    selectedPictures.value = selectedPictures.value.filter((p) => p.id !== picId)
  }

  // 사진 삭제 (기기에만 있던 것이라 되돌릴 수 없다)
  const deletePicture = async (picId: string) => {
    const ok = await confirmDialog({ title: '삭제할까요?', message: '지우면 되돌릴 수 없어요', confirmText: '삭제', danger: true })
    if (!ok) return
    allPictures.value = await removeGamePicture(gameId, picId)
    selectedPictures.value = selectedPictures.value.filter((p) => p.id !== picId)
  }

  // 드래그 시작 (마우스)
  const handleDragStart = (index: number) => {
    draggedIndex.value = index
    isDragging.value = true
  }

  // 드래그 오버
  const handleDragOver = (e: Event) => {
    e.preventDefault()
  }

  // 드래그 종료
  const handleDragEnd = () => {
    isDragging.value = false
    draggedIndex.value = null
  }

  // 드롭 (마우스)
  const handleDrop = (dropIndex: number) => {
    if (draggedIndex.value === null) return

    const draggedItem = selectedPictures.value[draggedIndex.value]
    selectedPictures.value.splice(draggedIndex.value, 1)
    selectedPictures.value.splice(dropIndex, 0, draggedItem)

    isDragging.value = false
    draggedIndex.value = null
  }

  // 터치 드래그 시작
  const handleTouchStart = (index: number) => {
    touchStartIndex.value = index
    isDragging.value = true
  }

  // 터치 드래그 중
  const handleTouchMove = (e: TouchEvent) => {
    if (touchStartIndex.value === null) return

    const touch = e.touches[0]
    const elementAtPoint = document.elementFromPoint(touch.clientX, touch.clientY)

    if (elementAtPoint) {
      const closestItem = elementAtPoint.closest('[data-index]')
      if (closestItem) {
        const newIndex = parseInt(closestItem.getAttribute('data-index') as string)
        touchCurrentIndex.value = newIndex
      }
    }
  }

  // 터치 드래그 종료
  const handleTouchEnd = (dropIndex: number) => {
    if (touchStartIndex.value === null) return

    const targetIndex = touchCurrentIndex.value !== null ? touchCurrentIndex.value : dropIndex

    if (touchStartIndex.value !== targetIndex) {
      const draggedItem = selectedPictures.value[touchStartIndex.value]
      selectedPictures.value.splice(touchStartIndex.value, 1)
      selectedPictures.value.splice(targetIndex, 0, draggedItem)
    }

    isDragging.value = false
    touchStartIndex.value = null
    touchCurrentIndex.value = null
  }

  // 사진/동영상 제출
  // 평가 보내기가 사진을 올린 뒤 실패하면 다시 누를 때 같은 사진이 또 올라갔다: 올린 뒤엔 고른 것을 비운다
  let picturesUploaded = false
  const submitPictures = async () => {
    if (selectedPictures.value.length === 0 || picturesUploaded) {
      return Promise.resolve()
    }

    try {
      const formData = new FormData()

      selectedPictures.value.forEach((pic, index) => {
        if (pic.type === 'image') {
          const file = dataUrlToFile(pic.dataUrl, `game_${gameId}_${index}.jpg`)
          formData.append('pictures', file)
        } else if (pic.type === 'video') {
          const file = dataUrlToFile(pic.dataUrl, `game_${gameId}_${index}.webm`)
          formData.append('videos', file)
        }
      })

      await api.post(`/api/games/${gameId}/pictures`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })
      picturesUploaded = true

      return Promise.resolve()
    } catch (err) {
      console.error('미디어 제출 실패:', err)
      return Promise.reject(err)
    }
  }

  // 평가 없이 사진만 올리기
  const uploadingPictures = ref(false)
  async function uploadPicturesOnly() {
    uploadingPictures.value = true
    try {
      await submitPictures()
      // 올린 것은 목록에서 빼고, 다음에 고른 것은 다시 올릴 수 있게
      const sent = new Set(selectedPictures.value.map((p) => p.id))
      allPictures.value = allPictures.value.filter((p) => !sent.has(p.id))
      selectedPictures.value = []
      picturesUploaded = false
      showToast('올렸어요')
    } catch (e) {
      showToast((e as any).response?.data?.message || '올리지 못했어요. 다시 해 주세요')
    } finally {
      uploadingPictures.value = false
    }
  }
  /** 이 기기에 담아 둔 사진·영상을 다시 읽는다 (결과를 불러올 때) */
  async function loadPictures() {
    allPictures.value = await getGamePictures(gameId)
  }

  return {
    cameraInputRef, videoInputRef, allPictures, selectedPictures, unselectedPictures, draggedIndex, touchStartIndex, isDragging,
    openCamera, openVideoRecorder, onCameraChange, onVideoChange, formatDuration, selectPicture, deselectPicture, deletePicture,
    handleDragStart, handleDragOver, handleDragEnd, handleDrop, handleTouchStart, handleTouchMove, handleTouchEnd,
    submitPictures, uploadingPictures, uploadPicturesOnly, loadPictures,
  }
}
