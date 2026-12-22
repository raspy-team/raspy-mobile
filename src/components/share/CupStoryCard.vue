<template>
  <!-- 기록 대회 결과 한 장 (인스타 스토리 1080×1920, utils/storyShare.ts componentFile이 찍는다. 12/22).
       위 70px·아래 120px은 인스타가 덮으니 비운다. 주인공은 '몇 초 차이', 그 밑에 목표와 멈춘 시간, 맨 아래는 받은 사람이 해 볼 곳 -->
  <div class="theme-dark font-sans flex flex-col bg-canvas text-fg" :style="{ width: '360px', height: '640px', padding: '76px 24px 128px' }">
    <div class="flex items-center gap-2">
      <span class="block w-[26px] h-[26px] rounded-[7px] overflow-hidden" aria-hidden="true" v-html="logo(26)"></span>
      <span class="text-[15px] font-semibold tracking-[-0.02em] truncate">매치 · {{ title || '몇 초에 멈추기' }}</span>
    </div>

    <p class="mt-8 text-[26px] leading-[1.2] font-semibold tracking-[-0.04em] break-keep">{{ line }}</p>

    <div class="mt-5">
      <p class="text-[64px] leading-none font-semibold tracking-[-0.05em] text-signal-fg tabular-nums">{{ secText(errorMs, 3) }}<span class="text-[26px] ml-1.5 tracking-normal text-fg">초 차이</span></p>
      <p v-if="rankLine" class="mt-3 text-[15px] text-fg-muted">{{ rankLine }}</p>
    </div>

    <div class="mt-6 rounded-2xl bg-surface px-4 py-4 grid grid-cols-2 gap-3">
      <div>
        <p class="text-[12px] text-fg-muted">목표</p>
        <p class="mt-1 text-[28px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{{ secText(targetMs) }}<span class="text-[15px] ml-0.5">초</span></p>
      </div>
      <div>
        <p class="text-[12px] text-fg-muted">내가 멈춘 때</p>
        <p class="mt-1 text-[28px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{{ secText(measuredMs, 3) }}<span class="text-[15px] ml-0.5">초</span></p>
      </div>
      <p class="col-span-2 text-[12px] text-fg-muted break-keep">숨은 초시계를 보지 않고 속으로 세어 멈췄어요</p>
    </div>

    <div class="mt-auto pt-6">
      <p class="text-[17px] font-semibold break-keep">너는 몇 초 차이?</p>
      <p class="mt-2 inline-flex items-center rounded-full px-4 h-10 text-[17px] font-semibold tracking-[-0.01em] bg-signal text-signal-on">matchapp.me/cup</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import logoSvg from '../../../public/favicon.svg?raw'
import { secText } from '../../utils/cup'

const props = defineProps<{
  /** 대회 이름. 연습이면 비운다 */
  title?: string | null
  targetMs: number
  measuredMs: number
  errorMs: number
  /** 대회 순위. official이 아니면 '대회 기록이었다면' */
  rank?: number | null
  official: boolean
}>()
const logo = (px: number) => logoSvg.replace('<svg ', `<svg width="${px}" height="${px}" `)
// 보내는 사람의 한 줄: 잘했을 때는 자랑, 빗나갔을 때는 웃음으로 (진 사람도 올리게)
const line = computed(() => {
  const e = props.errorMs
  if (e <= 10) return '0.01초도 안 틀렸다'
  if (e <= 50) return '이 정도면 사람 초시계'
  if (e <= 200) return '아깝다, 거의 맞았는데'
  if (e <= 1000) return '속으로 세는 거 생각보다 어렵다'
  return '내 몸의 시계는 고장 났다'
})
const rankLine = computed(() => {
  if (!props.rank) return props.official ? '' : '연습 기록'
  return props.official ? `지금 대회 ${props.rank}위` : `대회 기록이었다면 ${props.rank}위`
})
</script>
