// 점수판의 관중 (docs/live-spectator-review.md A·B): 중계 채널을 함께 듣는다. 응원은 박수 소리, 세트가 끝나면 한 장 (12/26 GamePlayView에서 옮김)
import { ref, onUnmounted } from 'vue'
import { GET, POST } from '@/api/client'
import { subscribeTopic } from '../websocket/userChannel'
import { clap, crowdSoundOn, setCrowdSound } from '../utils/crowdSound'
import { shareLink } from '../utils/share'
import { useToast } from './useToast'

export function useLiveCrowd(gameId: string, ruleTitle: () => string | undefined) {
  const { showToast } = useToast()
  const viewers = ref(0)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lastBreak = ref<any>(null)
  const soundOn = ref(crowdSoundOn())
  let offLive: (() => void) | undefined
  const watchOff = ref(false)
  async function loadViewers() {
    const live = (await GET('/api/games/{gameId}/live', { path: { gameId: Number(gameId) } }).catch(() => ({ data: null }))).data
    viewers.value = live?.viewers ?? 0
    watchOff.value = !!live?.watchOff
  }
  async function toggleWatchOff() {
    try {
      const live = (await POST('/api/games/{gameId}/live/watch-off', { path: { gameId: Number(gameId) }, body: { off: !watchOff.value } })).data
      watchOff.value = !!live?.watchOff
      viewers.value = live?.viewers ?? viewers.value
      showToast(watchOff.value ? '중계를 껐어요' : '중계를 다시 켰어요')
    } catch {
      showToast('바꾸지 못했어요. 다시 해 주세요')
    }
  }
  function toggleSound() {
    soundOn.value = !soundOn.value
    setCrowdSound(soundOn.value)
    if (soundOn.value) clap(2)
  }
  function listenCrowd() {
    offLive = subscribeTopic(`/topic/game-live/${gameId}`, (e: { type: string }) => {
      if (e.type === 'REACT') clap(1)
      else if (e.type === 'SHOUT') clap(3)
      else if (e.type === 'BREAK') lastBreak.value = e
      else if (e.type === 'VIEWERS') loadViewers()
    })
    loadViewers()
  }
  async function shareLive() {
    const msg = await shareLink(`${window.location.origin}/live/${gameId}`, `${ruleTitle() || '경기'} 지금 하는 중이에요. 같이 봐요`)
    if (msg) showToast(msg)
  }
  onUnmounted(() => offLive?.())

  return { viewers, lastBreak, soundOn, watchOff, toggleWatchOff, toggleSound, listenCrowd, shareLive }
}
