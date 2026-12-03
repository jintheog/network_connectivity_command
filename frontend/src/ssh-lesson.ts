import { course, type Place, type Test } from './course'
export const lesson = {
  equipment:
    'Windows 11 PC와 VMware NAT 환경의 CentOS VM 한 대를 사용한다. SSH가 되지 않아도 VMware 창에서 VM 콘솔을 열 수 있다.',
  choose: '고객의 문의에 답하려면 어디에서 무엇을 확인해야 할까?',
  commandHelp: {
    addr: '바꿀 값은 없다. 콘솔에 표시된 장치 중 lo 이외 장치에서 VM 주소를 찾는다.',
    ping: '대상은 점검 선택에서 입력한 주소다. 네 번의 요청이 끝날 때까지 기다린다.',
    tcp: '대상 주소와 -Port 뒤 숫자는 점검 선택에서 입력한 값이다. PowerShell에 결과 표가 나올 때까지 기다린다.',
    ss: '명령에 바꿀 값은 없다. 목록에서 점검할 포트와 Local Address:Port 열을 찾는다.',
    ssh: '계정과 주소는 점검 선택에서 입력한 값이다. 비밀번호는 터미널에만 입력한다.',
  },
  evidence: '검사 결과를 직접 보여 주는 줄을 고른다.',
  report: '확인한 사실과 아직 확인할 일을 자기 말로 작성한다.',
  openWindow: {
    win: 'SSH에 접속하기 전의 Windows PowerShell 창을 연다.',
    vm: 'VMware에서 VM 화면을 열고 로컬 계정으로 로그인한다.',
  },
  questions: [
    '어디에서 무엇을 확인했는가?',
    '어느 출력 줄이 근거인가?',
    '아직 알 수 없는 점은 무엇인가?',
    '다음에는 어디에서 무엇을 확인하는가?',
  ],
  guide: (test: Test, place: Place) => course.guide(test, place),
}
