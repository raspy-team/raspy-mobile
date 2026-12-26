// '내 경기'(GameView)의 목록: 내가 연 경기·신청한 경기·앱 대결을 불러와 할 일 / 기다리는 중으로 나눈다 (12/26 GameView에서 옮김)
import { ref, computed, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api/api'
import { GET } from '@/api/client'
import { canResumeDuel, collapseWaitingDuels } from '@/utils/appGame'
import { type MyGame, bucket } from '@/utils/myGame'
import { useToast } from './useToast'

export function useMyGames(busy: Ref<boolean>, applicantsGame: Ref<MyGame | null>) {
  const router = useRouter()
  const { showToast } = useToast()
  const loading = ref(true)
  const loadFailed = ref(false)
  const sentGames = ref<MyGame[]>([])
  const myGames = ref<MyGame[]>([])
  const applicantsMap = ref<Record<number, MyGame[]>>({})
  const appDuels = ref<MyGame[]>([])
  const me = ref<MyGame>({ name: '나' })

  const allGames = computed<MyGame[]>(() => [
    ...myGames.value.map((g) => ({ ...g, type: 'my-game', applicants: applicantsMap.value[g.id] || []})),
    ...sentGames.value.map((g) => ({ ...g, type: 'sent' })),
  ])

  const byTime = (a: MyGame, b: MyGame) => (new Date(a.matchDate || a.startedAt || 0) as MyGame) - (new Date(b.matchDate || b.startedAt || 0) as MyGame)
  // 앱 대결: 내가 할 일이 남았으면(하는 중·이어서 하기) 할 일, 아니면 기다리는 중 (AppDuelList의 칠한 배지와 같은 기준)
  const duelBucket = (d: MyGame) => ((d.playMode === 'REALTIME' && d.opponent) || canResumeDuel(d) ? 'todo' : 'waiting')
  // '끝난 경기' 무리는 뺐다: 서버가 끝난 경기를 보내지 않아 한 번도 나온 적이 없다 (목적 판정 11/11 4번)
  const groups = computed(() =>
    [
      { key: 'todo', title: '할 일' },
      { key: 'waiting', title: '기다리는 중' },
    ]
      .map((g) => ({ ...g, items: allGames.value.filter((x) => bucket(x, me.value.id) === g.key).sort(byTime), duels: appDuels.value.filter((d) => duelBucket(d) === g.key) }))
      .filter((g) => g.items.length || g.duels.length),
  )

  const isLive = (g: MyGame) => g.type !== 'app-duel' && (g.status === 'IN_PROGRESS' || g.gameStatus === 'IN_PROGRESS')
  async function fetchGames() {
    try {
      const [applicantsRes, sentRes, myRes, duels] = await Promise.all([
        api.get('/api/games/my-games/applicants'),
        api.get('/api/games/my-requests'),
        api.get('/api/games/my-games'),
        // 앱 대결은 못 불러와도 오프라인 경기 목록은 보여 준다
        GET('/api/app-games/duels/active').then(({ data }) => data).catch(() => null),
      ])
      if (duels) appDuels.value = collapseWaitingDuels(duels)
      applicantsMap.value = Object.fromEntries(applicantsRes.data.map((g: MyGame) => [g.gameId, g.applicants || []]))
      const wasLive = new Set(allGames.value.filter(isLive).map((g) => g.id))
      const hadList = !loading.value
      sentGames.value = sentRes.data
      myGames.value = myRes.data
      // 이 화면을 보는 중에 상대가 경기를 시작하면 나도 점수판으로 (11/13 실제 기기 한 바퀴: 주최자는 점수를 올리는데 상대 폰은 '내 경기'에 그대로였다)
      const started = hadList && allGames.value.find((g) => isLive(g) && !wasLive.has(g.id))
      if (started && !busy.value) {
        showToast('경기가 시작됐어요. 점수판으로 갈게요')
        router.push(`/games/${started.id}/play`)
        return
      }
      // 열려 있는 신청자 시트도 새 값으로
      if (applicantsGame.value) applicantsGame.value = allGames.value.find((g) => g.type === 'my-game' && g.id === applicantsGame.value.id) || null
      loadFailed.value = false
    } catch {
      loadFailed.value = true
    } finally {
      loading.value = false
    }
  }
  function retry() {
    loading.value = true
    fetchGames()
  }

  return { loading, loadFailed, sentGames, myGames, appDuels, me, allGames, groups, fetchGames, retry }
}
