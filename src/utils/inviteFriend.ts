// 친구 부르기 (11/14): 결과 화면이 아니어도 홈에서 친구를 부른다. 예전엔 소식의 친구 탭이 비었을 때만 '친구 초대'가 있었다.
// 지금 미는 기록 대회로 부른다 (12/21: 임기응변 등급은 지난 홍보다). 대회가 없을 때도 그 화면에서 가입 없이 바로 해 볼 수 있다
import { sendLink } from './share'

export async function inviteFriend(place = 'invite'): Promise<string> {
  return sendLink(`${window.location.origin}/cup?utm_source=invite`, '정해진 초에 딱 멈출 수 있어? 가입 없이 바로 돼', { title: '친구 부르기', button: '한 판 붙기', place })
}
