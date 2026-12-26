// 가입 없이 한 판의 결과 보내기: 친구에게 한 판 붙자, 임기응변 인스타 스토리 그림 찍기·올리기 (GuestPlayView에서 옮김)
import { local, LS } from '@/utils/storage'
import { ref, computed, type Ref, type ComputedRef } from 'vue'
import type { components } from '@/api/schema'
import { hasNativeInstagram } from '@/utils/nativeBridge'
import { storyGuideNeeded, storyGuideSeen } from '../components/share/StoryLinkGuide.vue'
import { withShareRef } from '@/utils/shareRef'
import { copyText } from '@/utils/clipboard'
import { track } from '@/utils/trackLog'
import { sendLink } from '@/utils/share'
import { trackEvent } from '@/utils/visit'
import { improvShareLine } from '@/utils/improv'
import { useToast } from './useToast'
import type { improvFeedback, improvSituations, improvAnswers } from '@/utils/improv'

type Result = components['schemas']['GuestResultResponse']

// 스토리 그림 찍기(snapdom, 압축 100KB 넘음)는 결과가 나올 때 받는다. 광고로 온 첫 화면에 실려
// 느린 폰에서 '시작하기'가 3.9초에야 보였다 (11/11 몸과 시간). 누른 순간 바로 공유해야 사파리가 막지 않으니, 누를 때가 아니라 결과가 뜰 때 미리 받는다
let story: typeof import('@/utils/storyShare') | null = null
let storyCard: typeof import('../components/share/ImprovStoryCard.vue').default | null = null
async function loadStory() {
  if (!story) [story, storyCard] = await Promise.all([import('@/utils/storyShare'), import('../components/share/ImprovStoryCard.vue').then((m) => m.default)])
  return story
}

interface Ctx {
  key: string
  playId: Ref<number | null>
  result: Ref<Result | null>
  rounds: Ref<number>
  improv: ComputedRef<ReturnType<typeof improvFeedback> | null>
  improvShown: ComputedRef<ReturnType<typeof improvSituations>>
  improvSaid: ComputedRef<ReturnType<typeof improvAnswers>>
  gradeTag: () => string
}

export function useGuestShare(c: Ctx) {
  const { showToast } = useToast()
  // 스토리 그림은 결과가 나오자마자 미리 찍어 둔다 (누른 순간 바로 넘겨야 사파리가 공유를 막지 않는다)
  const storyFile = ref<File | null>(null)
  const storyFailed = ref(false)
  const storyReady = computed(() => !!storyFile.value)
  async function prepareStory() {
    storyFile.value = null
    storyFailed.value = false
    const r = c.improv.value
    if (!r || r.empty || !c.result.value) return
    // 가장 잘한 대답: 서버가 가장 높게 매긴 상황 (경로 10 리뷰 I7). 옛 판엔 없어서 그때만 가장 긴 대답
    const said = c.improvSaid.value
    const i = r.best ?? said.reduce((best, a, k) => ((a?.length ?? 0) > (said[best]?.length ?? 0) ? k : best), 0)
    const s = c.improvShown.value[i]
    const best = s && said[i] ? { who: s.who, line: s.line, answer: said[i], reaction: r.reactions[i] } : null
    try {
      const { componentFile } = await loadStory()
      storyFile.value = await componentFile(storyCard!, { grade: r.grade, rank: r.rank, score: c.result.value!.score, best }, 'dark', `match-improv-${c.playId.value}.png`)
    } catch {
      storyFile.value = null
      storyFailed.value = true
    }
  }
  // 그림을 넘기면서, 그림을 누른 사람이 같은 상황을 풀 링크(공유 번호 포함)를 클립보드에 (인스타 링크 스티커에 붙인다)
  // 스토리 링크: 누른 친구는 같은 상황으로 풀고, 가입하면 나와의 승부가 된다
  const storyLink = () => withShareRef(`${window.location.origin}/try/improv?c=${c.playId.value}&k=${c.result.value?.challengeKey ?? ''}&utm_source=instagram&utm_medium=story`)
  // 처음 두 번은 올리기 전에 링크 스티커 붙이는 법을 보여 준다 (11/14: 뺐다가 고병연이 되돌렸다. 읽는 사람이 적어도, 읽은 사람은 링크를 붙인다)
  const guideOpen = ref(false)
  function onStory() {
    if (!storyGuideNeeded()) return shareStory()
    void copyText(storyLink())
    track('story_guide', { gameKey: c.key, value: 'open' })
    guideOpen.value = true
  }
  function guideGo() {
    storyGuideSeen()
    guideOpen.value = false
    shareStory()
  }
  const saveView = ref<string | null>(null)
  function shareStory() {
    const file = storyFile.value
    if (!file || !c.playId.value || !story) return  // 그림이 있으면 모듈도 이미 받았다
    const { shareFiles } = story
    track('result_share', { gameKey: c.key, step: c.rounds.value, value: `story${c.gradeTag()}` })
    try { local.set(LS.STORY_SHARED, '1') } catch { /* 못 남기면 안내가 다시 보일 뿐 */ }
    const link = storyLink()
    void copyText(link)
    // 앱: 소식 공유와 같이 인스타 스토리 편집기를 바로 열고 결과 카드를 붙인다 (11/11: 임기응변 결과만 일반 공유 창이라 그림 저장으로 끝났다)
    if (hasNativeInstagram) {
      void story.openInstagramStoryNative(file, 'dark', link).then((r) => {
        if (r === 'opened') return
        if (r === 'not_installed') return showToast('인스타그램 앱이 있어야 스토리에 올릴 수 있어요')
        void story!.shareFiles([file])
      })
      return
    }
    void shareFiles([file]).then((r) => {
      track('result_share_shared', { gameKey: c.key, value: `story:${r}` })
      // 링크 스티커 안내는 버튼 밑에 미리 있다(공유 뒤 토스트는 인스타 편집기에선 못 봤다). 저장으로 끝난 때만 알린다
      // 앱 안 브라우저는 내려받기가 저장되지 않는다: 그림을 띄워 길게 눌러 저장하게 (11/11 몸과 시간)
      if (r === 'saved' && story?.inAppBrowser) saveView.value = URL.createObjectURL(file)
      else if (r === 'saved') showToast('그림을 저장했어요. 링크도 복사했어요')
    })
  }

  // ── 친구 도전·공유 ──
  const sharing = ref<'' | 'challenge' | 'share'>('')
  async function challengeFriend() {
    if (!c.playId.value) return
    track('result_challenge', { gameKey: c.key, step: c.rounds.value, value: `play=${c.playId.value}${c.gradeTag()}` })
    trackEvent('challenge', c.key === 'improv' ? 'improv' : 'nunchi')
    sharing.value = 'challenge'
    try {
      const improv = c.improv.value
      // 승패는 가입 전엔 모른다(11/14): 받은 판이든 아니든 내 등급으로 부른다
      const text = improv
        // 끊음이 없어 한 문장처럼 읽혔다 (경로 10 훑기): 앞 말이 끝나지 않았으면 마침표를 찍는다
        ? `${improvShareLine(improv.grade)}${/[.?!]$/.test(improvShareLine(improv.grade)) ? '' : '.'} 같은 상황으로 붙자`
        : `눈치 한 판 ${c.result.value?.score ?? 0}점. 같은 문제로 붙어 볼래요? 문제당 3초예요`
      const ck = c.key === 'improv' && c.result.value?.challengeKey ? `&k=${c.result.value.challengeKey}` : ''
      // 보내기 시트 (11/14): 카카오톡·스토리·메시지·복사·QR. 그림이 있으면 함께 보인다
      const dest = await sendLink(`${window.location.origin}/try/${c.key}?c=${c.playId.value}${ck}`, text, {
        title: '친구에게 한 판 붙자', file: storyFile.value, onStory: c.key === 'improv' && storyFile.value ? onStory : null, button: '같은 상황으로 붙기', place: `guest_${c.key}`,
      })
      if (!dest || dest === 'story') return
      track('result_challenge_shared', { gameKey: c.key, value: dest })
      // 보낸 사람에게 결과를 볼 곳을 알린다 (손님은 알림이 없어 이 링크(/try/improv)로 다시 와야 본다)
      if (c.key === 'improv' && dest !== 'copy') showToast('친구가 풀면 이 화면에 떠요')
    } finally {
      sharing.value = ''
    }
  }

  return { storyFailed, storyReady, prepareStory, guideOpen, onStory, guideGo, saveView, sharing, challengeFriend }
}
