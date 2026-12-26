// 앱 게임 화면(AppGameView)의 말과 글 다루기: 게임마다 이름표, 처음 온 사람에게 하는 말, 결과 한마디 나누기 (12/26 AppGameView에서 옮김)
import { isCapacitorApp } from '@/utils/nativeBridge'

export const VERDICT = { WIN: '이겼어요', LOSE: '졌어요', DRAW: '비겼어요' } as const
export const DONE = ['COMPLETED', 'CANCELED']
// 등급으로 끝나는 게임은 임기응변 하나다 (11/15 저녁 고병연: 다른 게임에 등급을 붙이라는 말이 아니었다. 넓혔던 것을 되돌렸다)
export const GRADED = ['improv']

// 말싸움 기록("AI: …\n나: …")을 말풍선 줄로. self = 그 판을 한 사람의 말
export function talkLines(text?: string | null) {
  return String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(AI|상대|판사|나)\s*:\s*(.*)$/)
    return m ? { self: m[1] === '나', text: m[2] } : { self: false, text: l }
  })
}
export const TALK_NAME: Record<string, string> = { debate: '말싸움', ghosted: '메시지', trial: '변론' }
// 점수가 무엇인지 단위만으로 모르는 게임의 이름표 (기다리는 결과의 큰 숫자 밑)
export const SCORE_NAME: Record<string, string> = { ghosted: '% · 답장 올 확률' }
// 처음 해 보는 사람에게: 한마디와 세 걸음. 시간·글자 수는 판 화면이 말한다(여기 적으면 서버 값과 어긋난다)
export const PITCH: Record<string, { title: string; steps: string[] }> = {
  debate: { title: '반대편 AI를 설득해 보세요', steps: ['주제와 내 편이 정해져요', '세 마디 안에 AI를 설득해요', '설득한 만큼 점수가 나고, 같은 주제를 한 사람과 승패가 나요'] },
  recipe: { title: '같은 재료로 누가 더 맛있게?', steps: ['재료 다섯 개가 나와요', '요리 이름과 만드는 법을 지어내요', 'AI 셰프가 점수를 매기고, 같은 재료를 받은 사람과 승패가 나요'] },
  trial: { title: '기록의 빈틈을 찾아 판사를 설득하세요', steps: ['법정 기록을 읽어요. 나는 변호사거나 검사예요', '판사에게 말하면 판사가 한 번 되물어요. 두 번 말할 수 있어요', 'AI 판사가 판결하고, 같은 사건·같은 역할을 맡은 사람과 승패가 나요'] },
  'power-level': { title: '내 히어로 대 상대 히어로', steps: ['싸움터 하나만 정해져 있어요', '히어로는 마음대로 만들어요', '같은 싸움터를 받은 상대가 히어로를 내면 둘을 싸움 붙여요. AI가 힘과 싸움의 논리로 승패를 가려요'] },
  ghosted: { title: '읽씹, 뚫을 수 있을까요?', steps: ['그 사람과 나눈 마지막 대화에서 시작해요', '세 번까지 보낼 수 있어요. 보낼 때마다 답하거나 읽고 넘겨요', '답장 올 확률이 나오고, 같은 대화를 받은 사람과 승패가 나요'] },
}

// 글로 겨루는 게임: 같은 화면(WritePlay)에 안내만 다르게
export const WRITING: Record<string, { guide: string; placeholder: string }> = {
  excuse: { guide: '이 상황에서 빠져나갈 한 줄 변명', placeholder: '그럴듯하고 웃긴 변명' },
  balance: { guide: '둘 중 하나를 골라 이유로 설득해 주세요', placeholder: '예) 여름: 수박이 있으니까요' },
  'power-level': { guide: '이 싸움터에서 싸울 히어로를 마음대로 만들어요. 상대의 히어로와 싸움 붙여요. 능력이 구체적일수록 세요', placeholder: '이름과 능력. "무조건 이긴다" 같은 말은 능력으로 쳐 주지 않아요' },
  acrostic: { guide: '글자마다 한 줄씩, 그 글자로 시작해요. 줄을 바꿔 나눠요', placeholder: '고백하려고\n양말까지 새로 샀는데\n이미 여친이 있었다' },
}

/** 오늘의 초성 결과: "4/5 맞힘 · 38초" → 칸 그림과 함께. 같은 날이면 친구도 같은 문제를 푼다 */
// 오늘의 낱말·셈도 같은 꼴: 한마디 첫 줄만 공유한다 (다음 줄은 답이라 가린다). 다섯 문제 게임은 칸 그림을 붙인다
export const DAILY_SHARE = ['daily-chosung', 'daily-literacy', 'daily-number']

// 한마디에서 등급 줄·다음 등급 줄을 뺀 나머지 (AI의 말). 임기응변은 상황 카드가 따로 보여 준다
export const sayOnly = (f?: string | null) => String(f ?? '').split('\n').filter((l) => !/^\d등급 · /.test(l) && !l.startsWith('다음 등급: ')).join('\n').trim()
// 싸움 중계를 문장으로 나눈다
export const fightLines = (f?: string | null) => String(f ?? '').split(/(?<=[.!?。])\s+/).map((l) => l.trim()).filter(Boolean)

// 이름 뒤 조사 이/가 (AI 심판이, AI 셰프가). 받침이 없는 글자·한글이 아니면 '가'
export function josaIga(name: string) {
  const c = name.charCodeAt(name.length - 1) - 0xac00
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? '이' : '가'
}

export function dish(answer: string) {
  const [name, ...rest] = answer.split('\n')
  return { name, steps: rest.join('\n') }
}

// '알려 드릴게요'는 앱(휴대폰 알림)에서만 지킬 수 있다. 웹(인스타 앱 안 포함)은 알림함에 남는 데까지가 사실이다 (경로 2 리뷰 N2, 가로 훑기 7절)
export const NOTICE = isCapacitorApp ? '알림으로 알려 드릴게요' : '알림함(위 종)에 남겨 둘게요'
