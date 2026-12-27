<template>
  <!-- 경기 시작: 장소가 없을 때만 장소 정하기: 지역(챔피언 단위) + 장소 이름. Google 자동완성은 키가 있을 때 덤 -->
  <UiSheet v-model="showPlaceForm" title="어디서 하나요?">
    <div class="space-y-4">
      <div v-if="!selectedPlace" class="grid grid-cols-2 gap-2">
        <UiSelect v-model="manualRegion1" :options="region1Options" placeholder="시·도" />
        <UiSelect v-model="manualRegion2" :options="region2Options" placeholder="구·시·군" :disabled="!manualRegion1" />
      </div>
      <UiInput ref="placeInput" v-model="searchQuery" label="장소 이름" placeholder="예: 관악구민체육센터" icon="fas fa-location-dot" />
      <UiCard v-if="selectedPlace" class="flex items-start gap-3">
        <div class="flex-1 min-w-0">
          <p class="t-body truncate">{{ selectedPlace.name }}</p>
          <p class="t-micro truncate">{{ selectedPlace.address }}</p>
        </div>
        <UiIconButton icon="fas fa-xmark" label="다시 고르기" @click="clearSelection" />
      </UiCard>
      <UiInput v-model="detailedPlace" label="자세한 위치" optional placeholder="예: 3층, A코트" />
    </div>
    <template #footer>
      <UiButton block :disabled="!canSubmitPlace" :loading="busy" @click="submitPlace">다음</UiButton>
    </template>
  </UiSheet>
</template>

<script setup lang="ts">
// 경기 시작 전 장소 정하기 시트 (GameView에서 옮김). 여는 것은 open(), 바쁨(busy)은 화면과 함께 쓴다
import { ref, computed, watch, nextTick } from 'vue'
import { POST } from '../../api/client'
import { UiButton, UiCard, UiIconButton, UiInput, UiSelect, UiSheet } from '../ui'
import regionMap from '../../assets/regionMap.json'
import { parseRegion } from '../../utils/regionParser'
import { useToast } from '../../composables/useToast'
import type { MyGame } from '../../utils/myGame'

const props = defineProps<{ busy: boolean; game: MyGame | null }>()
const emit = defineEmits<{ 'update:busy': [v: boolean]; placed: [] }>()
const { showToast } = useToast()
const regions = regionMap as Record<string, string[]>

const showPlaceForm = ref(false)
const searchQuery = ref('')
const detailedPlace = ref('')
const selectedPlace = ref<{ name: string; address: string } | null>(null)
const placeInput = ref<MyGame>(null)
const manualRegion1 = ref('')
const manualRegion2 = ref('')
const region1Options = Object.keys(regions).filter((r) => r !== '전국')
const region2Options = computed(() => (regions[manualRegion1.value] || []).filter((r) => r !== '전체'))
watch(manualRegion1, () => (manualRegion2.value = ''))
const canSubmitPlace = computed(
  () => !!selectedPlace.value || !!(manualRegion1.value && manualRegion2.value && searchQuery.value.trim()),
)

function open() {
  searchQuery.value = ''
  detailedPlace.value = ''
  selectedPlace.value = null
  manualRegion1.value = ''
  showPlaceForm.value = true
  nextTick(initGoogleAutocomplete)
}

// Google 장소 자동완성 (키가 있을 때만). 고르면 지역까지 자동으로 정해진다
function initGoogleAutocomplete() {
  const el = placeInput.value?.el
  const w = window as MyGame
  if (!w.google?.maps?.places || !el) return
  const ac = new w.google.maps.places.Autocomplete(el, {
    componentRestrictions: { country: 'kr' },
    fields: ['formatted_address', 'name', 'geometry'],
    types: ['establishment', 'geocode'],
  })
  ac.addListener('place_changed', () => {
    const p = ac.getPlace()
    const parsed = p.formatted_address && parseRegion(p.formatted_address)
    if (!parsed) return showToast('지역을 알 수 없는 주소예요. 지역을 직접 골라 주세요')
    selectedPlace.value = { name: p.name || '', address: parsed.fullAddress }
  })
}

function clearSelection() {
  selectedPlace.value = null
  searchQuery.value = ''
}

async function submitPlace() {
  const placeInfo = selectedPlace.value || {
    name: searchQuery.value.trim(),
    address: `${manualRegion1.value} ${manualRegion2.value}`,
  }
  emit('update:busy', true)
  let placed = false
  try {
    // '시간·장소 정하기'와 같은 길로 저장한다. set-region은 서버에서 트랜잭션 밖이라 저장되지 않아, 장소를 정해도 '경기 장소를 먼저 정해 주세요'로 시작이 막혔다 (12/27 화면으로 걷다 찾음)
    await POST('/api/games/{id}/schedule', {
      path: { id: Number(props.game.id) },
      body: {
        roadAddress: placeInfo.address,
        detailAddress: detailedPlace.value ? `${placeInfo.name} ${detailedPlace.value}` : placeInfo.name,
      },
    })
    showPlaceForm.value = false
    placed = true
  } catch (e) {
    showToast((e as MyGame).response?.data?.message || '장소를 저장하지 못했어요')
  } finally {
    emit('update:busy', false)
  }
  // 바쁨을 푼 뒤에 알린다: 받는 쪽(경기 시작)은 바쁘면 그냥 돌아가서, 장소를 정해도 경기가 시작되지 않았다 (12/26 화면 나누기 중 찾음)
  if (placed) emit('placed')
}

defineExpose({ open })
</script>
