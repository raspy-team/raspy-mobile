// 앱 게임 결과 보내기: 친구에게 도전장, 하루 퍼즐 칸 그림, 소식 카드, 투표 링크, 인스타 스토리 그림 (12/26 AppGameView에서 옮김)
import { local, LS } from '@/utils/storage'
import { ref, computed, watch, type Ref, type ComputedRef } from 'vue'
import type { Router } from 'vue-router'
import { GET, POST } from '@/api/client'
import { confirmDialog } from './useConfirm'
import { useToast } from './useToast'
import { GUEST_GAMES } from '@/utils/guestGames'
import { improvAnswers, improvSituations, improvShareLine, improvFeedback } from '@/utils/improv'
import { track } from '@/utils/trackLog'
import { shareLink, sendLink } from '@/utils/share'
import { askPushPermission, hasNativeInstagram } from '@/utils/nativeBridge'
import { storyGuideNeeded, storyGuideSeen } from '../components/share/StoryLinkGuide.vue'
import { withShareRef } from '@/utils/shareRef'
import { copyText } from '@/utils/clipboard'
import { errorMessage } from '@/utils/errorMessage'
import { SCORE_NAME } from '@/utils/appGameText'
import type { Duel } from './useAppGame'

type Ctx = {
  router: Router
  key: ComputedRef<string>
  game: Ref<{ title?: string; scoreUnit?: string | null } | null>
  result: Ref<Duel | null>
  ladderTo: number | null
  isVote: ComputedRef<boolean>
  isHero: ComputedRef<boolean>
  improvResult: ComputedRef<ReturnType<typeof improvFeedback>>
}

export function useAppGameShare({ router, key, game, result, ladderTo, isVote, isHero, improvResult }: Ctx) {
  const { showToast } = useToast()
  // 스토리 그림 찍기(snapdom, 압축 100KB 넘음)는 임기응변 결과가 나올 때 받는다. 모든 게임 화면에 실려 첫 화면을 늦췄다 (11/11 몸과 시간)
  let story: typeof import('@/utils/storyShare') | null = null
  let storyCard: typeof import('../components/share/ImprovStoryCard.vue').default | null = null
  let waitCard: typeof import('../components/share/WaitingStoryCard.vue').default | null = null
  async function loadStory() {
    if (!story) [story, storyCard, waitCard] = await Promise.all([
      import('@/utils/storyShare'),
      import('../components/share/ImprovStoryCard.vue').then((m) => m.default),
      import('../components/share/WaitingStoryCard.vue').then((m) => m.default),
    ])
    return story
  }

  /** 도전장: 먼저 한 판을 친구에게 보낸다. 하루 동안은 그 링크로만 받을 수 있다 */
  const challenging = ref(false)
  // 친구에게 보낼 수 있는 판: 내가 풀었고 아직 상대가 없는 판 (사다리로 이미 보낸 판은 빼고)
  // 승패가 이미 난 판도 보낸다 (11/14: 사람이 늘면 대부분의 판이 바로 승패가 나는데, 그 판에는 이 버튼이 없었다).
  // 가입 없이 되는 게임은 끝난 대결의 링크(?d=&u=&k=)로도 친구가 같은 문제를 풀고 나와의 경기가 따로 하나 생긴다 (서버 GuestPlayService)
  const canChallenge = computed(() => {
    const r = result.value
    if (!r || ladderTo || !((r.myScore ?? 0) > 0)) return false
    if (r.status === 'WAITING') return true
    return key.value in GUEST_GAMES && !!r.shareKey && !!r.myUserId && (r.status === 'COMPLETED' || r.status === 'PLAYING')
  })
  // 친구에게 도전장을 보낸 판 (기다림 문구가 바뀐다)
  const challengeSentFor = ref<number | null>(null)
  const canceling = ref(false)
  async function cancelWaiting(gameId: number) {
    // 그만두면 이 판은 상대 없이 끝나고 되돌릴 수 없다: 한 번 더 묻는다 (quality-rules O-2)
    if (!(await confirmDialog({ title: '기다리기를 그만둘까요?', message: '이 판은 상대 없이 끝나요. 내 점수와 등급은 그대로예요', confirmText: '그만두기' }))) return
    canceling.value = true
    try {
      await POST('/api/app-games/duels/{gameId}/cancel', { path: { gameId } })
      showToast('기다리기를 그만뒀어요. 등급과 점수는 그대로예요')
      router.replace(`/play/${key.value}`)
    } catch (e) {
      showToast(errorMessage(e, '그만두지 못했어요'))
    } finally {
      canceling.value = false
    }
  }
  async function sendChallenge(gameId: number) {
    track('result_challenge', { gameKey: key.value, value: `duel=${gameId}${improvResult.value?.grade ? `;grade=${improvResult.value.grade}` : ''}` })
    challenging.value = true
    try {
      // 기다리는 판만 그 친구 몫으로 하루 잡아 둔다. 승패가 난 판은 링크만 보낸다(받은 친구와의 경기가 따로 생긴다)
      const waiting = result.value?.gameId !== gameId || result.value?.status === 'WAITING'
      // 내 열쇠(u·k)가 붙는 링크는 그 판을 잡아 두지 않아도 열린다: 그때는 실제로 보낸 뒤에 잡는다.
      // 예전엔 보내기 창을 열기 전에 잡아서, 창만 닫아도 그 판이 하루 동안 '친구 몫'으로 묶여 다른 사람과 붙지 못했다 (11/16 검토)
      const keyed = result.value?.gameId === gameId && !!result.value.shareKey && !!result.value.myUserId
      const hold = async () => {
        await POST('/api/app-games/duels/{gameId}/challenge', { path: { gameId } })
        challengeSentFor.value = gameId
      }
      if (waiting && !keyed) await hold()
      // 폰에서는 공유 시트(카톡으로 바로), 안 되면 복사 (11/4 밤샘: 복사만 하면 카톡을 따로 열어 붙여 넣어야 했다)
      // 가입 없이 할 수 있는 게임이면 받은 친구가 가입 없이 바로 같은 문제로 (경로 2 리뷰 N1: /challenge는 가입 벽이었다)
      const mine = result.value?.gameId === gameId && result.value.shareKey && result.value.myUserId ? `&u=${result.value.myUserId}&k=${result.value.shareKey}` : ''
      const link = key.value in GUEST_GAMES ? `${window.location.origin}/try/${key.value}?d=${gameId}${mine}` : `${window.location.origin}/challenge/${gameId}`
      // 임기응변은 손님 결과와 같은 등급대 한 줄: 9등급이 '나보다 잘할 수 있어요?'를 보내면 뜻하지 않게 우스웠다 (11/11 감정과 체면)
      const g = key.value === 'improv' ? improvResult.value?.grade : 0
      const line = g ? improvShareLine(g) : ''
      const dest = await sendLink(link, line ? `${line}${/[.?!]$/.test(line) ? '' : '.'} 같은 상황으로 붙자` : `${game.value?.title ?? '한 판'} 한 판 붙자. 나보다 잘할 수 있어?`, {
        title: '친구에게 한 판 붙자', file: storyFile.value, onStory: key.value === 'improv' && storyFile.value ? onStory : null, button: key.value === 'improv' ? '같은 상황으로 붙기' : '같은 문제로 붙기', place: `app_${key.value}`,
      })
      if (dest && waiting && keyed) await hold().catch(() => {})
      if (dest && dest !== 'story') track('result_challenge_shared', { gameKey: key.value, value: dest })
      if (dest && dest !== 'story' && dest !== 'copy') showToast(waiting ? `친구가 하루 안에 열면 같은 ${key.value === 'improv' ? '상황으로' : '문제로'} 붙어요` : '친구가 풀면 같은 상황으로 나와 1:1이 돼요')
      askPushPermission() // 친구가 받으면 알려 드릴 수 있게
    } catch (e) {
      showToast(errorMessage(e, '링크를 만들지 못했어요'))
    } finally {
      challenging.value = false
    }
  }

  async function shareDaily(feedback: string) {
    const head = feedback.split('\n')[0]
    const right = head.match(/(\d)\/5/)?.[1]
    const boxes = right == null ? '' : '■'.repeat(Number(right)) + '□'.repeat(5 - Number(right)) + '\n'
    const msg = await shareLink(`${window.location.origin}/play/${key.value}`, `${game.value?.title ?? '오늘의 퍼즐'} ${head}\n${boxes}같은 문제로 붙어 봐요`)
    if (msg) showToast(msg)
  }

  /** 끝난 판 보내기: 소식 카드를 받아 ShareSheet(링크 미리보기·스토리 그림)로 */
  const sharePost = ref<unknown>(null)
  const sharingResult = ref(false)
  async function openShare(gameId: number) {
    sharingResult.value = true
    try {
      sharePost.value = (await GET('/api/feed/game/{gameId}', { path: { gameId } })).data
    } catch {
      showToast('결과를 불러오지 못했어요')
    } finally {
      sharingResult.value = false
    }
  }

  /** 투표 공유 링크: 친구에게 보내 표를 받는다 */
  async function shareVote(gameId: number) {
    const msg = await shareLink(`${window.location.origin}/vote/${gameId}`, `${game.value?.title ?? '경기'} 투표 좀 해 줘요. 어느 쪽이 나아요?`)
    if (msg) showToast(msg)
  }

  // 로그인한 임기응변 결과의 스토리 그림 (손님 결과와 같은 그림). 누른 순간 바로 넘겨야 사파리가 공유를 막지 않아 미리 찍어 둔다
  const storyFile = ref<File | null>(null)
  const storyFailed = ref(false)
  watch(() => [result.value?.gameId, result.value?.myFeedback, result.value?.status, game.value?.title], async () => {
    storyFile.value = null
    storyFailed.value = false
    const r = improvResult.value
    const res = result.value
    // 다른 게임: 상대를 기다리는 판 한 장 (11/17)
    if (waitStory.value && res) {
      const plain = isVote.value || isHero.value // 상대가 와야 판정이 나는 게임은 숫자를 싣지 않는다
      const n = res.myScore ?? 0
      const [unit, label] = (SCORE_NAME[key.value] ?? game.value?.scoreUnit ?? '점').split(' · ')
      const props = {
        title: game.value?.title ?? '한 판',
        score: plain ? '' : String(Math.round(n * 10) / 10),
        unit: plain ? '' : unit,
        label: plain ? (isHero.value ? '히어로가 출전했어요' : '문장이 올라갔어요') : (label ?? ''),
        how: isHero.value ? '같은 싸움터에 히어로를 만들면 둘이 싸워요' : isVote.value ? '같은 제시어로 쓰면 투표가 시작돼요' : '같은 문제를 풀면 승패가 나요',
        address: key.value in GUEST_GAMES ? `matchapp.me/try/${key.value}` : 'matchapp.me',
      }
      try {
        await loadStory()
        storyFile.value = await story!.componentFile(waitCard!, props, 'dark', `match-${key.value}-${res.gameId}.png`)
      } catch {
        storyFile.value = null
        storyFailed.value = true
      }
      return
    }
    if (!r || r.empty || !res || res.status === 'COMPLETED') return
    const shown = improvSituations(res.problem)
    const said = improvAnswers(res.myAnswer)
    const i = r.best ?? said.reduce((best, a, k) => ((a?.length ?? 0) > (said[best]?.length ?? 0) ? k : best), 0)
    const st = shown[i]
    const best = st && said[i] ? { who: st.who, line: st.line, answer: said[i], reaction: r.reactions[i] } : null
    try {
      const { componentFile } = await loadStory()
      storyFile.value = await componentFile(storyCard!, { grade: r.grade, rank: r.rank, score: res.myScore ?? 0, best }, 'dark', `match-improv-${res.gameId}.png`)
    } catch {
      storyFile.value = null
      storyFailed.value = true
    }
  })
  // 내 판의 링크: 누른 친구는 가입 없이 같은 상황 셋을 풀고, 가입하면 나와의 1:1이 된다 (11/14 초대받은 1:1. 예전엔 아무 상황이나 나오는 링크였다)
  function storyLink() {
    const r = result.value
    const mine = r?.shareKey && r.myUserId ? `d=${r.gameId}&u=${r.myUserId}&k=${r.shareKey}&` : ''
    // 가입 없이 되는 게임은 같은 문제로 바로, 아니면 도전장 화면으로 (sendChallenge의 링크와 같다)
    if (key.value !== 'improv' && !(key.value in GUEST_GAMES) && r) return withShareRef(`${window.location.origin}/challenge/${r.gameId}?utm_source=instagram&utm_medium=story`)
    const path = key.value in GUEST_GAMES ? key.value : 'improv'
    return withShareRef(`${window.location.origin}/try/${path}?${mine || (key.value !== 'improv' && r ? `d=${r.gameId}&` : '')}utm_source=instagram&utm_medium=story`)
  }
  // 임기응변 말고 다른 게임의 '상대를 기다리는 판': 스토리로 올릴 수 있다
  const waitStory = computed(() => {
    const r = result.value
    return key.value !== 'improv' && !ladderTo && !!r && r.status === 'WAITING' && (r.myScore ?? 0) > 0
  })
  // 처음 두 번은 올리기 전에 링크 스티커 붙이는 법을 보여 준다 (11/14: 뺐다가 고병연이 되돌렸다. 읽는 사람이 적어도, 읽은 사람은 링크를 붙인다)
  const guideOpen = ref(false)
  function onStory() {
    if (!storyGuideNeeded()) return shareStory()
    void copyText(storyLink())
    guideOpen.value = true
  }
  function guideGo() {
    storyGuideSeen()
    guideOpen.value = false
    shareStory()
  }
  function shareStory() {
    const file = storyFile.value
    if (!file) return
    try { local.set(LS.STORY_SHARED, '1') } catch { /* 안내가 다시 보일 뿐 */ }
    // 손님 결과와 같은 이름: 등급마다 보내는 비율을 본다 (11/11 감정과 체면)
    track('result_share', { gameKey: key.value, value: `story${improvResult.value?.grade ? `;grade=${improvResult.value.grade}` : ''}` })
    // 그림을 누른 사람이 가입 없이 바로 해 볼 링크를 클립보드에 (인스타 링크 스티커에 붙인다)
    const link = storyLink()
    void copyText(link)
    if (!story) return // 그림이 있으면 모듈도 이미 받았다
    // 도전장 화면(/challenge)으로 가는 링크와 내 열쇠(u·k)가 없는 링크는 그 판을 친구 몫으로 잡아 둬야 열린다 (sendChallenge와 같다).
    // 기다림 문구도 '친구를 기다려요'로 바뀐다
    const res = result.value
    if (waitStory.value && res && !(key.value in GUEST_GAMES && res.shareKey && res.myUserId)) {
      const gameId = res.gameId
      void POST('/api/app-games/duels/{gameId}/challenge', { path: { gameId } }).then(() => { challengeSentFor.value = gameId }, () => {})
    }
    // 앱: 소식 공유와 같이 인스타 스토리 편집기를 바로 열고 결과 카드를 붙인다 (11/11: 임기응변 결과만 일반 공유 창이라 그림 저장으로 끝났다)
    if (hasNativeInstagram) {
      void story.openInstagramStoryNative(file, 'dark', link).then((r) => {
        if (r === 'opened') return
        if (r === 'not_installed') return showToast('인스타그램 앱이 있어야 스토리에 올릴 수 있어요')
        void story!.shareFiles([file])
      })
      return
    }
    const { shareFiles, inAppBrowser } = story
    void shareFiles([file]).then((r) => {
      // 앱 안 브라우저는 내려받기가 저장되지 않는다: 그림을 띄워 길게 눌러 저장하게 (11/11 몸과 시간)
      if (r === 'saved' && inAppBrowser) saveView.value = URL.createObjectURL(file)
      else if (r === 'saved') showToast('그림을 저장했어요. 링크도 복사했어요')
    })
  }
  const saveView = ref<string | null>(null)

  return {
    challenging, canChallenge, challengeSentFor, canceling, cancelWaiting, sendChallenge, shareDaily,
    sharePost, sharingResult, openShare, shareVote, storyFile, storyFailed, waitStory, guideOpen, onStory, guideGo, saveView,
  }
}
