<template>
  <!-- 사진·동영상: 평가와 떼어 모든 참가자에게. 팀·여럿 경기, 이미 평가한 1:1은 점수판에서 찍은 것을 올릴 곳이 없었다 (목적 판정 11/11 5번) -->
  <!-- 11/13: 경기 시작 때 인증샷 창을 뺐다. 사진은 여기서 붙인다. 그래서 찍은 것이 없어도 '사진 추가' 한 줄은 늘 보인다 -->
  <UiSection title="사진·영상">
    <template #action><span class="t-micro">{{ allPictures.length }}/5</span></template>

    <!-- 없을 때는 큰 빈 상자 대신 한 줄: 평가보다 앞서지 않게 -->
    <div v-if="allPictures.length === 0" class="flex gap-2">
      <UiButton variant="secondary" icon="fas fa-camera" class="flex-1" @click="openCamera">사진 추가</UiButton>
      <UiButton variant="secondary" icon="fas fa-video" class="flex-1" @click="openVideoRecorder">영상 추가</UiButton>
    </div>

    <div v-else class="space-y-4">
      <!-- 올릴 것 (끌어서 순서 바꾸기) -->
      <div v-if="selectedPictures.length">
        <p class="t-label mb-2">올릴 것 {{ selectedPictures.length }}개 <span class="t-micro">· 끌어서 순서 바꾸기</span></p>
        <div class="grid grid-cols-3 gap-2">
          <div
            v-for="(pic, index) in selectedPictures"
            :key="pic.id"
            :data-index="index"
            draggable="true"
            class="relative aspect-square rounded-lg overflow-hidden bg-surface-2 ring-2 ring-primary"
            :class="{ 'opacity-50': isDragging && (draggedIndex === index || touchStartIndex === index) }"
            @dragstart="handleDragStart(index)"
            @dragover.prevent="handleDragOver"
            @drop="handleDrop(index)"
            @dragend="handleDragEnd"
            @touchstart="handleTouchStart(index)"
            @touchmove.prevent="handleTouchMove($event)"
            @touchend="handleTouchEnd(index)"
          >
            <img v-if="pic.type === 'image'" :src="pic.dataUrl" alt="" class="w-full h-full object-cover pointer-events-none" />
            <video v-else :src="pic.dataUrl" class="w-full h-full object-cover pointer-events-none" />
            <span class="absolute top-1 left-1 min-w-6 h-6 px-1.5 rounded-full bg-primary text-primary-on text-xs font-bold flex items-center justify-center">{{ index + 1 }}</span>
            <span v-if="pic.type === 'video'" class="absolute bottom-1 left-1 px-1.5 rounded-md bg-black/60 text-white text-xs">{{ formatDuration(pic.duration) }}</span>
            <button
              type="button"
              class="absolute top-0 right-0 w-11 h-11 flex items-start justify-end p-1.5"
              aria-label="올리지 않기"
              @click.stop="deselectPicture(pic.id)"
            >
              <span class="w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center text-xs"><UiIcon name="fas fa-xmark" aria-hidden="true" /></span>
            </button>
          </div>
        </div>
      </div>

      <!-- 찍은 것 -->
      <div v-if="unselectedPictures.length">
        <p class="t-label mb-2">{{ selectedPictures.length ? '찍은 것' : '올릴 사진을 눌러 고르세요' }}</p>
        <div class="grid grid-cols-3 gap-2">
          <div
            v-for="pic in unselectedPictures"
            :key="pic.id"
            class="relative aspect-square rounded-lg overflow-hidden bg-surface-2"
          >
            <button type="button" class="w-full h-full" :aria-label="pic.type === 'video' ? '동영상 고르기' : '사진 고르기'" @click="selectPicture(pic)">
              <img v-if="pic.type === 'image'" :src="pic.dataUrl" alt="" class="w-full h-full object-cover" />
              <video v-else :src="pic.dataUrl" class="w-full h-full object-cover" />
            </button>
            <span v-if="pic.type === 'video'" class="absolute bottom-1 left-1 px-1.5 rounded-md bg-black/60 text-white text-xs pointer-events-none">{{ formatDuration(pic.duration) }}</span>
            <button
              type="button"
              class="absolute top-0 right-0 w-11 h-11 flex items-start justify-end p-1.5"
              aria-label="삭제"
              @click.stop="deletePicture(pic.id)"
            >
              <span class="w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center text-xs"><UiIcon name="fas fa-trash" aria-hidden="true" /></span>
            </button>
          </div>
        </div>
      </div>

      <div v-if="allPictures.length < 5" class="flex gap-2">
        <UiButton variant="secondary" icon="fas fa-camera" class="flex-1" @click="openCamera">사진 추가</UiButton>
        <UiButton variant="secondary" icon="fas fa-video" class="flex-1" @click="openVideoRecorder">영상 추가</UiButton>
      </div>
      <!-- 평가가 없는 사람은 사진만 따로 올린다 -->
      <UiButton v-if="photoOnly && selectedPictures.length" block :loading="uploadingPictures" @click="uploadPicturesOnly">고른 {{ selectedPictures.length }}개 올리기</UiButton>
    </div>
  </UiSection>
</template>

<script setup lang="ts">
// 경기 결과의 사진·영상 칸 (GameResultView에서 옮김). 상태와 올리기는 화면의 useResultMedia가 갖는다
import type { useResultMedia } from '../../composables/useResultMedia'
import { UiButton, UiIcon, UiSection } from '../ui'

const props = defineProps<{ media: ReturnType<typeof useResultMedia>; photoOnly: boolean }>()
const {
  allPictures, selectedPictures, unselectedPictures, draggedIndex, touchStartIndex, isDragging,
  openCamera, openVideoRecorder, formatDuration, selectPicture, deselectPicture, deletePicture,
  handleDragStart, handleDragOver, handleDragEnd, handleDrop, handleTouchStart, handleTouchMove, handleTouchEnd,
  uploadingPictures, uploadPicturesOnly,
} = props.media
</script>
