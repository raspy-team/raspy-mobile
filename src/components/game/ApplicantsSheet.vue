<template>
  <!-- 신청자: 한 명을 승인하면 경기가 확정된다 -->
  <UiSheet :model-value="!!game" :title="`신청자 ${game?.applicants?.length || 0}명`" @update:model-value="emit('close')">
    <p class="t-caption mb-4">{{ applicantsHint(game) }}</p>
    <UiList v-if="game?.applicants?.length">
      <UiListItem
        v-for="a in game.applicants"
        :key="a.userId"
        :title="a.applicantNickname"
        :subtitle="(a.team != null ? TEAM_NAMES[a.team] + ' · ' : '') + (a.temperature != null ? `${a.temperature.toFixed(1)}° ${a.trustLabel} · ` : '') + (ratingLine(a.applicantGameStatisticsDTO) || '첫 경기를 앞두고 있어요')"
        plain
      >
        <template #leading>
          <button type="button" :aria-label="`${a.applicantNickname} 프로필`" @click="router.push('/profile/' + a.userId)"><UiAvatar :src="a.applicantProfileUrl" :name="a.applicantNickname" size="sm" /></button>
        </template>
        <template #trailing>
          <UiButton v-if="a.approved" size="sm" variant="secondary" :loading="busy" @click.stop="emit('cancel', a)">승인 취소</UiButton>
          <!-- 처음 보는 사람이면 '먼저 한 판'은 권장만: 승인은 바로 된다 (11/13 앱 기능 좁히기: 강제는 본업으로 가는 길을 며칠씩 멈췄다).
               불안한 사람은 신뢰 온도를 보고, 원하면 먼저 앱 게임 한 판을 보낸다 -->
          <span v-else class="flex items-center gap-1">
            <UiButton v-if="a.needsAppGameFirst" size="sm" variant="ghost" icon="paper-plane" :aria-label="`${a.applicantNickname}님과 먼저 앱 게임 한 판`" @click.stop="ladderFor = a">먼저 한 판</UiButton>
            <UiButton size="sm" variant="tonal" :disabled="!canApprove(game, a)" :loading="busy" @click.stop="emit('approve', a)">승인</UiButton>
          </span>
        </template>
      </UiListItem>
    </UiList>
    <UiEmptyState v-else mascot="match" title="아직 신청한 사람이 없어요" description="링크를 공유하면 더 빨리 모여요" />
  </UiSheet>

  <!-- 신뢰 사다리: 처음 보는 사람과 1:1로 만나기 전에 앱 게임 한 판 (안전·신뢰 D) -->
  <UiSheet :model-value="!!ladderFor" title="먼저 앱 게임 한 판" @update:model-value="ladderFor = null">
    <p class="t-caption mb-4">{{ LADDER_GAMES.length > 1 ? '게임을 고르면' : '누르면' }} {{ ladderFor?.applicantNickname }}님께 한 판 붙자고 해요. 둘이 먼저 한 판 해 볼 수 있어요</p>
    <UiList>
      <UiListItem v-for="g in LADDER_GAMES" :key="g.key" :icon="g.icon" :title="g.title" :subtitle="g.sub" chevron @click="startLadder(g.key)" />
    </UiList>
  </UiSheet>
</template>

<script setup lang="ts">
// 내 경기의 신청자 시트와 신뢰 사다리 시트 (GameView에서 옮김). 승인·승인 취소는 화면이 한다
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { UiAvatar, UiButton, UiEmptyState, UiList, UiListItem, UiSheet } from '../ui'
import { TEAM_NAMES } from '../../utils/gameFormat'
import { ratingLine } from '../../utils/format'
import { type MyGame, isMulti } from '../../utils/myGame'

defineProps<{ game: MyGame | null; busy: boolean }>()
const emit = defineEmits<{ close: []; approve: [a: MyGame]; cancel: [a: MyGame] }>()
const router = useRouter()

// 승인할 자리가 남았나. 1:1은 한 명, 여럿은 다 찰 때까지 (팀 경기는 그 팀 자리)
function canApprove(game: MyGame, a: MyGame) {
  const players = game.players || []
  if (!isMulti(game)) return !(game.applicants || []).some((x: MyGame) => x.approved)
  if (players.length >= game.maxPlayers) return false
  if (game.format === 'TEAMS') return players.filter((p: MyGame) => p.team === a.team).length < game.maxPlayers / 2
  return true
}
function applicantsHint(game: MyGame) {
  // 처음 만나는 사람이 있으면 '먼저 한 판'은 고를 수 있다는 것만 (11/13: 강제 → 권장)
  const ladder = (game?.applicants || []).some((a: MyGame) => a.needsAppGameFirst && !a.approved)
    ? ' 처음 만나는 사람이 걱정되면 먼저 앱 게임 한 판을 해 볼 수 있어요.'
    : ''
  if (!isMulti(game)) return '한 명을 승인하면 확정돼요.' + ladder
  const n = (game.players || []).length
  return `${game.maxPlayers}명이 모이면 경기가 확정돼요. 지금 ${n}명이에요.` + ladder
}

// 신뢰 사다리 (안전·신뢰 D): 신청자에게 보낼 앱 게임. 도전장은 메시지로 가니 각자 편할 때 하는 게임만 된다.
// 실시간 게임(암산·퀴즈·숫자 야구)은 대기실에서 아무나·봇과 붙어 도전장이 안 나가 무한 반복이었다 (11/4, 서버 TrustLadderTest)
const LADDER_GAMES = [
  { key: 'typing', title: '타자 대결', sub: '2분 · 같은 글을 빨리 정확하게', icon: 'keyboard' },
]
const ladderFor = ref<MyGame | null>(null)
function startLadder(key: string) {
  const a = ladderFor.value
  ladderFor.value = null
  emit('close')
  router.push({ path: `/play/${key}`, query: { to: a.userId, toName: a.applicantNickname } })
}
</script>
