<template>
  <!-- 중계에 딸린 것: 링크 보내기·끄기·관중 소리 -->
  <UiSheet v-model="liveMenu" title="중계">
    <UiList>
      <!-- 점수판을 떠나지 않고 링크만 보낸다 (예전엔 중계 화면으로 가 경기 중 연결이 끊겼다) -->
      <UiListItem icon="share" title="중계 링크 보내기" subtitle="보내면 친구가 점수를 보며 응원해요" @click="liveMenu = false; emit('share-live')" />
      <UiListItem icon="eye-slash" :title="watchOff ? '중계 다시 켜기' : '중계 끄기'" :subtitle="watchOff ? '지금은 선수 말고는 이 경기를 볼 수 없어요' : '끄면 선수 말고는 이 경기를 볼 수 없어요'" @click="liveMenu = false; emit('toggle-watch-off')" />
      <UiListItem icon="volume" :title="soundOn ? '관중 소리 끄기' : '관중 소리 켜기'" subtitle="관중이 응원하면 이 휴대폰에서 박수 소리가 나요" @click="liveMenu = false; emit('toggle-sound')" />
    </UiList>
  </UiSheet>

  <!-- 더보기: 아이콘마다 이름을 붙여 고른다 -->
  <UiSheet :model-value="modelValue" @update:model-value="(v: boolean) => emit('update:modelValue', v)">
    <UiList>
      <UiListItem icon="book-open" title="규칙 보기" @click="menuThen(() => emit('rule'))" />
      <!-- 메뉴는 일곱 줄 이하 (quality-rules R-7: 열 줄이 한 화면을 다 채웠다). 중계에 딸린 셋은 한 줄 뒤로, 사진·영상은 한 줄에 -->
      <UiListItem icon="eye" title="중계" :subtitle="watchOff ? '꺼 둠 · 선수 말고는 볼 수 없어요' : '링크 보내기 · 끄기 · 관중 소리'" chevron @click="menuThen(() => (liveMenu = true))" />
      <UiListItem icon="list" title="경기 기록" subtitle="누가 언제 점수를 냈는지" @click="menuThen(() => emit('log'))" />
      <UiListItem icon="camera" title="사진·영상 찍기">
        <template #trailing>
          <span class="flex gap-2">
            <UiButton size="sm" variant="secondary" @click.stop="menu(() => emit('photo'))">사진</UiButton>
            <UiButton size="sm" variant="secondary" @click.stop="menu(() => emit('video'))">영상</UiButton>
          </span>
        </template>
      </UiListItem>
      <UiListItem icon="pen-to-square" title="점수만 적기" subtitle="점수판을 안 쓰고 끝난 점수를 적어요" @click="menuThen(() => emit('entry'))" />
    </UiList>
    <!-- 위험한 줄은 자주 누르는 줄과 떨어뜨려 따로 묶는다 (quality-rules O-6) -->
    <UiList class="mt-4">
      <UiListItem v-if="!nothingScored" icon="rotate-left" title="처음부터 다시" danger @click="menuThen(() => emit('reset'))" />
      <UiListItem icon="xmark" title="경기 취소" danger @click="menuThen(() => emit('cancel'))" />
    </UiList>
  </UiSheet>
</template>

<script setup lang="ts">
// 점수판의 더보기 시트와 그 안의 중계 시트 (GamePlayView에서 옮김). 고른 일은 화면이 한다
import { ref } from 'vue'
import { UiButton, UiList, UiListItem, UiSheet } from '../ui'

defineProps<{ modelValue: boolean; watchOff: boolean; soundOn: boolean; nothingScored: boolean }>()
const emit = defineEmits<{
  'update:modelValue': [v: boolean]
  'share-live': []; 'toggle-watch-off': []; 'toggle-sound': []
  rule: []; log: []; photo: []; video: []; entry: []; reset: []; cancel: []
}>()
const liveMenu = ref(false)

// 더보기에서 고르면 시트를 닫고 바로 한다 (사진·영상은 누른 그 순간에 열어야 폰이 막지 않는다)
function menu(cb: () => void) {
  emit('update:modelValue', false)
  cb()
}
// 다음 시트·확인 창을 여는 갈래: 더보기 시트의 기록 칸이 걷힌 뒤에 연다. 바로 열면 칸이 남아 닫은 뒤 뒤로를 두 번 눌러야 했다 (경로 5 리뷰 S7)
function menuThen(cb: () => void) {
  emit('update:modelValue', false)
  let done = false
  const go = () => {
    if (done) return
    done = true
    window.removeEventListener('popstate', go)
    cb()
  }
  window.addEventListener('popstate', go)
  setTimeout(go, 300)
}
</script>
