<template>
  <!-- 시간·장소 정하기 (시작 전 언제든, 두 선수 모두). 보낸 칸만 바뀌고 상대에게 알림이 간다 -->
  <UiSheet :model-value="!!scheduleGame" :title="isRemote(scheduleGame?.venue) ? '언제 할까요?' : '언제, 어디서 할까요?'" @update:model-value="scheduleGame = null">
    <div class="space-y-5">
      <!-- 정하기 전에 상대와 이야기할 수 있게 (예전엔 시트를 닫고 채팅을 따로 찾아가야 했다) -->
      <div v-if="scheduleGame && dmTarget(scheduleGame)" class="flex items-center gap-3 rounded-xl bg-surface px-4 py-3">
        <p class="flex-1 t-caption">{{ dmTarget(scheduleGame)!.name }}님과 먼저 맞춰 봐요</p>
        <UiButton size="sm" variant="secondary" icon="far fa-paper-plane" @click="router.push('/chat/' + dmTarget(scheduleGame)!.id)">메시지</UiButton>
      </div>
      <div>
        <p class="t-label mb-2">시간</p>
        <div class="flex flex-wrap gap-2 mb-2">
          <UiChip v-for="w in quick" :key="w.label" :selected="schedTime === w.date()" @click="schedTime = w.date()">{{ w.label }}</UiChip>
        </div>
        <UiInput v-model="schedTime" type="datetime-local" />
      </div>
      <!-- 화상·다른 게임은 주소 대신 어디서인지만 -->
      <div v-if="isRemote(scheduleGame?.venue)">
        <p class="t-label mb-2">어디서</p>
        <UiInput v-model="schedPlace" :placeholder="VENUES.find((v) => v.value === scheduleGame?.venue)?.placeholder" />
      </div>
      <div v-else>
        <p class="t-label mb-2">장소</p>
        <!-- 이미 정한 곳이면 그대로 두고(시간만 바꿀 때 장소가 바뀌지 않게), 처음이면 내 동네(시·군·구 + 동, 도는 뺀다), 다른 곳이면 직접 -->
        <button v-if="placeMode === 'keep'" type="button" class="w-full flex items-center gap-3 h-12 px-4 rounded-xl bg-surface border border-line text-left" @click="placeSearchOn ? (pickerOpen = true) : (placeMode = myArea ? 'mine' : 'other')">
          <UiIcon name="location-dot" aria-hidden="true" />
          <span class="flex-1 t-body truncate">{{ scheduleGame?.matchLocation }}</span>
          <span class="t-micro underline underline-offset-2 flex-shrink-0">장소 바꾸기</span>
        </button>
        <!-- 검색으로 고른 공공장소 (안전·신뢰 G) -->
        <button v-else-if="placeMode === 'picked'" type="button" class="w-full flex items-center gap-3 min-h-12 py-2 px-4 rounded-xl bg-surface border border-line text-left" @click="pickerOpen = true">
          <UiIcon name="location-dot" aria-hidden="true" />
          <span class="flex-1 min-w-0"><span class="block t-body truncate">{{ pickedPlace.name }}</span><span class="block t-micro truncate">{{ pickedPlace.roadAddress || pickedPlace.address }}</span></span>
          <span class="t-micro underline underline-offset-2 flex-shrink-0">다시 고르기</span>
        </button>
        <UiInput v-if="placeMode === 'picked'" v-model="schedPlace" class="mt-2" placeholder="세부 장소 (선택) 예: 2번 코트, 정문 앞" />
        <template v-else>
          <!-- 장소는 지도에서 찾아 고른다. 글은 고른 뒤의 '세부 장소(선택)'뿐 (11/14 고병연: 처음 만나고 말고와 상관없이 찾기가 기본이다).
               장소 검색이 꺼진 서버에서만 예전처럼 지역과 이름을 적는다 -->
          <!-- 정해 둔 곳이 있으면 위 줄의 '장소 바꾸기'가 같은 일을 한다: 버튼을 둘 두지 않는다 (quality-rules R-1) -->
          <UiButton v-if="placeSearchOn && placeMode !== 'keep'" block variant="secondary" icon="location-dot" @click="pickerOpen = true">지도에서 장소 고르기</UiButton>
          <template v-if="!placeSearchOn">
          <div>
          <button v-if="placeMode === 'mine'" type="button" class="w-full flex items-center gap-3 h-12 px-4 rounded-xl bg-surface border border-line text-left" @click="placeMode = 'other'">
            <UiIcon name="location-dot" aria-hidden="true" />
            <span class="flex-1 t-body">{{ myArea.shortName }}</span>
            <span class="t-micro underline underline-offset-2">다른 곳</span>
          </button>
          <div v-else class="grid grid-cols-2 gap-2">
            <UiSelect v-model="schedRegion1" :options="region1Options" placeholder="시·도" />
            <UiSelect v-model="schedRegion2" :options="schedRegion2Options" placeholder="구·시·군" :disabled="!schedRegion1" />
          </div>
          <UiInput v-model="schedPlace" class="mt-2" :placeholder="`장소 이름 (예: ${myArea?.name || '동네'} 주민센터 체육관)`" />
          </div>
          </template>
        </template>
      </div>
      <PlacePickerSheet v-model="pickerOpen" :rule-title="scheduleGame?.rule?.ruleTitle ?? ''" :near="myArea?.lat ? { lat: myArea.lat, lon: myArea.lon } : undefined" @picked="(p: MyGame) => { pickedPlace = p; placeMode = 'picked' }" />
    </div>
    <template #footer>
      <p v-if="!canSubmitSchedule && !busy" class="t-micro text-center mb-2">시간이나 장소를 고르면 정할 수 있어요</p>
      <UiButton block :disabled="!canSubmitSchedule" :loading="busy" @click="submitSchedule">{{ scheduleDecided(scheduleGame) ? '바꾸기' : '정하기' }}</UiButton>
    </template>
  </UiSheet>
</template>

<script setup lang="ts">
// 내 경기의 시간·장소 정하기 시트 (GameView에서 옮김). 여는 것은 open(경기), 바쁨(busy)은 화면과 함께 쓴다
import { ref, computed, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import api from '../../api/api'
import { GET } from '@/api/client'
import PlacePickerSheet from '../map/PlacePickerSheet.vue'
import { UiButton, UiChip, UiIcon, UiInput, UiSelect, UiSheet } from '../ui'
import regionMap from '../../assets/regionMap.json'
import { VENUES, isRemote } from '../../utils/gameFormat'
import { parseRegion } from '../../utils/regionParser'
import { quickTimes } from '../../utils/when'
import { feel } from '../../utils/feel'
import { useToast } from '../../composables/useToast'
import { type MyGame, dmTarget, isMulti, scheduleDecided } from '../../utils/myGame'

const props = defineProps<{ busy: boolean; refresh: () => Promise<unknown> }>()
const emit = defineEmits<{ 'update:busy': [v: boolean] }>()
const router = useRouter()
const { showToast } = useToast()
const regions = regionMap as Record<string, string[]>
const region1Options = Object.keys(regions).filter((r) => r !== '전국')

const scheduleGame = ref<MyGame | null>(null)
const quick = quickTimes()
const schedTime = ref('')
const schedRegion1 = ref('')
const schedRegion2 = ref('')
const schedPlace = ref('')
const schedRegion2Options = computed(() => (regions[schedRegion1.value] || []).filter((r) => r !== '전체'))
watch(schedRegion1, () => (schedRegion2.value = ''))

// 장소 기본값: 내 지금 동네 (시·군·구 + 동). 한 번만 불러 둔다
const myArea = ref<MyGame | null>(null)
// keep: 이미 정한 장소 그대로 / mine: 내 동네 / other: 시·도와 구를 직접
const placeMode = ref('mine')
async function loadMyArea() {
  if (myArea.value) return
  const mine = await api.get('/api/neighborhoods/me').then((r: MyGame) => r.data).catch(() => null)
  myArea.value = mine?.neighborhoods?.find((n: MyGame) => n.active) || null
}
// 공공장소 찾기 (안전·신뢰 G): 서버에 장소 검색이 켜져 있을 때만 버튼을 보인다
const pickerOpen = ref(false)
const pickedPlace = ref<MyGame | null>(null)
const placeSearchOn = ref(false)
GET('/api/places/available').then((r) => (placeSearchOn.value = !!r.data)).catch(() => {})
const canSubmitSchedule = computed(() => {
  const g = scheduleGame.value
  if (!g) return false
  if (placeMode.value === 'picked') return !!pickedPlace.value
  if (isRemote(g.venue)) return !!schedTime.value || !!schedPlace.value.trim()
  if (placeMode.value === 'keep') return !!schedTime.value
  if (placeSearchOn.value) return !!schedTime.value
  return !!schedTime.value || (placeMode.value === 'mine' && !!myArea.value) || (schedRegion1.value && schedRegion2.value)
})

function open(g: MyGame) {
  // 시트를 먼저 연다 (동네를 불러오는 사이 다른 시트가 끼어들지 않게). 동네가 오면 기본 장소를 채운다
  scheduleGame.value = g
  pickedPlace.value = null
  placeMode.value = g.matchLocation && !isRemote(g.venue) ? 'keep' : myArea.value ? 'mine' : 'other'
  if (!myArea.value) loadMyArea().then(() => { if (scheduleGame.value?.id === g.id && placeMode.value === 'other' && myArea.value) placeMode.value = 'mine' })
  schedTime.value = g.matchDate ? String(g.matchDate).slice(0, 16) : ''
  const parsed = g.matchLocation ? parseRegion(g.matchLocation) : null
  schedRegion1.value = parsed?.region1 || ''
  nextTick(() => (schedRegion2.value = parsed?.region2 || ''))
  schedPlace.value = isRemote(g.venue) ? g.matchLocation || '' : ''
}

// 확정된 1:1에서 정한 시간을 바꾸면 상대가 받아야 바뀐다 (서버 GameService.needsTimeAgreement와 같게)
function timeNeedsAgreement(g: MyGame) {
  if (!g?.matchDate || !schedTime.value || isMulti(g) || !dmTarget(g)) return false
  const confirmed = g.type === 'my-game' ? g.status === 'SCHEDULED' : g.gameStatus === 'SCHEDULED'
  return confirmed && String(g.matchDate).slice(0, 16) !== schedTime.value.slice(0, 16)
}

async function submitSchedule() {
  emit('update:busy', true)
  try {
    const remote = isRemote(scheduleGame.value.venue)
    // 내 동네를 쓰면 주소는 '서울특별시 동대문구 회기동'(서버 지역 판정용), 화면에는 장소 이름이 먼저 보인다
    const mode = placeMode.value
    // 장소 찾기가 켜져 있으면 장소는 찾아서 고른 것만 보낸다 (고르지 않았으면 시간만 정한다)
    const typed = !placeSearchOn.value
    const area = remote || mode === 'keep' || mode === 'picked' || !typed ? null : mode === 'mine' ? myArea.value.fullName : schedRegion1.value && schedRegion2.value ? `${schedRegion1.value} ${schedRegion2.value}` : null
    const hasPlace = !!area
    await api.post(`/api/games/${scheduleGame.value.id}/schedule`, {
      matchDate: schedTime.value ? (schedTime.value.length === 16 ? `${schedTime.value}:00` : schedTime.value) : null,
      roadAddress: area,
      // 화상·다른 게임은 어디서인지만 보낸다 (서버가 주소 없이 받는다)
      detailAddress: remote || mode === 'picked' ? schedPlace.value.trim() || null : hasPlace ? schedPlace.value.trim() || (mode === 'mine' ? myArea.value.shortName : null) : null,
      place: mode === 'picked' ? { kakaoId: pickedPlace.value.kakaoId, name: pickedPlace.value.name, lat: pickedPlace.value.lat, lon: pickedPlace.value.lon } : null,
    })
    const changed = scheduleDecided(scheduleGame.value)
    const proposed = timeNeedsAgreement(scheduleGame.value)
    const who = dmTarget(scheduleGame.value)?.name
    scheduleGame.value = null
    feel('success')
    showToast(proposed ? `${who}님이 좋다고 하면 바뀌어요` : changed ? '바꿨어요' : '정했어요')
    await props.refresh()
  } catch (e) {
    showToast((e as MyGame).response?.data?.message || '정하지 못했어요')
  } finally {
    emit('update:busy', false)
  }
}

defineExpose({ open, isOpen: () => !!scheduleGame.value })
</script>
