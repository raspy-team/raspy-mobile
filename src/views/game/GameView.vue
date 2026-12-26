<template>
  <UiTopBar title="내 경기">
    <template #right><InboxButtons /></template>
  </UiTopBar>

  <main class="px-4 pt-4 pb-32 max-w-xl mx-auto space-y-8">
    <UiPullIndicator :pull="pull" :refreshing="refreshing" />
    <OneGameRequests @count="(n) => (requestCount = n)" @changed="fetchGames" />

    <div v-if="loading" class="space-y-3">
      <UiCard v-for="n in 2" :key="n">
        <div class="flex gap-3">
          <UiSkeleton class="w-10 h-10" />
          <div class="flex-1 space-y-2">
            <UiSkeleton class="h-4 w-2/3" />
            <UiSkeleton class="h-3 w-1/2" />
          </div>
        </div>
        <UiSkeleton class="h-11 w-full mt-4" />
      </UiCard>
    </div>

    <!-- 못 불러온 것을 '첫 경기를 잡아 볼까요'로 보였다: 경기가 있는 사람이 '없다'고 봤다 (목적 판정 11/11 4번) -->
    <UiCard v-else-if="loadFailed && !allGames.length && !appDuels.length">
      <UiEmptyState icon="fas fa-rotate-right" title="내 경기를 불러오지 못했어요" description="연결이 돌아오면 다시 해 주세요">
        <UiButton variant="secondary" @click="retry">다시 시도</UiButton>
      </UiEmptyState>
    </UiCard>

    <!-- 아직 경기가 없을 때: 버튼 둘만 (할 일 3단계 설명은 길었다) -->
    <!-- 가운데 덩어리로 모은다 (quality-rules W-1: 위에 글 두 줄 + 버튼, 아래 2/3이 텅 비어 있었다) -->
    <section v-else-if="!allGames.length && !appDuels.length && !pendingReviews.length && !requestCount" class="min-h-[60dvh] flex flex-col justify-center">
      <UiEmptyState mascot="match" mood="smile" title="첫 경기를 잡아 볼까요" description="확정된 경기는 여기에 모여요. 할 일이 생기면 맨 위에 보여요">
        <div class="flex gap-2">
          <UiButton to="/">경기 찾기</UiButton>
          <UiButton variant="secondary" to="/create-game">경기 만들기</UiButton>
        </div>
      </UiEmptyState>
    </section>

    <template v-else>
      <UiSection v-if="pendingReviews.length" :title="`평가 남기기 ${pendingReviews.length}`">
        <UiList>
          <UiListItem
            v-for="r in pendingReviews"
            :key="r.gameId"
            icon="star"
            :title="r.ruleTitle"
            :subtitle="r.opponentNickname ? `${r.opponentNickname}님과 규칙을 평가해 주세요` : '상대와 규칙을 평가해 주세요'"
            chevron
            @click="router.push(`/games/${r.gameId}/result`)"
          />
        </UiList>
      </UiSection>
      <UiSection v-for="(g, gi) in groups" :key="g.key" :title="`${g.title} ${g.items.length + g.duels.length}`">
        <div class="space-y-3">
          <div
            v-for="(game, i) in g.items"
            :key="game.type + game.id"
            class="space-y-2 rounded-xl transition-shadow duration-700"
            :class="{ 'ring-2 ring-signal': focusId === game.id && game.type !== 'app-duel' }"
            :data-game="game.type === 'app-duel' ? undefined : game.id"
          >
            <!-- 볼트 버튼은 한 화면에 하나: 맨 위(가장 급한) 카드만 (11/5 밤샘 C) -->
            <MyGameCard
              :game="game"
              :quiet="gi > 0 || i > 0"
              :me="me"
              @profile="(id) => id && router.push('/profile/' + id)"
              @play="router.push(`/games/${game.id}/play`)"
              @result="router.push(`/games/${game.id}/result`)"
              @start="openStart(game)"
              @applicants="applicantsGame = game"
              @share="share(game)"
              @cancel-request="cancelRequest(game)"
              @more="menuGame = game"
              @schedule="openSchedule(game)"
              @chat="router.push(`/games/${game.id}/chat`)"
              @message="dmTarget(game) && router.push('/chat/' + dmTarget(game).id)"
              @answer-time="(ok) => answerTime(game, ok)"
            />
            <!-- 만나서 하는 경기: 도착·끝 확인, 노쇼, 위치 공유 (안전·신뢰 C) -->
            <MeetSafetyCard v-if="needsMeetCard(game)" :game-id="game.id" :live="game.status === 'IN_PROGRESS' || game.gameStatus === 'IN_PROGRESS'" />
          </div>
        </div>
        <!-- 앱 대결도 할 일·기다리는 중에 섞는다: 결과·내 차례·이어서 하기가 맨 아래 따로 있어 할 일인 줄 몰랐다 (목적 판정 11/11 4번) -->
        <AppDuelList v-if="g.duels.length" :duels="g.duels" :class="g.items.length ? 'mt-3' : ''" />
      </UiSection>
    </template>
  </main>

  <ApplicantsSheet :game="applicantsGame" :busy="busy" @close="applicantsGame = null" @approve="(a) => approve(applicantsGame, a)" @cancel="(a) => cancelApproval(applicantsGame, a)" />

  <!-- 더보기 -->
  <UiSheet :model-value="!!menuGame" @update:model-value="menuGame = null">
    <UiList v-if="menuGame">
      <UiListItem icon="fas fa-book-open" title="규칙 보기" @click="openRule(menuGame)" />
      <UiListItem v-if="needsSafety(menuGame)" icon="shield-halved" title="만나기 전 안전 수칙" @click="openSafety(menuGame)" />
      <UiListItem v-if="canReschedule(menuGame)" icon="pen" title="시간·장소 바꾸기" @click="openScheduleFromMenu(menuGame)" />
      <UiListItem v-if="dmTarget(menuGame)" icon="far fa-paper-plane" :title="`${dmTarget(menuGame).name}에게 메시지`" @click="router.push('/chat/' + dmTarget(menuGame).id)" />
      <UiListItem v-if="menuGame.type === 'my-game' && menuGame.status === 'MATCHING'" icon="fas fa-share" title="링크 공유하기" @click="share(menuGame)" />
      <UiListItem v-if="canTellFriend(menuGame)" icon="shield-halved" title="친구에게 일정 알리기" subtitle="누구와 언제 어디서 만나는지 보내 둬요" @click="tellFriend(menuGame)" />
      <UiListItem v-if="menuGame.type === 'sent' && menuGame.status === 'REQUESTED'" icon="fas fa-xmark" title="신청 취소" danger @click="cancelRequest(menuGame); menuGame = null" />
      <!-- 1:1은 승인하는 순간 확정돼 잘못 승인하면 되돌릴 길이 없었다. 시작 전이면 승인을 거두고 다시 신청을 받는다 (경로 전부 훑기 4) -->
      <UiListItem v-if="canUnapprove(menuGame)" icon="rotate-left" :title="`${menuGame.opponentNickname}님 승인 취소`" subtitle="다시 신청을 받아요" danger @click="unapproveFromMenu(menuGame)" />
      <UiListItem v-if="canDelete(menuGame)" icon="fas fa-trash" title="경기 삭제" danger @click="removeGame(menuGame)" />
      <UiListItem v-if="canLeave(menuGame)" icon="fas fa-right-from-bracket" title="이 경기에서 빠지기" subtitle="주최자와 남은 사람에게 알려요" danger @click="leaveGame(menuGame)" />
    </UiList>
  </UiSheet>

  <LateLeaveSheet :game="lateLeave" @close="lateLeave = null" @leave="confirmLateLeave" />

  <SafetyTipsSheet
    :model-value="!!safetyGame"
    :opponent="safetyGame ? dmTarget(safetyGame)?.name || '' : ''"
    :can-tell-friend="!!safetyGame && canTellFriend(safetyGame)"
    @update:model-value="(v) => !v && closeSafety()"
    @tell-friend="tellFriend(safetyGame)"
  />

  <ScheduleSheet ref="scheduleSheet" v-model:busy="busy" :refresh="fetchGames" />

  <StartPlaceSheet ref="startPlaceSheet" v-model:busy="busy" :game="startGame" @placed="goCamera" />

  <!-- 경기 시작 인증샷 (선택). 사진을 고르거나 '사진 없이 시작'을 누르면 바로 시작한다 (한 번 더 묻지 않는다) -->
  <CameraCapture
    :is-visible="showCameraModal"
    title="경기 시작 사진"
    :subtitle="startSubtitle"
    allow-skip
    @capture="onPhotoCapture"
    @skip="onPhotoCapture(null)"
    @cancel="showCameraModal = false"
  />

  <MatchRuleModal v-if="ruleGame" :rule="ruleGame.rule" @close="ruleGame = null" />
</template>

<script setup>
// 내 경기: 할 일(시작·승인·참여) / 기다리는 중 / 끝난 경기로 나눠 보여준다
// 목록은 useMyGames, 경기 한 장의 판단은 utils/myGame, 시작은 useGameStart, 시트(신청자·시간·장소·빠지기 이유·시작 장소)는 components/game (12/26 나눔)
import { local, LS } from '@/utils/storage'
import { ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../../api/api'
import InboxButtons from '../../components/inbox/InboxButtons.vue'
import MatchRuleModal from '../../components/MatchModal.vue'
import CameraCapture from '../../components/CameraCapture.vue'
import MyGameCard from '../../components/game/MyGameCard.vue'
import AppDuelList from '../../components/appgame/AppDuelList.vue'
import SafetyTipsSheet from '../../components/game/SafetyTipsSheet.vue'
import MeetSafetyCard from '../../components/safety/MeetSafetyCard.vue'
import ApplicantsSheet from '../../components/game/ApplicantsSheet.vue'
import ScheduleSheet from '../../components/game/ScheduleSheet.vue'
import StartPlaceSheet from '../../components/game/StartPlaceSheet.vue'
import LateLeaveSheet from '../../components/game/LateLeaveSheet.vue'
import {
  UiButton, UiCard, UiEmptyState, UiList, UiListItem,
  UiPullIndicator, UiSection, UiSheet, UiSkeleton, UiTopBar
} from '../../components/ui'
import { useToast } from '../../composables/useToast'
import { usePullToRefresh } from '../../composables/usePullToRefresh'
import { confirmDialog } from '../../composables/useConfirm'
import { refreshOnChange } from '../../websocket/userChannel'
import OneGameRequests from '../../components/game/OneGameRequests.vue'
import { feel } from '../../utils/feel'
import { useActiveGamePolling } from '../../composables/useActiveGamePolling'
import { useMyGames } from '../../composables/useMyGames'
import { useGameStart } from '../../composables/useGameStart'
import { shareLink, shareGameInvite } from '../../utils/share'
import { matchTime, place } from '../../utils/format'
import { venuePlace } from '../../utils/gameFormat'
import {
  isMulti, dmTarget, canReschedule, needsMeetCard, needsSafety, canDelete, canUnapprove, canTellFriend, canLeave, isLate,
} from '../../utils/myGame'


const router = useRouter()
const route = useRoute()
const { showToast } = useToast()

const requestCount = ref(0) // 주고받은 한 판 붙자 (있으면 "첫 경기를 잡아 볼까요"를 보이지 않는다)
const busy = ref(false)
const applicantsGame = ref(null)
const menuGame = ref(null)
const ruleGame = ref(null)

// ---------- 목록 ----------

// 평가를 아직 안 남긴 끝난 경기 (앱 전체가 변경 신호마다 받아 두는 값). 창으로 묻지 않고 여기 할 일로 둔다
const { pendingReviews } = useActiveGamePolling()
const { loading, loadFailed, sentGames, myGames, appDuels, me, allGames, groups, fetchGames, retry } = useMyGames(busy, applicantsGame)
const { pull, refreshing } = usePullToRefresh(fetchGames)

// ---------- 신청·승인 ----------

async function approve(game, a) {
  busy.value = true
  try {
    await api.post('/api/games/approve', { gameId: game.id, userId: a.userId })
    const full = !isMulti(game) || (game.players || []).length + 1 >= game.maxPlayers
    feel('success')
    showToast(full ? `${a.applicantNickname}님과 경기가 확정됐어요` : `${a.applicantNickname}님을 승인했어요`)
    applicantsGame.value = null
    await fetchGames()
  } catch (e) {
    showToast(e.response?.data?.message || '승인하지 못했어요')
  } finally {
    busy.value = false
  }
}

async function cancelApproval(game, a) {
  busy.value = true
  try {
    await api.post('/api/games/cancel-approve', { gameId: game.id, userId: a.userId })
    showToast('승인을 취소했어요. 다시 신청을 받아요')
    await fetchGames()
  } catch (e) {
    // 실패하면 말이 없어 취소된 줄 알았다 (경로 전부 훑기 4)
    showToast(e.response?.data?.message || '승인을 취소하지 못했어요. 잠시 뒤 다시 해 주세요')
  } finally {
    busy.value = false
  }
}

async function cancelRequest(game) {
  // 확인창은 뺐다: 다시 신청할 수 있고, 홈 카드는 묻지 않았다 (11/11 쌓이는 피로 전수표)
  try {
    await api.post('/api/games/cancel-request', { gameId: game.id })
    sentGames.value = sentGames.value.filter((g) => g.id !== game.id)
    showToast('신청을 취소했어요. 다시 신청할 수 있어요')
  } catch (e) {
    showToast(e.response?.data?.message || '신청을 취소하지 못했어요. 잠시 뒤 다시 해 주세요')
  }
}

// 만나기 전 안전 수칙: 만나서 하는 경기에 상대가 정해지면 한 번 저절로 (경기마다), 그 뒤엔 더보기에서
const safetyGame = ref(null)
const safetySeen = (() => {
  try { return local.getJSON(LS.SAFETY_TIPS_SEEN, []) } catch { return [] }
})()
function openSafety(g) {
  menuGame.value = null
  safetyGame.value = g
}
function closeSafety() {
  const g = safetyGame.value
  if (g && !safetySeen.includes(g.id)) {
    safetySeen.push(g.id)
    try { local.set(LS.SAFETY_TIPS_SEEN, JSON.stringify(safetySeen.slice(-100))) } catch { /* 이번만 닫힌다 */ }
  }
  safetyGame.value = null
}
watch(allGames, (list) => {
  // 시간·장소를 정하러 왔으면(채팅 위 경기 칸) 그 시트가 먼저. 수칙은 다음에 볼 때
  if (safetyGame.value || scheduleSheet.value?.isOpen() || Number(route.query.schedule)) return
  const g = list.find((x) => needsSafety(x) && x.firstMeeting && !safetySeen.includes(x.id))
  if (g) safetyGame.value = g
})

// 시간·장소 정하기 시트 (시작 전이면 두 선수 모두)
const scheduleSheet = ref(null)
const openSchedule = (g) => scheduleSheet.value?.open(g)
function openScheduleFromMenu(g) {
  menuGame.value = null
  openSchedule(g)
}
async function unapproveFromMenu(g) {
  menuGame.value = null
  if (!(await confirmDialog({ title: `${g.opponentNickname}님 승인을 취소할까요?`, message: '상대에게 알리고, 경기는 다시 모집 중이 돼요', confirmText: '승인 취소', danger: true }))) return
  await cancelApproval(g, { userId: g.opponentId })
}

function openRule(g) {
  menuGame.value = null
  ruleGame.value = g
}

async function share(g) {
  menuGame.value = null
  const msg = await shareGameInvite(g.id, `'${g.rule?.ruleTitle ?? '경기'}' 같이 한 판 해요`, { copied: '링크를 복사했어요. 같이 할 사람에게 보내 보세요' })
  if (msg) showToast(msg)
}

// 친구에게 일정 알리기 (기능 검토 #1, 처음 보는 사람을 만날 때): 누구와·언제·어디서를 한 문장으로 카톡 등에 보낸다
async function tellFriend(g) {
  menuGame.value = null
  const who = dmTarget(g)
  const where = venuePlace(g, place)
  const text = `나 ${matchTime(g.matchDate)}에 ${where ? where + '에서 ' : ''}${who.name}님이랑 '${g.rule?.ruleTitle ?? '경기'}' 하기로 했어. 혹시 연락 안 되면 확인해 줘 (매치)`
  const msg = await shareLink('', text, { copied: '일정을 복사했어요. 친구에게 붙여 넣어 보내세요' })
  if (msg) showToast(msg)
}

async function removeGame(g) {
  menuGame.value = null
  const ok = await confirmDialog({
    title: '경기를 삭제할까요?',
    message: '함께하기로 한 사람과 신청한 사람에게 취소됐다고 알려요.',
    confirmText: '삭제',
    danger: true,
  })
  if (!ok) return
  try {
    await api.delete(`/api/games/${g.id}/delete`)
    myGames.value = myGames.value.filter((x) => x.id !== g.id)
    showToast('경기를 삭제했어요')
  } catch (e) {
    showToast(e.response?.data?.message || '삭제하지 못했어요')
  }
}

// 만나서 하는 경기 3시간 안이면 이유를 묻는다 (LateLeaveSheet)
const lateLeave = ref(null)

async function leaveGame(g) {
  menuGame.value = null
  if (isLate(g)) {
    lateLeave.value = g
    return
  }
  const ok = await confirmDialog({ title: '이 경기에서 빠질까요?', message: '주최자와 남은 사람에게 빠졌다고 알려요. 경기는 다시 모집 중이 돼요.', confirmText: '빠지기', danger: true })
  if (!ok) return
  await doLeave(g, '')
}
async function confirmLateLeave(reason) {
  const g = lateLeave.value
  lateLeave.value = null
  if (g) await doLeave(g, reason)
}
async function doLeave(g, reason) {
  try {
    await api.delete(`/api/games/${g.id}/leave`, { params: reason ? { reason } : {} })
    sentGames.value = sentGames.value.filter((x) => x.id !== g.id)
    myGames.value = myGames.value.filter((x) => x.id !== g.id)
    showToast('경기에서 빠졌어요')
  } catch (e) {
    showToast(e.response?.data?.message || '빠지지 못했어요')
  }
}

// 상대가 바꾸자고 한 시간에 답하기
async function answerTime(g, ok) {
  try {
    await api.post(`/api/games/${g.id}/schedule/answer`, null, { params: { accept: ok } })
    feel('success')
    showToast(ok ? '시간을 바꿨어요' : g.proposedById === me.value?.id ? '제안을 거뒀어요' : '원래 시간으로 둘게요')
    await fetchGames()
  } catch (e) {
    showToast(e.response?.data?.message || '답하지 못했어요')
  }
}

// ---------- 경기 시작: 장소 → 바로 시작 (인증샷은 결과 화면으로, 11/13) ----------

const startPlaceSheet = ref(null)
const { startGame, showCameraModal, startSubtitle, openStart, goCamera, onPhotoCapture } = useGameStart(busy, () => startPlaceSheet.value?.open())

// ---------- 시작·정리 ----------

let stopWatching = null
const focusId = ref(null) // 알림으로 온 경기 (잠깐 테두리)
onMounted(async () => {
  api.get('/api/user-profile/0').then(({ data }) => (me.value = { id: data.id, name: data.nickname, avatar: data.avatar })).catch(() => {})
  await fetchGames()
  // 채팅 위 경기 칸에서 '시간·장소 정하기'로 왔으면 그 경기의 시트를 바로 연다
  const want = Number(route.query.schedule)
  if (want) {
    const g = allGames.value.find((x) => x.id === want && x.type !== 'app-duel')
    // 주소에서 ?schedule만 조용히 뺀다. router.replace를 쓰면 화면이 주소 전체를 열쇠로 다시 만들어져 시트가 사라진다
    history.replaceState(history.state, '', route.path)
    if (g) openSchedule(g)
  }
  // 알림(승인·확정·1시간 전·'잘 끝났나요?')은 /game?id=경기로 온다: 그 카드로 내려 잠깐 표시한다 (예전엔 id를 읽지 않아 목록 맨 위에 머물렀다)
  const focus = Number(route.query.id)
  if (focus) {
    history.replaceState(history.state, '', route.path)
    focusId.value = focus
    await nextTick()
    const card = document.querySelector(`[data-game="${focus}"]`)
    // 취소됐거나 끝난 경기는 목록에 없다: 말없이 목록 맨 위에 두지 않는다 (11/14)
    if (card) card.scrollIntoView({ block: 'center', behavior: 'smooth' })
    else showToast('그 경기는 취소됐거나 이미 끝났어요')
    setTimeout(() => (focusId.value = null), 2500)
  }
  // 신청·승인·시작·종료 신호가 오거나 앱으로 돌아왔을 때 다시 불러온다
  stopWatching = refreshOnChange(fetchGames)
})
onBeforeUnmount(() => {
  stopWatching?.()
})
</script>
