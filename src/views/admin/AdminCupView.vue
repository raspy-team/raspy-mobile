<template>
  <div>
    <UiTopBar title="기록 대회" back="/admin">
      <template #right><UiIconButton icon="plus" label="대회 만들기" @click="edit(null)" /></template>
    </UiTopBar>

    <main class="px-4 pt-4 pb-12 max-w-xl mx-auto">
      <UiListSkeleton v-if="loading" :rows="3" shape="tile" />
      <UiCard v-else-if="loadFailed">
        <UiEmptyState icon="triangle-exclamation" title="불러오지 못했어요"><UiButton variant="secondary" @click="load">다시 시도</UiButton></UiEmptyState>
      </UiCard>
      <UiCard v-else-if="!cups.length">
        <UiEmptyState icon="stopwatch" title="만든 대회가 없어요"><UiButton @click="edit(null)">대회 만들기</UiButton></UiEmptyState>
      </UiCard>
      <ul v-else class="space-y-2">
        <li v-for="c in cups" :key="c.id">
          <UiCard class="space-y-3">
            <div class="flex items-start gap-2">
              <div class="flex-1 min-w-0">
                <p class="t-heading truncate">{{ c.title }}</p>
                <p class="t-caption mt-0.5">목표 {{ rangeText(c.targetMinMs, c.targetMaxMs) }} · 하루 {{ c.dailyTries }}번 · 참가 {{ c.entrants }}명</p>
                <p class="t-caption mt-0.5">{{ whenText(c.startsAt) }} ~ {{ whenText(c.endsAt) }}</p>
                <p v-if="c.prize" class="t-caption mt-0.5 break-keep">{{ c.prize }}</p>
              </div>
              <UiBadge>{{ c.published ? STATE[c.state] : '숨김' }}</UiBadge>
            </div>
            <div class="flex gap-2">
              <UiButton variant="secondary" size="sm" @click="edit(c)">고치기</UiButton>
              <UiButton variant="secondary" size="sm" @click="openEntries(c)">참가자 · 기록</UiButton>
            </div>
          </UiCard>
        </li>
      </ul>
    </main>

    <!-- 만들기·고치기 -->
    <UiSheet v-model="editing" :title="form.id ? '대회 고치기' : '대회 만들기'">
      <div class="space-y-5">
        <UiInput v-model="form.title" label="이름" placeholder="예: 1월 기록 대회" :maxlength="60" />
        <!-- 목표는 도전마다 이 사이에서 서버가 고른다 (12/22) -->
        <div class="grid grid-cols-2 gap-3">
          <UiInput v-model="form.minSeconds" type="number" inputmode="decimal" label="가장 짧은 목표 (초)" />
          <UiInput v-model="form.maxSeconds" type="number" inputmode="decimal" label="가장 긴 목표 (초)" />
        </div>
        <p class="t-micro -mt-3 break-keep">'시작'을 누를 때마다 이 사이에서 0.01초 단위로 정해져요. 2~30초. 누가 한 번이라도 도전하면 바꿀 수 없어요</p>
        <UiInput v-model="form.prize" label="상금" optional placeholder="예: 1등 10만 원" :maxlength="200" hint="홈 카드와 대회 화면 맨 위에 그대로 나와요" />
        <UiInput v-model="form.startsAt" type="datetime-local" label="시작 (한국 시각)" />
        <UiInput v-model="form.endsAt" type="datetime-local" label="끝 (한국 시각)" />
        <UiInput v-model="form.dailyTries" type="number" inputmode="numeric" label="하루 도전 횟수" hint="1~20번" />
        <div class="flex items-center gap-3">
          <div class="flex-1"><p class="t-label">모두에게 보이기</p><p class="t-micro mt-0.5">켜면 시작 전이라도 홈과 대회 화면에 나오고 신청을 받아요</p></div>
          <UiSwitch v-model="form.published" label="모두에게 보이기" />
        </div>
        <p v-if="formError" class="text-sm text-danger-fg">{{ formError }}</p>
      </div>
      <template #footer><UiButton block size="lg" :loading="saving" @click="save">{{ form.id ? '저장' : '만들기' }}</UiButton></template>
    </UiSheet>

    <!-- 참가자: 상금을 주기 전에 도전 기록을 본다 -->
    <UiSheet v-model="entriesOpen" :title="picked ? `${picked.title} 참가자` : ''">
      <UiListSkeleton v-if="entriesLoading" :rows="4" />
      <p v-else-if="entriesFailed" class="t-caption">불러오지 못했어요 <button type="button" class="hit underline underline-offset-2" @click="openEntries(picked!)">다시 시도</button></p>
      <p v-else-if="!entries.length" class="t-caption">아직 신청한 사람이 없어요</p>
      <template v-else>
          <p class="t-micro mb-3 break-keep">'확인 필요'는 화면이 잰 시간과 서버가 받은 사이(카운트다운을 뺀 것)가 1초 넘게 다른 도전이 있다는 뜻이에요. 느린 인터넷에서도 생겨요. '끊김'은 다른 기기에서 새로 시작해 닫힌 도전이에요</p>
        <ul class="divide-y divide-line">
          <li v-for="en in entries" :key="en.entryId" class="py-3">
            <div class="flex items-center gap-3">
              <span class="w-8 t-label tabular-nums">{{ en.rank ?? '-' }}</span>
              <button type="button" class="flex-1 min-w-0 text-left" :aria-expanded="opened === en.entryId" @click="opened = opened === en.entryId ? null : en.entryId">
                <span class="block t-body text-fg truncate">{{ en.nickname }} <span class="t-caption">@{{ en.username }}</span></span>
                <span class="block t-micro">{{ en.errorMs == null ? '아직 기록 없음' : `${diffText(en.errorMs)} 차이${en.targetMs ? ` (목표 ${secText(en.targetMs)}초)` : ''}` }} · 도전 {{ en.tries.length }}번</span>
              </button>
              <UiBadge v-if="en.excluded" tone="danger">뺌</UiBadge>
              <UiBadge v-else-if="en.odd">확인 필요</UiBadge>
              <UiIcon :name="opened === en.entryId ? 'chevron-up' : 'chevron-down'" class="text-fg-subtle" aria-hidden="true" />
            </div>
            <div v-if="opened === en.entryId" class="pl-11 mt-3 space-y-3">
              <ul class="t-caption tabular-nums space-y-1">
                <li v-for="(t, i) in en.tries" :key="i">{{ whenText(t.at) }} · {{ t.targetMs ? `목표 ${secText(t.targetMs)} → ` : '' }}{{ t.closed ? '끊김' : t.measuredMs == null ? '멈추지 않음' : `${secText(t.measuredMs, 3)}초` }}<template v-if="t.measuredMs != null"> (서버 {{ t.serverMs == null ? '모름' : `${secText(t.serverMs, 1)}초` }})</template></li>
              </ul>
              <div class="flex gap-2">
                <UiButton variant="secondary" size="sm" :to="`/chat/${en.userId}`">메시지</UiButton>
                <UiButton variant="secondary" size="sm" @click="exclude(en)">{{ en.excluded ? '순위에 되돌리기' : '순위에서 빼기' }}</UiButton>
              </div>
            </div>
          </li>
        </ul>
      </template>
    </UiSheet>
  </div>
</template>

<script setup lang="ts">
// 기록 대회 관리 (12/21): 만들기·고치기, 참가자의 도전 기록을 보고 순위에서 빼기·당첨자에게 메시지. 규칙은 서버 CupService
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { GET, POST, PUT } from '@/api/client'
import type { components } from '@/api/schema'
import { UiBadge, UiButton, UiCard, UiEmptyState, UiIcon, UiIconButton, UiInput, UiListSkeleton, UiSheet, UiSwitch, UiTopBar } from '../../components/ui'
import { confirmDialog } from '../../composables/useConfirm'
import { useToast } from '../../composables/useToast'
import { diffText, rangeText, secText, whenText } from '@/utils/cup'

type Cup = components['schemas']['AdminEvent']
type Entry = components['schemas']['AdminEntry']
const STATE = { SOON: '시작 전', OPEN: '진행 중', ENDED: '끝남' }

const router = useRouter()
const { showToast } = useToast()
const cups = ref<Cup[]>([])
const loading = ref(true)
const loadFailed = ref(false)

const messageOf = (e: unknown, fallback: string) => (e as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

async function load() {
  loadFailed.value = false
  try {
    cups.value = (await GET('/api/admin/cups', { quiet: true })).data
  } catch (e) {
    if ((e as { response?: { status?: number } }).response?.status === 403) return void router.replace('/')
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

// ── 만들기·고치기 ──
const editing = ref(false)
const saving = ref(false)
const formError = ref('')
const form = reactive({ id: 0, title: '', minSeconds: 3 as number | '', maxSeconds: 9.99 as number | '', prize: '', startsAt: '', endsAt: '', dailyTries: 3 as number | '', published: false })

function edit(c: Cup | null) {
  formError.value = ''
  Object.assign(form, c
    ? { id: c.id, title: c.title, minSeconds: c.targetMinMs / 1000, maxSeconds: c.targetMaxMs / 1000, prize: c.prize ?? '', startsAt: c.startsAt.slice(0, 16), endsAt: c.endsAt.slice(0, 16), dailyTries: c.dailyTries, published: c.published }
    : { id: 0, title: '', minSeconds: 3, maxSeconds: 9.99, prize: '', startsAt: '', endsAt: '', dailyTries: 3, published: false })
  editing.value = true
}

async function save() {
  formError.value = ''
  if (!form.title.trim() || !form.minSeconds || !form.maxSeconds || !form.startsAt || !form.endsAt || !form.dailyTries) {
    formError.value = '이름, 목표 범위, 시작, 끝, 도전 횟수를 채워 주세요'
    return
  }
  if (Number(form.minSeconds) > Number(form.maxSeconds)) {
    formError.value = '가장 긴 목표가 가장 짧은 목표보다 짧아요'
    return
  }
  const body = {
    title: form.title.trim(), targetMinMs: Math.round(Number(form.minSeconds) * 100) * 10, targetMaxMs: Math.round(Number(form.maxSeconds) * 100) * 10, prize: form.prize.trim() || undefined,
    startsAt: `${form.startsAt}:00`, endsAt: `${form.endsAt}:00`, dailyTries: form.dailyTries, published: form.published,
  }
  saving.value = true
  try {
    if (form.id) await PUT('/api/admin/cups/{id}', { path: { id: form.id }, body, quiet: true })
    else await POST('/api/admin/cups', { body, quiet: true })
    editing.value = false
    showToast('저장했어요')
    await load()
  } catch (e) {
    formError.value = messageOf(e, '저장하지 못했어요. 다시 해 주세요')
  } finally {
    saving.value = false
  }
}

// ── 참가자 ──
const entriesOpen = ref(false)
const entriesLoading = ref(false)
const entriesFailed = ref(false)
const picked = ref<Cup | null>(null)
const entries = ref<Entry[]>([])
const opened = ref<number | null>(null)

async function openEntries(c: Cup) {
  picked.value = c
  entriesOpen.value = true
  entriesLoading.value = true
  entriesFailed.value = false
  opened.value = null
  await loadEntries()
  entriesLoading.value = false
}
async function loadEntries() {
  try {
    entries.value = (await GET('/api/admin/cups/{id}/entries', { path: { id: picked.value!.id }, quiet: true })).data
  } catch {
    entriesFailed.value = true
  }
}
async function exclude(en: Entry) {
  if (!en.excluded && !(await confirmDialog({ title: `${en.nickname}님을 순위에서 뺄까요?`, message: '순위표에서 바로 사라지고, 본인 화면에 이유를 물을 곳이 나와요. 되돌릴 수 있어요', confirmText: '빼기', danger: true }))) return
  try {
    await POST('/api/admin/cups/entries/{entryId}/exclude', { path: { entryId: en.entryId }, query: { excluded: !en.excluded }, quiet: true })
    await loadEntries()
  } catch (e) {
    showToast(messageOf(e, '바꾸지 못했어요. 다시 해 주세요'))
  }
}

onMounted(load)
</script>
