/*
 * lab-lessons.js — 실제 터미널 실습의 레슨·문제·채점 규칙 (SPEC 1·2·3장)
 *
 * 화면 코드(lab.js)는 이 데이터를 key로 찾는다. 배열 순서에 기대지 않는다.
 *   PLACES[key]   실행 위치
 *   CARDS[key]    실습 카드 (질문 → 위치 → 명령 → 뜻 → 바꿀 값 → 끝 → 복사 범위 → 붙여넣기 → 읽기 → 답하기 → 채점)
 *   RULES[key]    채점 규칙. analyzer.js가 돌려준 결과(values)만 사용하고, 출력 글자를 직접 해석하지 않는다.
 *   PAGES         메뉴와 페이지 (카드 key 목록)
 *
 * 예시 출력의 값(ens160, 192.168.10.130)은 '예시로 연습'에만 쓴다. 학습자의 실제 값은 붙여 넣은 출력에서 얻는다.
 */
(function (root) {
  'use strict';

  const PLACES = {
    'ssh-vm': {
      label: 'PowerShell 창이지만 SSH로 접속한 CentOS Stream VM 안',
      kind: 'linux',
      detail: [
        'Windows PowerShell에서 <code>ssh 사용자이름@VM주소</code>로 VM에 접속한 창에서 실행한다. 창은 Windows의 PowerShell이지만, 명령은 VM 안에서 실행되고 결과도 VM의 정보다.',
        '프롬프트가 <code>[jin@localhost ~]$</code>나 <code>jin@localhost:~$</code>처럼 <code>$</code>로 끝나면 VM 안이다. <code>PS C:\\...&gt;</code>로 보이면 아직 Windows이므로 먼저 SSH로 접속한다.',
        'SSH 접속이 아직 안 된다면 VMware 화면 안의 VM 터미널에서 실행해도 결과는 같다. 다만 VMware 화면에서는 Windows로 복사가 안 될 수 있다. 그때는 이 카드를 \'예시로 연습\'으로 진행한다.',
      ],
      prompt: '$',
    },
    windows: {
      label: 'SSH에 접속하기 전, Windows PC의 PowerShell',
      kind: 'windows',
      detail: ['시작 메뉴에서 PowerShell을 검색해 연다. 프롬프트가 <code>PS C:\\...&gt;</code>로 보여야 한다. SSH로 VM에 접속한 창이라면 <code>exit</code>로 접속을 끝낸 뒤 실행한다.'],
      prompt: 'PS C:\\>',
    },
    'vm-console': {
      label: 'VMware 화면 안의 VM 터미널',
      kind: 'linux',
      detail: ['VMware에서 VM을 켜고 로그인한 화면에서 실행한다. Windows로 복사가 안 될 수 있다.'],
      prompt: '$',
    },
  };

  // ===== 예시 출력 ('예시로 연습'에서만 쓴다) =====
  const EXAMPLE_ENV = { device: 'ens160', ipv4: '192.168.10.130', prefix: 24 };
  const EX_BR =
    '[jin@localhost ~]$ ip -br addr\n' +
    'lo               UNKNOWN        127.0.0.1/8 ::1/128\n' +
    'ens160           UP             192.168.10.130/24 fe80::20c:29ff:fe3a:5b1c/64';
  const EX_ADDR =
    '[jin@localhost ~]$ ip addr show dev ens160\n' +
    '2: ens160: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc mq state UP group default qlen 1000\n' +
    '    link/ether 00:0c:29:3a:5b:1c brd ff:ff:ff:ff:ff:ff\n' +
    '    altname enp3s0\n' +
    '    inet 192.168.10.130/24 brd 192.168.10.255 scope global dynamic noprefixroute ens160\n' +
    '       valid_lft 1650sec preferred_lft 1650sec\n' +
    '    inet6 fe80::20c:29ff:fe3a:5b1c/64 scope link noprefixroute\n' +
    '       valid_lft forever preferred_lft forever';

  const CARDS = {
    'ip-br-addr': {
      no: '1-1',
      title: 'ip -br addr — 이 VM의 장치와 IPv4 주소 찾기',
      question: '이 VM은 어떤 네트워크 장치(인터페이스)를 가지고 있고, 그 장치에 붙은 IPv4 주소는 무엇인가?',
      why: '통신 점검은 \'내 장비에 주소가 있는가\'에서 시작한다. 주소가 없으면 경로, 이름 조회, 응답, 포트를 점검해도 의미가 없다. 여기서 고른 장치 이름이 1-2 명령에 자동으로 채워진다.',
      terms: {
        reading: [
          ['UP과 UNKNOWN', 'UP은 장치가 켜져 있고 네트워크에 연결된 상태다. UNKNOWN은 상태를 판단할 수 없다는 뜻으로, lo처럼 실제 연결선이 없는 가상 장치에서 흔히 나오며 이상이 아니다. DOWN이 나오면 장치가 꺼져 있거나 연결되지 않은 것이다.'],
          ['loopback(lo)', '컴퓨터가 자기 자신에게 보내는 통신에 쓰는 가상 장치다. 127.0.0.1 같은 주소가 붙어 있고, 이 장치로 보낸 패킷은 밖으로 나가지 않는다. 0-2 참고.'],
          ['인터페이스', '랜카드(NIC)이고, VM의 인터페이스는 VMware가 만든 가상 랜카드다. 시작하기 페이지 참고.'],
        ],
      },
      place: 'ssh-vm',
      command: () => 'ip -br addr',
      lead: '0단계에서 SSH로 VM에 접속한 PowerShell 창에서 <code>ip -br addr</code>를 입력한 뒤 Enter를 누른다.',
      parts: [
        ['ip', '리눅스의 네트워크 설정을 보고 바꾸는 명령이다.'],
        ['-br', 'brief(짧게)를 줄인 옵션이다. 결과를 한 장치당 한 줄로 짧게 보여준다.'],
        ['addr', 'address(주소)를 줄인 말이다. 장치에 붙은 주소를 보여 달라는 뜻이다.'],
      ],
      values: () => '바꿀 값이 없다. 그대로 입력한다.',
      ends: '결과를 보여주고 바로 끝난다. 프롬프트(<code>$</code>로 끝나는 줄)가 다시 나타나면 끝난 것이다.',
      copy: {
        from: '첫 번째 장치 줄. 보통 <code>lo</code>로 시작한다.',
        to: '마지막 장치 줄. 출력에는 <code>lo</code>와 <code>ens160</code> 같은 이름이 보일 수 있다. 장치가 더 있으면 그 줄까지 모두 복사한다.',
        extra: '명령 줄과 프롬프트 줄이 함께 복사되어도 괜찮다. 앱이 알아서 빼고 읽는다.',
        fail: '<code>command not found</code> 같은 오류가 나오면 오류 줄부터 프롬프트가 다시 나오기 전 줄까지 복사한다.',
      },
      pasteLabel: '내 Linux 출력',
      expect: 'ip-br-addr',
      example: { output: EX_BR, note: '아래 값(ens160, 192.168.10.130)은 예시다. 예시와 같은 값이 나와도 된다. 확인 질문에는 지금 내 VM의 출력에서 읽은 장치 이름과 주소를 적는다.' },
      reading: [
        '한 줄이 네트워크 장치 하나다. 이 장치를 인터페이스라고 한다. 인터페이스는 컴퓨터가 네트워크에 연결되는 통로다.',
        '첫 칸은 장치 이름, 둘째 칸은 상태, 그 뒤는 그 장치에 붙은 주소다. <code>UP</code>은 장치가 켜져 있다는 뜻이다.',
        '<code>lo</code>는 이 컴퓨터가 자기 자신과 통신할 때 쓰는 인터페이스다. 점검 대상이 아니다.',
        '주소에서 슬래시(/) 앞이 주소이고, 뒤의 숫자는 접두사 길이다. 점 네 덩어리(예: 192.168.10.130)는 IPv4, 콜론이 섞인 값(예: fe80::…)은 IPv6 주소다.',
      ],
      questions: [
        { key: 'br.device', label: 'lo가 아닌 장치 가운데 IPv4 주소가 붙은 장치의 이름은 무엇인가?', placeholder: '장치 이름' },
        { key: 'br.ipv4', label: '그 장치의 IPv4 주소는 무엇인가? (슬래시 앞부분만)', placeholder: 'IPv4 주소' },
      ],
      after: 'pick-device',
      next: 'ip-addr-dev',
    },

    'ip-addr-dev': {
      no: '1-2',
      title: 'ip addr show dev — 고른 장치의 inet과 inet6 읽기',
      question: '1-1에서 고른 장치에는 어떤 IPv4 주소가 붙어 있고, 접두사 길이는 얼마인가? inet 줄과 inet6 줄은 무엇이 다른가?',
      why: '접두사 길이를 알면 어디까지가 \'같은 동네\'(같은 네트워크)인지 알 수 있다. 이 범위가 1-3과 1-4에서 패킷을 상대에게 직접 보낼지, 게이트웨이로 넘길지를 가른다. 여기서 확인한 주소와 접두사 길이는 내 환경 정보에 저장된다.',
      terms: {
        reading: [
          ['비트와 접두사 길이', '비트는 0 또는 1 하나를 담는 가장 작은 단위다. IPv4 주소는 32비트이고, 점으로 나뉜 한 덩어리가 8비트다. /24는 앞 24비트, 곧 앞의 세 덩어리가 같은 주소끼리 같은 네트워크라는 뜻이다.'],
          ['MAC 주소', '랜카드마다 붙은 하드웨어 주소다. 00:0c:29:3a:5b:1c처럼 콜론으로 나뉜 16진수 여섯 덩어리로 쓴다. IP 주소와 달리 같은 네트워크 안에서 장비끼리 직접 주고받을 때 쓴다.'],
          ['brd', 'broadcast(방송)의 줄임말이다. 같은 네트워크의 모든 장비에 한꺼번에 보낼 때 쓰는 주소이고, /24라면 마지막 덩어리가 255인 주소다.'],
          ['dynamic', '이 주소를 직접 적어 넣은 것이 아니라 DHCP로 자동으로 받았다는 표시다. 쓸 수 있는 기간이 정해져 있어 그 기간이 지나기 전에 다시 받는다. DHCP는 1-3에서 다시 나온다.'],
          ['valid_lft', 'valid lifetime(유효 기간)의 줄임말이다. 1650sec는 이 주소를 앞으로 1650초 더 쓸 수 있다는 뜻이고, forever는 기간 제한이 없다는 뜻이다.'],
        ],
      },
      place: 'ssh-vm',
      command: env => 'ip addr show dev ' + (env.device || '장치이름'),
      needs: env => (env.device ? null : '장치이름'),
      lead: '1-1과 같은 창(SSH로 VM에 접속한 PowerShell 창)에서 아래 명령을 입력하고 Enter를 누른다.',
      parts: [
        ['ip addr', '장치에 붙은 주소를 자세히 보여준다. <code>-br</code>이 없으므로 한 장치에 여러 줄이 나온다.'],
        ['show', '보여 달라는 뜻이다.'],
        ['dev 장치이름', 'device(장치)의 줄임말이다. 뒤에 쓴 장치 하나의 정보만 보여준다.'],
      ],
      values: env => env.device
        ? '<code>' + env.device + '</code>는 1-1에서 고른 장치 이름이다. 자동으로 채웠다. 다른 장치를 보려면 아래 칸에서 바꾼다.'
        : '<code>장치이름</code> 자리에 1-1의 <code>ip -br addr</code>에서 확인한 장치 이름(예: <code>ens160</code>)을 넣는다. 1-1에서 장치를 고르면 자동으로 채워진다.',
      editDevice: true,
      ends: '결과를 보여주고 바로 끝난다. 프롬프트가 다시 나타나면 끝난 것이다.',
      copy: {
        from: '<code>2: 장치이름: &lt;...&gt;</code>처럼 번호로 시작하는 첫 줄.',
        to: '마지막 <code>valid_lft ...</code> 줄. 이 줄이 없으면 장치 번호로 시작하는 첫 줄부터 프롬프트 바로 위의 마지막 출력 줄까지 복사한다. inet 줄이 없으면 이 장치에 표시된 IPv4 주소도 없다.',
        extra: '명령 줄과 프롬프트 줄이 함께 복사되어도 괜찮다. 명령 줄까지 복사하면 어느 장치의 출력인지 앱이 더 확실히 알 수 있다.',
        fail: '<code>Device "..." does not exist.</code>가 나오면 그 한 줄을 복사한다. 장치 이름의 철자를 1-1의 출력과 비교한다.',
      },
      pasteLabel: '내 Linux 출력',
      expect: 'ip-addr',
      example: { output: EX_ADDR, note: '아래 값(ens160, 192.168.10.130)은 예시다. 내 VM의 값과 다르다.' },
      reading: [
        '첫 줄은 장치 번호, 장치 이름, 꺾쇠(&lt; &gt;) 안의 상태 표시다. <code>state UP</code>은 장치가 켜져 있다는 뜻이다.',
        '<code>link/ether</code> 뒤의 값은 이 장치의 하드웨어 주소(MAC 주소)다.',
        '<code>inet</code>으로 시작하는 줄은 IPv4 주소 줄이다. <code>inet 192.168.10.130/24</code>에서 슬래시 앞이 IPv4 주소, 뒤의 24가 접두사 길이다. 접두사 길이는 주소의 앞에서부터 몇 비트까지가 같은 네트워크를 나타내는지 알려준다.',
        '<code>inet6</code>으로 시작하는 줄은 IPv6 주소 줄이다. <code>valid_lft</code> 줄은 그 주소를 얼마나 더 쓸 수 있는지 보여준다.',
      ],
      questions: [
        { key: 'addr.ipv4', label: 'inet 줄에 있는 IPv4 주소는 무엇인가? (슬래시 앞부분만)', placeholder: 'IPv4 주소' },
        { key: 'addr.prefix', label: '그 IPv4 주소의 접두사 길이는 얼마인가? (슬래시 뒤 숫자)', placeholder: '숫자' },
        { key: 'addr.inet6', label: 'inet6 줄에 있는 주소는 어떤 종류의 주소인가?', choices: ['IPv4 주소', 'IPv6 주소'] },
      ],
      after: 'save-address',
      next: 'ip-route',
    },
  };

  // ===== 0단계 · 실습 환경 준비 (SPEC 13장 [원고]) =====
  // setup 카드는 '출력을 눈으로 보고 확인 질문에 답하기'가 기본이고, 붙여넣기는 선택이다.
  //   ask[]        확인 질문 (type: text / choice / check). rule이 있으면 붙여 넣은 출력으로 정답을 확인한다.
  //   fixes[]      원고의 '이렇게 나오면' [key, 내용]
  //   check(ctx)   { state: ready | problem | unknown | blank, fix, why, save }
  //                ctx = { answers, result(붙여 넣은 출력의 분석 결과 또는 null), env }
  PLACES['win-ps'] = {
    label: 'Windows PC의 PowerShell',
    kind: 'windows',
    detail: ['시작 메뉴에서 PowerShell을 검색해 연다. VM 터미널이 아니다.'],
    prompt: 'PS C:\\>',
  };
  const isV4 = s => /^(?:\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split('.').every(n => +n <= 255);
  const ans = (ctx, k) => String(ctx.answers[k] || '').trim();
  const analyzer = () => root.NetAnalyzer;
  // 붙여 넣은 출력이 있지만 읽을 수 없는 경우(다른 명령, 일부 누락, 알아볼 수 없음)
  const unreadable = res => ({ state: 'unknown', why: res.message + (res.recopy ? ' ' + res.recopy : '') });

  // ----- 0-1 -----
  CARDS['setup-os'] = {
    setup: true,
    no: '0-1',
    title: '어떤 리눅스가 설치되어 있는가? — cat /etc/os-release',
    question: '이 VM에 설치된 리눅스의 이름과 버전은 무엇인가?',
    why: [
      '리눅스는 종류(배포판)마다 프로그램을 설치하는 명령과 설정 방식이 다르다. 배포판은 리눅스에 여러 프로그램을 묶어 하나의 제품으로 내놓은 것이다. RHEL 계열은 dnf로, Ubuntu 계열은 apt로 프로그램을 설치한다.',
      '이 교재는 RHEL 계열 기준이라 무엇이 설치되어 있는지 먼저 확인한다. 지원이 끝난 버전은 패키지 저장소가 옮겨지거나 닫혀 0-3의 도구 설치가 실패할 수 있다.',
    ],
    terms: {
      parts: [
        ['파일 경로', '/etc/os-release처럼 파일이 있는 위치를 적은 것이다. 맨 앞의 /는 모든 폴더가 시작되는 가장 위 폴더(루트 디렉터리)이고, 중간의 /는 폴더와 그 안의 항목을 나누는 구분자다. 그래서 /etc/os-release는 \'가장 위 폴더 안의 etc 폴더 안에 있는 os-release 파일\'이라는 뜻이다.'],
      ],
      fixes: [
        ['지원 종료(EOL)', 'EOL은 End of Life의 줄임말로, 만든 곳이 더 이상 보안 수정과 업데이트를 내놓지 않는 상태다. 지원이 끝나면 프로그램을 내려받는 곳(패키지 저장소, 0-3에서 다룬다)이 닫히거나 옮겨지는 경우가 많아 새 프로그램을 설치하지 못할 수 있다.'],
      ],
    },
    place: 'vm-console',
    command: () => 'cat /etc/os-release',
    lead: 'VMware 화면 안의 VM 터미널에서 프롬프트 뒤에 아래 명령을 입력하고 Enter를 누른다.',
    parts: [
      ['cat', '파일의 내용을 화면에 그대로 보여주는 명령이다.'],
      ['/etc/os-release', '리눅스가 자기 이름과 버전을 적어 두는 파일이다. /etc는 시스템 설정 파일이 모여 있는 폴더다.'],
    ],
    values: () => '바꿀 값이 없다. 그대로 입력한다.',
    ends: '파일 내용을 보여주고 바로 끝난다. 프롬프트가 다시 나타나면 끝난 것이다.',
    example: {
      title: '출력 예시 (실제로는 줄이 더 많다)',
      shown: 'NAME="CentOS Stream"\nVERSION="10 (Coughlan)"\nID_LIKE="rhel fedora"\nVERSION_ID="10"\nPRETTY_NAME="CentOS Stream 10 (Coughlan)"',
      output: '[jin@localhost ~]$ cat /etc/os-release\nNAME="CentOS Stream"\nVERSION="10 (Coughlan)"\nID_LIKE="rhel fedora"\nVERSION_ID="10"\nPRETTY_NAME="CentOS Stream 10 (Coughlan)"',
      note: '아래 출력은 예시다. 내 VM의 출력과 다를 수 있다.',
    },
    reading: [
      'PRETTY_NAME은 사람이 읽기 쉬운 형태의 OS 이름이다. 이 줄 하나로 무엇이 설치되어 있는지 알 수 있다.',
      'VERSION_ID는 버전 번호다.',
      'ID_LIKE="rhel fedora"는 이 리눅스가 Red Hat Enterprise Linux(RHEL) 계열이라는 뜻이다. RHEL 계열은 명령과 설정 방식이 거의 같다. 그래서 이 교재의 명령은 CentOS Stream, Rocky Linux, AlmaLinux에서 똑같이 쓸 수 있다.',
    ],
    fixes: [
      ['ok', 'CentOS Stream 9 또는 10, Rocky Linux 9 또는 10: 그대로 진행한다.'],
      ['eol', 'CentOS Linux 7, CentOS Linux 8, CentOS Stream 8: 지원이 끝난 버전이다. 프로그램을 설치하는 0-3에서 실패할 수 있다. 새 버전으로 VM을 다시 만드는 것을 권한다.'],
      ['nofile', 'No such file or directory: 파일 이름의 철자를 확인한다. os-release는 하이픈(-)으로 이어진 한 단어다.'],
    ],
    ask: [
      { key: 'os.pretty', type: 'text', label: '확인 질문: 내 VM의 PRETTY_NAME은 무엇인가?', placeholder: '따옴표 안의 값', rule: 'os.pretty' },
      { key: 'os.nofile', type: 'check', label: 'PRETTY_NAME 대신 No such file or directory가 나왔다' },
    ],
    expect: 'os-release',
    pasteLabel: 'VM 터미널 출력 (선택)',
    check(ctx) {
      const res = ctx.result;
      const bySupport = (support, name) => support === 'supported' ? { state: 'ready', fix: 'ok', why: name + ': 이 교재의 명령을 그대로 쓸 수 있다.' }
        : support === 'eol' ? { state: 'problem', fix: 'eol', why: name + '은(는) 지원이 끝난 버전이다.' }
        : support === 'unlisted' ? { state: 'unknown', why: name + '은(는) RHEL 계열이지만 원고의 목록(9 또는 10)에 없는 버전이다. 이 교재는 9·10 기준이다.' }
        : { state: 'unknown', why: '"' + name + '"을(를) CentOS Stream, Rocky Linux, AlmaLinux 같은 RHEL 계열 이름으로 알아보지 못했다. PRETTY_NAME 줄의 따옴표 안 값을 그대로 적었는지 확인한다.' };
      if (res) {
        if (res.status === 'ok') return bySupport(res.values.support, res.values.prettyName);
        if (res.status === 'fail' && res.outcome === 'no-file') return { state: 'problem', fix: 'nofile', why: res.message };
        return unreadable(res);
      }
      if (ans(ctx, 'os.nofile')) return { state: 'problem', fix: 'nofile', why: 'No such file or directory가 나왔다.' };
      const name = ans(ctx, 'os.pretty');
      if (!name) return { state: 'blank' };
      return bySupport(analyzer().classifyOs(name).support, name);
    },
  };

  // ----- 0-2 (1)(2)(3) -----
  const SETUP_NET_PLACE = 'vm-console';
  CARDS['setup-ip'] = {
    setup: true,
    no: '0-2 (1)',
    title: 'VM이 IP 주소를 받았는가? — ip -br addr',
    question: 'VM이 IP 주소를 받았는가?',
    why: '여기서 찾는 값은 VMware에 연결된 장치의 IPv4 주소다. 0-4에서는 Windows PC에서 이 주소로 VM에 접속하고, 1단계 명령에도 이 값이 자동으로 채워진다.',
    terms: {
      question: [
        ['IP 주소', '네트워크에 연결된 장치마다 붙는 주소다. 시작하기 페이지의 \'네트워크 기초 지도\' 참고.'],
      ],
      reading: [
        ['IPv4 · IPv6', 'IPv4는 172.16.89.128처럼 점으로 나뉜 숫자 네 덩어리로 쓰는 주소다. IPv6는 fe80::20c:29ff:fe8f:fd2d처럼 콜론(:)으로 나뉜 더 긴 주소다.'],
        ['접두사 길이', '/24는 주소의 앞 24비트, 곧 앞의 세 덩어리(172.16.89)가 같은 장치끼리 같은 네트워크라는 뜻이다. 시작하기 페이지의 \'같은 네트워크 · 서브넷\' 참고.'],
        ['인터페이스', '인터페이스는 랜카드(NIC)이고, VM의 인터페이스는 VMware가 만든 가상 랜카드다. 시작하기 페이지 참고.'],
      ],
      fixes: [
        ['sudo', '뒤에 오는 명령을 관리자 권한으로 실행한다. 0-3에서 자세히 다룬다.'],
        ['nmcli device connect', 'nmcli는 리눅스의 네트워크 연결을 관리하는 프로그램(NetworkManager)을 다루는 명령이다. device connect 뒤에 장치 이름을 쓰면 그 장치를 네트워크에 연결한다.'],
      ],
    },
    place: SETUP_NET_PLACE,
    command: () => 'ip -br addr',
    lead: '세 명령을 하나씩 입력한다. 결과를 확인한 뒤 다음 명령으로 넘어간다. 먼저 아래 명령을 입력하고 Enter를 누른다.',
    parts: [
      ['ip', '리눅스의 네트워크 설정을 보고 바꾸는 명령이다.'],
      ['addr', 'address(주소)를 줄인 말이다. 주소 정보를 보여 달라는 뜻이다.'],
      ['-br', 'brief(짧게)를 줄인 옵션이다. 장치 하나당 한 줄로 요약해서 보여준다.'],
    ],
    values: () => '바꿀 값이 없다. 그대로 입력한다.',
    ends: '결과를 보여주고 바로 끝난다.',
    example: {
      title: '출력 예시',
      shown: 'lo               UNKNOWN        127.0.0.1/8 ::1/128\nens160           UP             172.16.89.128/24 fe80::20c:29ff:fe8f:fd2d/64',
      output: '[jin@localhost ~]$ ip -br addr\nlo               UNKNOWN        127.0.0.1/8 ::1/128\nens160           UP             172.16.89.128/24 fe80::20c:29ff:fe8f:fd2d/64',
      note: '아래 값(ens160, 172.16.89.128)은 예시다. 예시와 같은 값이 나와도 된다. 확인 질문에는 지금 내 VM의 출력에서 읽은 장치 이름과 주소를 적는다.',
    },
    readingLead: '한 줄이 네트워크 장치 하나다. 이 장치를 인터페이스라고 한다. 인터페이스는 컴퓨터가 네트워크에 연결되는 통로다. 첫 칸은 장치 이름, 둘째 칸은 상태, 그 뒤는 그 장치에 붙은 주소다.',
    reading: [
      'lo는 컴퓨터가 자기 자신과 통신할 때 쓰는 가상 장치다. 상태가 UNKNOWN으로 나오는 것이 정상이다. 점검 대상이 아니다.',
      'ens160은 VMware가 VM에 만들어 준 네트워크 장치다. 환경에 따라 ens33, eth0처럼 다른 이름일 수 있다.',
      'UP은 장치가 켜져 있다는 뜻이다.',
      '172.16.89.128/24는 이 VM의 IPv4 주소다. 슬래시(/) 앞이 주소이고, 뒤의 24는 같은 네트워크를 구분하는 접두사 길이다. 자세한 뜻은 1단계에서 다룬다.',
      'fe80::로 시작하는 값은 IPv6 주소다. 지금은 IPv4 주소만 확인한다.',
    ],
    fixes: [
      ['nonet', 'lo 외에 장치가 있는지, 상태가 UP인지, 같은 줄에 IPv4 주소가 있는지 차례로 본다. 주소가 없으면 VMware의 VM → Settings → Network Adapter에서 Connected와 Connect at power on을 확인한 뒤 VM 터미널에서 ip -br addr를 다시 실행한다. 여전히 lo만 보이면 확인 질문의 ‘lo 말고 다른 줄이 없거나…’에 표시한다. 다른 장치가 보이면 sudo nmcli device connect 장치이름에서 장치이름을 그 줄의 실제 이름으로 바꿔 실행하고 ip -br addr로 주소를 다시 읽는다.'],
    ],
    askLead: '확인 질문: lo가 아닌 장치의 이름과 IPv4 주소(슬래시 앞부분)는 무엇인가? 이 주소는 0-4와 1단계에서 계속 쓰므로 적어 둔다.',
    ask: [
      { key: 'setup.device', type: 'text', label: 'lo가 아닌 장치의 이름', placeholder: '장치 이름', rule: 'br.device' },
      { key: 'setup.ipv4', type: 'text', label: '그 장치의 IPv4 주소(슬래시 앞부분)', placeholder: 'IPv4 주소', rule: 'br.ipv4' },
      { key: 'setup.nonet', type: 'check', label: 'lo 말고 다른 줄이 없거나, 장치가 DOWN이거나, IPv4 주소가 없다' },
    ],
    expect: 'ip-br-addr',
    pasteLabel: 'VM 터미널 출력 (선택)',
    check(ctx) {
      const res = ctx.result;
      const dev = ans(ctx, 'setup.device');
      if (res) {
        if (res.status === 'fail') return { state: 'problem', fix: 'nonet', why: res.message };
        if (res.status !== 'ok') return unreadable(res);
        const usable = res.values.usable;
        const u = usable.find(x => x.name === dev) || (usable.length === 1 ? usable[0] : null);
        if (!u) return { state: 'ready', why: 'IPv4 주소가 붙은 장치가 ' + usable.length + '개다(' + usable.map(x => x.name).join(', ') + '). 확인 질문에 점검할 장치 이름을 적으면 그 장치를 내 환경 정보에 저장한다.' };
        return { state: 'ready', why: u.name + ' 장치가 켜져 있고(UP) IPv4 주소 ' + u.ipv4[0] + '가 붙어 있다.', save: { device: u.name, ipv4: u.ipv4[0], prefix: u.prefix[0], interfaces: usable.map(x => x.name) } };
      }
      if (ans(ctx, 'setup.nonet')) return { state: 'problem', fix: 'nonet', why: 'lo 말고 쓸 수 있는 장치나 IPv4 주소가 없다.' };
      const raw = ans(ctx, 'setup.ipv4');
      if (!dev && !raw) return { state: 'blank' };
      const ip = raw.replace(/\/\d+$/, '');
      const prefix = /\/(\d+)$/.test(raw) ? +/\/(\d+)$/.exec(raw)[1] : null;
      if (!dev || !raw) return { state: 'unknown', why: '장치 이름과 IPv4 주소를 모두 적어야 판정할 수 있다.' };
      if (dev === 'lo') return { state: 'unknown', why: 'lo는 점검 대상이 아니다. lo가 아닌 장치의 이름을 적는다.' };
      if (!isV4(ip)) return { state: 'unknown', why: '"' + raw + '"은(는) IPv4 주소 모양(점으로 나뉜 숫자 네 덩어리)이 아니다. 슬래시 앞부분을 그대로 적는다.' };
      if (/^127\./.test(ip)) return { state: 'unknown', why: '127.로 시작하는 주소는 lo의 주소다. lo가 아닌 장치의 주소를 적는다.' };
      return { state: 'ready', why: dev + ' 장치에 IPv4 주소 ' + ip + '가 있다고 답했다.', save: { device: dev, ipv4: ip, prefix } };
    },
  };

  const PING_COUNTS = ['4번', '3번', '2번', '1번', '0번 (응답 없음)', 'Network is unreachable가 나왔다'];
  CARDS['setup-ping-ip'] = {
    setup: true,
    no: '0-2 (2)',
    title: '인터넷에 닿는가? — ping -c 4 8.8.8.8',
    question: '인터넷에 닿는가?',
    why: [
      '0-3에서 실습 도구를 인터넷에서 내려받으므로 VM이 인터넷에 닿아야 한다. 닿지 않으면 0-3의 설치가 실패한다.',
      '이름(google.com) 대신 IP 주소(8.8.8.8)로 먼저 확인하는 것은 이름 조회 문제와 연결 문제를 나눠 보기 위해서다. IP로 보내면 이름 조회를 거치지 않으므로, 답을 받지 못해도 다른 인터넷 서비스에 닿는지는 이 결과만으로 알 수 없다.',
    ],
    terms: {
      parts: [
        ['DNS 서버', '도메인 이름을 IP 주소로 바꿔 주는 서버다. 시작하기 페이지의 \'네트워크 기초 지도\' 참고.'],
      ],
      ends: [
        ['통계 줄', '보내기를 마친 뒤 --- 8.8.8.8 ping statistics --- 아래에 나오는 요약 줄이다. 몇 번 보내고 몇 번 받았는지, 응답을 잃은 비율이 얼마인지를 한 줄로 보여준다.'],
      ],
      reading: [
        ['ms', '밀리초다. 1000 ms가 1초다. time=51.1 ms는 보내고 받기까지 0.0511초가 걸렸다는 뜻이다.'],
        ['packet loss', '보낸 요청 가운데 응답을 받지 못한 비율이다. 0%면 모두 응답을 받았고, 100%면 하나도 받지 못했다.'],
        ['ttl', 'ttl은 패킷이 거칠 수 있는 장비 수의 한도다. 장비를 하나 지날 때마다 1씩 줄고, 0이 되면 버려진다. 응답 줄의 ttl은 그 응답이 도착했을 때 남아 있던 값이며, 0단계에서는 읽지 않는다.'],
      ],
    },
    place: SETUP_NET_PLACE,
    command: () => 'ping -c 4 8.8.8.8',
    lead: '(1)의 결과를 확인했으면 같은 터미널에서 아래 명령을 입력하고 Enter를 누른다.',
    parts: [
      ['ping', '상대 장비에 \'응답해 달라\'는 짧은 확인 메시지를 보내고 답이 돌아오는지 본다. 이 확인 메시지를 ICMP 요청이라고 한다.'],
      ['-c 4', 'count(횟수)의 c다. 네 번만 보내고 끝내라는 뜻이다. 이 옵션이 없으면 리눅스의 ping은 멈추지 않고 계속 보낸다. 그때는 Ctrl + C를 눌러 멈춘다.'],
      ['8.8.8.8', '구글이 운영하는 공개 DNS 서버의 IP 주소다. 늘 켜져 있고 ping에 응답하는 잘 알려진 주소라서 인터넷 연결을 확인할 때 자주 쓴다.'],
    ],
    values: () => '바꿀 값이 없다. 그대로 입력한다.',
    ends: '1초에 한 번씩 네 번 보낸 뒤 통계 줄을 출력하고 끝난다. 네 번째 요청 뒤에도 답을 기다릴 수 있다. 통계나 오류 메시지가 나오고 프롬프트가 돌아올 때까지 기다린다.',
    example: {
      title: '출력 예시',
      shown: 'PING 8.8.8.8 (8.8.8.8) 56(84) bytes of data.\n64 bytes from 8.8.8.8: icmp_seq=1 ttl=128 time=51.1 ms\n64 bytes from 8.8.8.8: icmp_seq=2 ttl=128 time=1215 ms\n64 bytes from 8.8.8.8: icmp_seq=3 ttl=128 time=391 ms\n64 bytes from 8.8.8.8: icmp_seq=4 ttl=128 time=160 ms\n\n--- 8.8.8.8 ping statistics ---\n4 packets transmitted, 4 received, 0% packet loss, time 3053ms',
      note: '아래 출력은 예시다. 내 VM의 출력과 다를 수 있다.',
    },
    reading: [
      '64 bytes from 8.8.8.8 로 시작하는 줄 하나가 응답 하나다. icmp_seq는 몇 번째 요청에 대한 응답인지를, time은 요청을 보내고 응답을 받기까지 걸린 시간(왕복 시간)을 나타낸다.',
      '통계 줄의 4 packets transmitted, 4 received는 네 번 보내 네 번 받았다는 뜻이다. 0% packet loss는 응답을 받지 못한 요청이 없다는 뜻이다.',
      'time 값이 줄마다 크게 달라도 응답이 왔다면 연결은 된 것이다. 시간은 Windows PC의 인터넷 상태에 따라 달라진다.',
    ],
    fixes: [
      ['loss', '100% packet loss는 보낸 요청에 대한 답을 하나도 받지 못했다는 뜻이다. Network is unreachable은 목적지로 보낼 경로가 없다는 오류다. 확인 질문에서 내 출력에 해당하는 항목을 고른다.'],
      ['some', '4 packets transmitted, 3 received라면 네 번 보내 세 번 답을 받았다. 같은 현상이 반복되는지 보려면 같은 명령을 다시 실행한다.'],
    ],
    ask: [
      { key: 'setup.ping.count', type: 'choice', label: '확인 질문: 네 번 중 몇 번 응답을 받았는가?', choices: PING_COUNTS, rule: 'setup.ping.count' },
    ],
    expect: 'ping',
    pasteLabel: 'VM 터미널 출력 (선택)',
    check(ctx) {
      const res = ctx.result;
      if (res) {
        if (res.status === 'ok') {
          return res.outcome === 'all'
            ? { state: 'ready', why: res.message }
            : { state: 'ready', fix: 'some', why: res.message };
        }
        if (res.status === 'fail' && (res.outcome === 'none' || res.outcome === 'network-unreachable')) return { state: 'problem', fix: 'loss', why: res.message };
        if (res.status === 'fail') return { state: 'unknown', why: res.message };
        return unreadable(res);
      }
      const a = ans(ctx, 'setup.ping.count');
      if (!a) return { state: 'blank' };
      if (a === '4번') return { state: 'ready', why: '네 번 보내 네 번 응답을 받았다.' };
      if (/^[123]번$/.test(a)) return { state: 'ready', fix: 'some', why: '네 번 중 ' + a + ' 응답을 받았다.' };
      return { state: 'problem', fix: 'loss', why: a === PING_COUNTS[5] ? 'Network is unreachable가 나왔다.' : '응답을 하나도 받지 못했다.' };
    },
  };

  CARDS['setup-ping-name'] = {
    setup: true,
    no: '0-2 (3)',
    title: '도메인 이름을 IP 주소로 바꿀 수 있는가? — ping -c 4 google.com',
    question: '도메인 이름을 IP 주소로 바꿀 수 있는가?',
    why: '0-3의 설치 도구(dnf)도 패키지 저장소에 이름으로 접속한다. 패키지 저장소는 설치할 프로그램을 모아 두고 내려받게 해 주는 서버다. 그래서 인터넷에 닿더라도 이름 조회가 되지 않으면 0-3의 설치가 실패한다.',
    terms: {
      question: [
        ['도메인 이름', 'google.com처럼 사람이 기억하기 쉽게 IP 주소에 붙인 이름이다. 시작하기 페이지의 \'DNS\' 참고.'],
      ],
    },
    place: SETUP_NET_PLACE,
    command: () => 'ping -c 4 google.com',
    lead: '(2)의 결과를 확인했으면 같은 터미널에서 아래 명령을 입력하고 Enter를 누른다.',
    parts: [
      ['google.com', '이번에는 IP 주소 대신 도메인 이름을 넣는다. 컴퓨터는 이름만으로는 통신할 수 없다. 먼저 DNS 서버에 \'google.com의 IP 주소가 무엇인가\'를 묻고, 답으로 받은 IP로 ping을 보낸다. 이름을 IP로 바꾸는 이 과정을 이름 조회(DNS 조회)라고 한다.'],
    ],
    values: () => '바꿀 값이 없다. 그대로 입력한다.',
    ends: '(2)와 같다.',
    example: {
      title: '출력 예시',
      shown: 'PING google.com (142.250.23.138) 56(84) bytes of data.\n64 bytes from zj-in-f138.1e100.net (142.250.23.138): icmp_seq=1 ttl=128 time=135 ms\n(응답 줄 3개 더)\n\n--- google.com ping statistics ---\n4 packets transmitted, 4 received, 0% packet loss, time 3004ms',
      output: '[jin@localhost ~]$ ping -c 4 google.com\nPING google.com (142.250.23.138) 56(84) bytes of data.\n64 bytes from zj-in-f138.1e100.net (142.250.23.138): icmp_seq=1 ttl=128 time=135 ms\n64 bytes from zj-in-f138.1e100.net (142.250.23.138): icmp_seq=2 ttl=128 time=43.3 ms\n64 bytes from zj-in-f138.1e100.net (142.250.23.138): icmp_seq=3 ttl=128 time=42.5 ms\n64 bytes from zj-in-f138.1e100.net (142.250.23.138): icmp_seq=4 ttl=128 time=50.8 ms\n\n--- google.com ping statistics ---\n4 packets transmitted, 4 received, 0% packet loss, time 3004ms',
      note: '아래 값(142.250.23.138)은 예시다. 조회되는 IP는 위치와 시간에 따라 달라질 수 있다.',
    },
    reading: [
      '첫 줄 괄호 안의 142.250.23.138이 이름 조회로 얻은 IP다. 이 줄이 나왔다면 이름 조회는 성공한 것이다. 조회되는 IP는 위치와 시간에 따라 달라질 수 있다. 통계가 0 received여도 첫 줄에 목적지 주소가 있으면 그 주소를 확인 질문에 적는다.',
      '응답 줄의 zj-in-f138.1e100.net은 그 IP에 붙은 이름이다. 1e100.net은 구글이 자기 서버에 쓰는 도메인이다.',
    ],
    // 원고의 '(2)와 (3)을 함께 읽기'. 페이지 끝에서 (2)·(3)의 판정으로 맞는 줄을 고른다.
    fixes: [
      ['both-ok', '(2)에서 8.8.8.8의 응답을 받았고 (3)의 첫 줄에 google.com의 주소가 나왔다면, 숫자 주소로 보낸 ping과 이름 조회를 각각 확인한 것이다.'],
      ['dns', '(2)는 성공했는데 (3)에서 Name or service not known 또는 Temporary failure in name resolution이 나왔다: 인터넷에는 닿지만 이름을 IP로 바꾸지 못한다. 문제는 DNS 쪽이다.'],
      ['both-fail', '둘 다 실패했다: 이름 조회를 보기 전에 인터넷 연결부터 확인한다.'],
    ],
    fixesTitle: '(2)와 (3)을 함께 읽기',
    fixesOutro: '이처럼 IP로 한 번, 이름으로 한 번 확인하면 문제가 연결 자체에 있는지 이름 조회에 있는지 나눠서 볼 수 있다.',
    ask: [
      { key: 'setup.dns.ip', type: 'text', label: '확인 질문: google.com은 어떤 IP로 조회되었는가?', placeholder: 'IP 주소', rule: 'setup.dns.ip' },
      { key: 'setup.dns.fail', type: 'check', label: 'IP 대신 Name or service not known 또는 Temporary failure in name resolution이 나왔다' },
    ],
    expect: 'ping',
    pasteLabel: 'VM 터미널 출력 (선택)',
    check(ctx) {
      const res = ctx.result;
      const pingIp = ctx.others && ctx.others['setup-ping-ip'];
      const failFix = pingIp && pingIp.state === 'problem' ? 'both-fail' : 'dns';
      if (res) {
        if (res.outcome === 'resolve-fail') return { state: 'problem', fix: failFix, why: res.message };
        if (res.values && res.values.targetIp && (res.status === 'ok' || res.status === 'fail')) {
          return { state: 'ready', fix: pingIp && pingIp.state === 'ready' ? 'both-ok' : null, why: 'google.com을 ' + res.values.targetIp + '로 조회했다. 이름 조회는 성공했다.' + (res.status === 'fail' ? ' 다만 ping 응답은 받지 못했다. ' + res.message : '') };
        }
        return unreadable(res);
      }
      if (ans(ctx, 'setup.dns.fail')) return { state: 'problem', fix: failFix, why: '이름 조회에 실패했다는 메시지가 나왔다.' };
      const ip = ans(ctx, 'setup.dns.ip');
      if (!ip) return { state: 'blank' };
      if (!isV4(ip) && !/:/.test(ip)) return { state: 'unknown', why: '"' + ip + '"은(는) IP 주소 모양이 아니다. 첫 줄 괄호 안의 값을 적는다.' };
      return { state: 'ready', fix: pingIp && pingIp.state === 'ready' ? 'both-ok' : null, why: 'google.com을 ' + ip + '로 조회했다고 답했다. 이름 조회는 성공했다.' };
    },
  };

  // ----- 0-3 -----
  const SETUP_PKGS = ['bind-utils', 'traceroute', 'nmap-ncat'];
  const DNF_ENDS = ['Complete!', 'Nothing to do.', 'Sorry, try again.', 'jin is not in the sudoers file', 'Failed to download metadata 또는 Cannot download repomd.xml', 'Unable to find a match'];
  const DNF_END_FIX = { 'Complete!': null, 'Nothing to do.': 'nothing', 'Sorry, try again.': 'pw', 'jin is not in the sudoers file': 'sudoers', 'Failed to download metadata 또는 Cannot download repomd.xml': 'repo', 'Unable to find a match': 'match' };
  const DNF_OUTCOME_FIX = { 'wrong-password': 'pw', 'not-sudoer': 'sudoers', repo: 'repo', 'no-match': 'match' };
  CARDS['setup-dnf'] = {
    setup: true,
    no: '0-3',
    title: '실습 도구가 설치되어 있는가? — sudo dnf install',
    question: '1단계에서 쓸 nslookup, traceroute, nc 명령이 준비되어 있는가?',
    why: '최소 설치된 리눅스에는 nslookup, traceroute, nc가 들어 있지 않을 수 있다. 없으면 1단계의 nslookup(1-5), nc(1-8), traceroute(1-10)에서 command not found가 나와 실습을 할 수 없다. 그래서 1단계에 들어가기 전에 한 번에 설치해 둔다.',
    terms: {
      parts: [
        ['관리자 권한과 root', 'root는 리눅스의 관리자 계정 이름으로, 시스템의 모든 것을 바꿀 수 있다. 일반 계정은 sudo를 붙여 그 명령 하나만 관리자 권한으로 실행한다. 0-1의 루트 디렉터리(맨 앞의 /)와는 다른 것이다.'],
      ],
      ends: [
        ['Complete!와 Nothing to do.', 'Complete!는 명령이 정상적으로 끝났다는 뜻이다. 새로 설치한 패키지는 Installed: 아래에서, 이미 설치되어 있던 패키지는 is already installed. 줄에서 이름을 읽는다. Nothing to do.는 이번에 설치할 것이 없다는 뜻이다.'],
      ],
      reading: [
        ['패키지 저장소(repository)', '설치할 수 있는 패키지를 모아 두고 내려받게 해 주는 인터넷의 서버다. 줄 맨 앞의 CentOS Stream 10 - BaseOS가 저장소 이름이고, 표의 Repository 칸은 그 패키지를 받아 올 저장소다.'],
        ['패키지 이름 뒤의 값', '9.18.33-31.el10.x86_64 같은 부분은 버전과 대상 시스템이다. el10은 RHEL 10 계열용, x86_64는 64비트 PC용이라는 뜻이다.'],
      ],
      fixes: [
        ['sudoers', '어느 계정이나 그룹이 어떤 명령을 관리자 권한으로 실행할 수 있는지 정하는 설정이다.'],
      ],
    },
    place: 'vm-console',
    command: () => 'sudo dnf install -y bind-utils traceroute nmap-ncat',
    lead: 'VMware 화면 안의 VM 터미널에서 아래 명령을 입력하고 Enter를 누른다.',
    parts: [
      ['sudo', '뒤에 오는 명령을 관리자 권한으로 실행한다. 프로그램 설치처럼 시스템을 바꾸는 작업에는 관리자 권한이 필요하다. 조금 전에 같은 터미널에서 sudo를 썼다면 비밀번호를 다시 묻지 않을 수 있다. [sudo] password for jin: 같은 줄이 나올 때만 내 VM 계정 비밀번호를 입력한다. 입력하는 동안 화면에 아무것도 표시되지 않는데, 정상이다. 다 입력하고 Enter를 누른다.'],
      ['dnf', 'CentOS Stream과 Rocky Linux에서 프로그램을 설치·삭제·업데이트하는 도구다. 설치 단위는 패키지라고 부른다. 패키지는 프로그램과 그 설정 파일을 하나로 묶은 것이다.'],
      ['install', '설치하라는 뜻이다.'],
      ['-y', '설치 도중 \'진행할까요?\'라고 묻는 질문에 자동으로 yes라고 답한다.'],
      ['bind-utils', 'nslookup 명령이 들어 있는 패키지다. 이처럼 패키지 이름과 명령 이름이 다를 수 있다.'],
      ['traceroute', 'traceroute 명령이 들어 있는 패키지다.'],
      ['nmap-ncat', 'nc 명령이 들어 있는 패키지다.'],
    ],
    values: () => '바꿀 값이 없다. 그대로 입력한다.',
    ends: '마지막에 Complete! 또는 Nothing to do. 가 나오고 프롬프트가 돌아오면 끝난 것이다. 인터넷 속도에 따라 수십 초 걸릴 수 있다.',
    example: {
      output: '[jin@localhost ~]$ sudo dnf install -y bind-utils traceroute nmap-ncat\n[sudo] password for jin: \nCentOS Stream 10 - BaseOS                       666 kB/s | 2.3 MB     00:03\nPackage bind-utils-32:9.18.33-31.el10.x86_64 is already installed.\nPackage nmap-ncat-4:7.92-5.el10.x86_64 is already installed.\nDependencies resolved.\n================================================================================\n Package            Architecture    Version                  Repository    Size\n================================================================================\nInstalling:\n traceroute         x86_64          3:2.1.6-3.el10           baseos        60 k\n\nTransaction Summary\n================================================================================\nInstall  1 Package\n\nImporting GPG key 0x8483C65D:\nKey imported successfully\n\nInstalled:\n  traceroute-3:2.1.6-3.el10.x86_64\n\nComplete!',
      note: '아래 출력은 예시다. 내 VM에서는 이미 설치된 패키지가 다를 수 있다.',
    },
    readingTitle: '출력 읽기 (실제 출력에서 중요한 줄만 골랐다)',
    readingLines: [
      ['CentOS Stream 10 - BaseOS   666 kB/s | 2.3 MB  00:03', '설치할 수 있는 패키지 목록(저장소 정보)을 내려받는 중이다.'],
      ['Package bind-utils-32:9.18.33-31.el10.x86_64 is already installed.', '이미 설치되어 있어서 건너뛴다.'],
      ['Installing: 아래의 traceroute', '새로 설치할 패키지다.'],
      ['Importing GPG key ... Key imported successfully', '패키지가 공식 배포처에서 온 것이 맞는지 확인하는 서명 키를 처음 등록하는 과정이다. 처음 설치할 때 한 번 나오는 정상 메시지다.'],
      ['Complete!', '명령이 정상적으로 끝났다. 이번에 설치된 이름은 위의 Installed: 아래에 있다.'],
    ],
    fixes: [
      ['nothing', 'Nothing to do.: 세 패키지가 모두 이미 설치되어 있다. 그대로 진행한다.'],
      ['pw', 'Sorry, try again.: 비밀번호가 틀렸다. 다시 입력한다.'],
      ['sudoers', 'jin is not in the sudoers file: 이 계정에 관리자 권한이 없다. 관리자 권한이 있는 계정이나 root로 로그인해 설치한다.'],
      ['repo', 'Failed to download metadata 또는 Cannot download repomd.xml: 패키지 저장소에 접속하지 못했다. 0-2의 인터넷 연결과 이름 조회를 다시 확인한다. 지원이 끝난 버전(0-1 참고)에서도 이 오류가 난다.'],
      ['match', 'Unable to find a match: 패키지 이름의 철자를 확인한다.'],
    ],
    askLead: '확인 질문: 세 패키지 가운데 새로 설치된 것과 이미 설치되어 있던 것은 각각 무엇인가?',
    ask: SETUP_PKGS.map(p => ({ key: 'setup.pkg.' + p, type: 'choice', label: p, choices: ['새로 설치됨', '이미 설치되어 있었음'], rule: 'setup.pkg' }))
      .concat([{ key: 'setup.dnf.end', type: 'choice', label: '마지막에 나온 줄(또는 오류)은 무엇인가?', choices: DNF_ENDS }]),
    expect: 'dnf',
    pasteLabel: 'VM 터미널 출력 (선택)',
    check(ctx) {
      const res = ctx.result;
      if (res) {
        if (res.status === 'ok') return { state: 'ready', fix: res.outcome === 'nothing' ? 'nothing' : null, why: res.message };
        if (res.status === 'fail') return { state: 'problem', fix: DNF_OUTCOME_FIX[res.outcome] || null, why: res.message };
        return unreadable(res);
      }
      const end = ans(ctx, 'setup.dnf.end');
      if (!end) {
        return SETUP_PKGS.some(p => ans(ctx, 'setup.pkg.' + p)) ? { state: 'unknown', why: '마지막에 나온 줄을 골라야 설치가 끝났는지 판정할 수 있다.' } : { state: 'blank' };
      }
      if (end === 'Complete!') return { state: 'ready', why: 'Complete!가 나왔다. 설치가 끝났다.' };
      if (end === 'Nothing to do.') return { state: 'ready', fix: 'nothing', why: 'Nothing to do.가 나왔다.' };
      return { state: 'problem', fix: DNF_END_FIX[end], why: end + '가 나왔다.' };
    },
  };

  // ----- 0-4 -----
  const SSH_RESULTS = ['프롬프트가 jin@localhost:~$ 같은 리눅스 프롬프트로 바뀌었다', 'Connection timed out', 'Connection refused', 'Permission denied, please try again.', "'ssh' 용어가 ... 인식되지 않습니다", 'Are you sure you want to continue connecting (yes/no/[fingerprint])? 에서 멈춰 있다'];
  const SSH_RESULT_FIX = { 1: 'timeout', 2: 'refused', 3: 'denied', 4: 'nossh' };
  const SSH_OUTCOME_FIX = { timeout: 'timeout', refused: 'refused', denied: 'denied' };
  const sshTarget = env => (env.user || '계정이름') + '@' + (env.ipv4 || 'VM주소');
  CARDS['setup-ssh'] = {
    setup: true,
    no: '0-4',
    title: '내 Windows PC에서 VM에 접속할 수 있는가? — ssh',
    question: 'Windows PC에서 VM에 원격으로 접속해 명령을 실행할 수 있는가?',
    why: ['왜 필요한가: VMware 화면 안의 터미널은 Windows와 복사·붙여넣기가 되지 않을 수 있다. Windows의 PowerShell에서 SSH로 VM에 접속하면 명령은 VM에서 실행되고 출력은 PowerShell 창에 나타난다. 그래서 평소처럼 복사할 수 있다. 1단계부터는 이 방법으로 실습한다.',
      'SSH 접속이 안 되면 이 창에서 VM의 출력을 복사할 수 없다. 그래도 Windows PowerShell에서 1-9의 Test-NetConnection을 실행할 수 있다. 이 명령은 로그인하기 전에 Windows에서 VM의 22번 포트까지 연결되는지 검사한다.'],
    terms: {
      question: [
        ['원격 접속', '내 컴퓨터에 앉은 채로 네트워크를 거쳐 다른 컴퓨터에 들어가 명령을 실행하는 것이다. 이 실습에서는 Windows PC에서 VM으로 원격 접속한다.'],
      ],
      parts: [
        ['계정', '컴퓨터를 쓰는 사람마다 만든 이름과 비밀번호의 묶음이다. VM에 리눅스를 설치할 때 만든 계정으로 로그인한다.'],
        ['암호화된 연결', '주고받는 내용을 정해진 상대만 풀 수 있는 형태로 바꿔 보내는 연결이다. 중간에서 누가 엿보더라도 비밀번호나 명령 내용을 읽을 수 없다.'],
      ],
      ends: [
        ['fingerprint 질문', 'fingerprint(지문)는 접속할 컴퓨터가 가진 고유한 키를 짧게 줄인 값이다. 처음 접속하면 내 PC가 이 컴퓨터를 아직 모르기 때문에 맞는 상대인지 묻는다. yes를 입력하면 이 지문을 내 PC에 기억해 두고, 나중에 같은 주소에서 다른 지문이 나오면 경고한다.'],
      ],
      fixes: [
        ['systemctl enable --now', 'systemctl은 서비스(뒤에서 계속 돌아가는 프로그램)를 켜고 끄는 명령이다. enable --now는 지금 바로 켜고, 다음에 VM을 켤 때도 자동으로 켜라는 뜻이다.'],
      ],
    },
    place: 'win-ps',
    command: env => 'ssh ' + sshTarget(env),
    needs: env => [env.user ? null : '계정이름', env.ipv4 ? null : 'VM주소'].filter(Boolean),
    lead: 'Windows PC의 PowerShell에서 아래 명령을 입력하고 Enter를 누른다.',
    parts: [
      ['ssh', '다른 컴퓨터에 암호화된 연결로 접속해 명령을 실행하는 프로그램이다. Windows 10과 11에는 기본으로 들어 있다.'],
      ['jin@172.16.89.128', '\'172.16.89.128 컴퓨터에 jin 계정으로 접속한다\'는 뜻이다. @ 앞이 계정, 뒤가 접속할 컴퓨터다.'],
    ],
    values: () => '바꿀 값: jin은 VM에 로그인할 때 쓰는 계정 이름으로 바꾼다. 172.16.89.128은 0-2에서 확인한 내 VM의 IPv4 주소로 바꾼다.',
    editSsh: true,
    endsTitle: '진행 순서',
    endsSteps: [
      '처음 접속할 때 Are you sure you want to continue connecting (yes/no/[fingerprint])?가 나오면 호스트 키를 확인한다. ' + analyzer().sshHostKeyGuide,
      'jin@172.16.89.128\'s password: 가 나오면 VM 계정 비밀번호를 입력한다. 이번에도 화면에는 아무것도 표시되지 않는다.',
      '프롬프트가 PS C:\\...> 에서 jin@localhost:~$ 같은 리눅스 프롬프트로 바뀌면 접속에 성공한 것이다. 창은 PowerShell이지만 지금부터 입력하는 명령은 VM 안에서 실행된다.',
      '접속을 끝낼 때는 exit를 입력한다. 프롬프트가 다시 PS C:\\...> 로 돌아온다. 지금 1단계를 이어 가려면 VM 프롬프트가 보이는 창을 그대로 둔다. 이미 나왔다면 Windows 프롬프트에서 방금 쓴 ssh 명령으로 다시 접속한다.',
    ],
    example: {
      output: 'PS C:\\Users\\user> ssh jin@172.16.89.128\nThe authenticity of host \'172.16.89.128 (172.16.89.128)\' can\'t be established.\nED25519 key fingerprint is SHA256:(예시 지문).\nAre you sure you want to continue connecting (yes/no/[fingerprint])? yes\nWarning: Permanently added \'172.16.89.128\' (ED25519) to the list of known hosts.\njin@172.16.89.128\'s password:\nLast login: Wed Nov 25 17:52:07 2026 from 172.16.89.1\njin@localhost:~$',
      note: '아래 값(jin, 172.16.89.128)은 예시다. 내 계정 이름과 VM 주소는 다르다.',
    },
    reading: [],
    fixes: [
      ['timeout', 'Connection timed out: 정해진 시간 안에 VM에서 아무 응답도 받지 못했다. IP 주소를 잘못 입력했거나 VM이 꺼져 있을 수 있다. 0-2에서 확인한 주소와 VM 상태를 다시 확인한다.'],
      ['refused', 'Connection refused는 지정한 주소와 포트로 연결을 시도해 거절 응답을 받았다는 뜻이다. 먼저 VM 주소를 확인한다. VMware 화면 안의 VM 터미널에서 systemctl status sshd를 실행해 SSH 서비스를 확인하고, 꺼져 있으면 sudo systemctl enable --now sshd로 켠 뒤 다시 접속한다.'],
      ['denied', 'Permission denied가 나오면 SSH 서버까지 연결되어 로그인 인증 단계에 도달한 것이다. 이 줄만으로 어느 자격 증명이 잘못됐는지는 알 수 없다. 내 PC의 ssh 명령에서 @ 앞의 계정 이름을 확인한다. 마지막 줄이 Permission denied (publickey)라면 해당 계정에 등록한 공개 키와 내 PC에서 사용한 키가 짝을 이루는지 확인한다.'],
      ['nossh', '\'ssh\' 용어가 ... 인식되지 않습니다: Windows에 SSH 프로그램이 없다. Windows 설정의 \'선택적 기능\'에서 OpenSSH 클라이언트를 추가한다.'],
    ],
    fixesOutro: 'Connection timed out(응답 없음)과 Connection refused(거절 응답)의 차이는 1단계의 nc 실습에서 다시 다룬다.',
    ask: [
      { key: 'setup.ssh.result', type: 'choice', label: '접속 결과는 어떻게 나왔는가?', choices: SSH_RESULTS },
      { key: 'setup.ssh.who', type: 'choice', label: '확인 질문: 접속에 성공한 상태에서 ip -br addr를 실행하면 누구의 주소가 나오는가?', choices: ['Windows PC의 주소', 'VM의 주소'], rule: 'setup.ssh.who', fixed: true },
    ],
    expect: 'ssh',
    pasteLabel: 'PowerShell 출력 (선택)',
    check(ctx) {
      const res = ctx.result;
      if (res) {
        if (res.status === 'ok') return { state: 'ready', why: res.message };
        if (res.status === 'notfound' && res.kind === 'ssh') return { state: 'problem', fix: 'nossh', why: res.message };
        if (res.status === 'fail') return { state: 'problem', fix: SSH_OUTCOME_FIX[res.outcome] || null, why: res.message };
        if (res.outcome === 'host-question') return { state: 'unknown', why: res.message };
        return unreadable(res);
      }
      const a = ans(ctx, 'setup.ssh.result');
      if (!a) return { state: 'blank' };
      const i = SSH_RESULTS.indexOf(a);
      if (i === 0) return { state: 'ready', why: '리눅스 프롬프트로 바뀌었다. 접속에 성공했다.' };
      if (i === 5) return { state: 'unknown', why: analyzer().sshHostKeyGuide };
      return { state: 'problem', fix: SSH_RESULT_FIX[i], why: a + '가 나왔다.' };
    },
  };

  // ===== 채점 규칙 =====
  // 각 규칙은 (분석 결과, ctx) → { accept, show, lines, explain, type } 또는 { skip } 를 돌려준다.
  // ctx.answers: 학습자의 답(문제 key → 값), ctx.env: 지금 카드가 쓰는 환경 정보(실제 또는 예시)
  const ifaceLines = (res, names) => res.values.interfaces.filter(i => names.indexOf(i.name) >= 0).map(i => i.line);

  // ip addr 출력에서 어느 장치를 볼지 정한다 (분석 결과의 값만 사용)
  function addrTarget(res, env) {
    const v = res.values;
    if (v.target) return { iface: v.target };
    const byEnv = env.device && v.interfaces.find(i => i.name === env.device);
    if (byEnv) return { iface: byEnv };
    const nonLo = v.interfaces.filter(i => !i.loopback);
    if (nonLo.length === 1) return { iface: nonLo[0] };
    return { reason: '출력에 장치가 여러 개 있어 어느 장치를 볼지 정할 수 없다. 명령 줄까지 함께 복사하거나 <code>ip addr show dev 장치이름</code>으로 다시 실행한다.' };
  }

  const RULES = {
    'br.device': res => {
      const names = res.values.usable.map(u => u.name);
      return {
        type: 'text',
        accept: names,
        show: names.join(' 또는 '),
        lines: ifaceLines(res, names),
        explain: '각 줄의 첫 칸이 장치 이름이다. lo는 자기 자신과 통신할 때 쓰는 장치라 점검 대상이 아니다.' +
          (names.length > 1 ? ' 이 출력에는 IPv4 주소가 붙은 장치가 ' + names.length + '개라 어느 것을 적어도 정답이다. 채점 뒤에 점검할 장치를 하나 고른다.' : ' 이 출력에서 lo가 아니면서 IPv4 주소가 붙은 장치는 ' + names[0] + ' 하나다.'),
      };
    },
    'br.ipv4': (res, ctx) => {
      const usable = res.values.usable;
      const said = (ctx.answers['br.device'] || '').trim();
      let pick = usable.filter(u => u.name === said);
      const byAnswer = pick.length > 0;
      if (!pick.length) pick = usable;
      const ips = [].concat.apply([], pick.map(u => u.ipv4));
      return {
        type: 'ip',
        accept: ips,
        show: pick.map(u => u.ipv4.join(', ') + (pick.length > 1 ? ' (' + u.name + ')' : '')).join(' 또는 '),
        lines: ifaceLines(res, pick.map(u => u.name)),
        explain: (byAnswer || usable.length === 1 ? pick[0].name + ' 줄에서' : '장치 줄에서') +
          ' 점 네 덩어리로 된 주소가 IPv4 주소다. 슬래시(/) 뒤의 숫자는 접두사 길이라서 답에 넣지 않는다. fe80::처럼 콜론이 섞인 값은 IPv6 주소다.',
      };
    },
    'addr.ipv4': (res, ctx) => {
      const t = addrTarget(res, ctx.env);
      if (!t.iface) return { skip: t.reason };
      const a = t.iface.ipv4;
      if (!a.length) return { skip: t.iface.name + ' 장치에 inet 줄이 없다. IPv4 주소가 붙어 있지 않다.' };
      return {
        type: 'ip',
        accept: a.map(x => x.address),
        show: a.map(x => x.address).join(' 또는 '),
        lines: a.map(x => x.line),
        explain: 'inet으로 시작하는 줄이 IPv4 주소 줄이다. inet 바로 뒤의 값에서 슬래시(/) 앞부분이 ' + t.iface.name + '의 IPv4 주소다. 이 주소는 이 VM 자신의 주소다.',
      };
    },
    'addr.prefix': (res, ctx) => {
      const t = addrTarget(res, ctx.env);
      if (!t.iface) return { skip: t.reason };
      const said = (ctx.answers['addr.ipv4'] || '').trim().replace(/\/\d+$/, '');
      const a = t.iface.ipv4.filter(x => x.address === said);
      const list = a.length ? a : t.iface.ipv4;
      if (!list.length) return { skip: t.iface.name + ' 장치에 inet 줄이 없어 접두사 길이를 읽을 수 없다.' };
      return {
        type: 'prefix',
        accept: list.map(x => String(x.prefix)),
        show: list.map(x => String(x.prefix)).join(' 또는 '),
        lines: list.map(x => x.line),
        explain: 'inet 뒤의 ' + list[0].address + '/' + list[0].prefix + '에서 슬래시 뒤의 ' + list[0].prefix + '가 접두사 길이다. 주소의 앞 ' + list[0].prefix + '비트가 같은 장비끼리 같은 네트워크에 있다는 뜻이다.' +
          (list[0].prefix === 24 ? ' /24라면 앞의 세 덩어리(' + list[0].address.split('.').slice(0, 3).join('.') + ')가 같은 주소들이 같은 네트워크다.' : ''),
      };
    },
    'addr.inet6': (res, ctx) => {
      const t = addrTarget(res, ctx.env);
      if (!t.iface) return { skip: t.reason };
      if (!t.iface.ipv6.length) return { skip: '이 출력에는 inet6 줄이 없어 채점하지 않는다.' };
      return {
        type: 'choice',
        accept: ['IPv6 주소'],
        show: 'IPv6 주소',
        lines: t.iface.ipv6.map(x => x.line),
        explain: 'inet은 IPv4 주소 줄이고, inet6은 IPv6 주소 줄이다. ' + t.iface.ipv6[0].address + '처럼 콜론(:)으로 구분된 값이 IPv6 주소다. fe80::로 시작하는 주소는 같은 네트워크 안에서만 쓰는 링크 로컬 주소다.',
      };
    },
  };

  // ===== 1단계 나머지 명령 (1-3 ~ 1-10) =====
  // 출력 예시(shown)는 samples/의 실제 출력이다. '예시로 연습'의 출력(output)은 같은 형식에 예시 주소(192.168.10.x)를 넣은 것이다.
  EXAMPLE_ENV.gateway = '192.168.10.2';
  const toExample = s => s.replace(/172\.16\.89\./g, '192.168.10.');
  // VMware NAT에서 Windows PC의 VMnet8 주소는 보통 같은 네트워크의 .1이다 (/24일 때만 계산한다)
  const winHost = env => (env.ipv4 && (env.prefix == null || env.prefix === 24) ? env.ipv4.split('.').slice(0, 3).join('.') + '.1' : null);
  const val = (v, hole) => v || hole;
  const COPY_EXTRA = '명령 줄과 프롬프트 줄이 함께 복사되어도 괜찮다. 앱이 알아서 빼고 읽는다.';

  // ----- 1-3 ip route -----
  const SAMPLE_ROUTE = 'default via 172.16.89.2 dev ens160 proto dhcp src 172.16.89.128 metric 100\n172.16.89.0/24 dev ens160 proto kernel scope link src 172.16.89.128 metric 100';
  CARDS['ip-route'] = {
    no: '1-3',
    title: 'ip route — 기본 경로와 게이트웨이 찾기',
    question: '이 VM은 자기 네트워크 밖(예: 인터넷)으로 가는 패킷을 누구에게 넘기는가? 같은 네트워크 안의 장비에는 어떻게 보내는가?',
    why: '인터넷이 안 될 때 확인할 곳은 \'동네 밖으로 나가는 출입문(게이트웨이)이 정해져 있는가\'다. default는 목적지에 맞는 더 구체적인 경로가 없을 때 쓰는 기본 경로다. 여기서 찾은 게이트웨이 주소가 1-4, 1-6, 1-10 명령에 자동으로 채워진다.',
    terms: {
      question: [
        ['패킷', '네트워크로 오가는 데이터를 작게 나눈 묶음이다. 편지 한 통처럼 받는 주소와 보내는 주소가 붙어 있다. 시작하기 페이지 참고.'],
      ],
      parts: [
        ['라우팅과 경로', '라우팅은 패킷을 목적지로 보내기 위해 어느 쪽으로 넘길지 정하는 일이다. 경로는 그 결정을 적어 둔 규칙 한 줄이다. 시작하기 페이지의 \'게이트웨이\' 참고.'],
      ],
      reading: [
        ['DHCP', '장비가 네트워크에 연결되면 주소, 게이트웨이, DNS 서버 같은 설정을 자동으로 나눠 주는 방식이다. 이 실습 환경에서는 VMware의 가상 네트워크가 VM에 이 정보를 나눠 준다.'],
        ['커널', '리눅스 운영체제의 핵심 프로그램이다. 장치를 움직이고, 패킷을 어느 경로로 보낼지도 실제로 정한다.'],
        ['metric', '같은 목적지로 가는 경로가 여럿일 때 쓰는 우선순위 값이다. 작은 값이 먼저 쓰인다.'],
      ],
    },
    place: 'ssh-vm',
    command: () => 'ip route',
    lead: '1-1과 같은 창(SSH로 VM에 접속한 PowerShell 창)에서 <code>ip route</code>를 입력하고 Enter를 누른다.',
    parts: [
      ['ip', '리눅스의 네트워크 설정을 보고 바꾸는 명령이다.'],
      ['route', '라우팅 테이블(routing table)을 보여 달라는 뜻이다. 라우팅 테이블은 "어느 목적지로 가는 패킷을 어느 장치로, 누구에게 넘길지" 적어 둔 표다. 이 표의 한 줄을 경로(route)라고 한다. 뒤에 아무것도 쓰지 않으면 <code>ip route show</code>(경로 목록 보기)와 같다.'],
    ],
    values: () => '바꿀 값이 없다. 그대로 입력한다.',
    ends: '결과를 보여주고 바로 끝난다. 프롬프트가 다시 나타나면 끝난 것이다.',
    copy: {
      from: '명령 바로 아래 첫 번째 경로 줄. <code>default</code>가 없거나 뒤에 있어도 보이는 경로를 모두 포함한다.',
      to: '마지막 경로 줄. 작성자의 VM에서는 <code>172.16.89.0/24 dev ens160 ...</code>로 시작하는 둘째 줄이 마지막이었다. 줄이 더 있으면 모두 복사한다.',
      extra: COPY_EXTRA,
      fail: '<code>RTNETLINK answers: ...</code> 같은 오류 줄이 나오면 그 줄을 복사한다.',
    },
    pasteLabel: '내 Linux 출력',
    expect: 'ip-route',
    example: {
      shown: [{ text: SAMPLE_ROUTE }],
      output: '[jin@localhost ~]$ ip route\n' + toExample(SAMPLE_ROUTE),
      note: '아래 값(192.168.10.2, 192.168.10.0/24)은 예시다. 내 VM의 값과 다르다.',
    },
    reading: [
      '한 줄이 경로 하나다. 줄의 맨 앞은 목적지이고, 그 뒤는 그 목적지로 보내는 방법이다.',
      '<code>default via 172.16.89.2 dev ens160</code>: <code>default</code>는 다른 줄에 맞는 목적지가 없을 때 쓰는 기본 경로다. <code>via</code> 뒤의 172.16.89.2가 패킷을 대신 넘겨받아 전달해 주는 장비, 곧 기본 게이트웨이다. <code>dev ens160</code>은 ens160 장치로 내보낸다는 뜻이다. 8.8.8.8처럼 이 VM의 네트워크 밖으로 가는 패킷은 이 줄을 따른다.',
      '<code>172.16.89.0/24 dev ens160 ... scope link</code>: 172.16.89.0/24 네트워크(172.16.89.0부터 172.16.89.255까지)로 가는 패킷은 <code>via</code> 없이 ens160으로 직접 보낸다는 뜻이다. 같은 네트워크에 있는 장비에는 게이트웨이를 거치지 않는다. <code>scope link</code>는 이 목적지가 장치에 바로 연결된 네트워크 안에 있다는 표시다.',
      '<code>src 172.16.89.128</code>은 이 경로로 보낼 때 출발지로 쓰는 이 VM의 주소다. <code>proto dhcp</code>는 DHCP(주소를 자동으로 나눠 주는 방식)로 받은 정보로 만든 경로, <code>proto kernel</code>은 장치에 주소를 붙일 때 커널(리눅스의 핵심 프로그램)이 자동으로 만든 경로라는 표시다.',
      '목적지에 맞는 줄이 여럿이면 주소 범위가 가장 좁은 경로를 쓴다. 예시의 게이트웨이 172.16.89.2는 172.16.89.0/24에 속하므로 default보다 그 줄이 먼저다. 같은 범위로 가는 경로끼리는 <code>metric</code> 값이 작은 쪽이 우선이다.',
    ],
    questions: [
      { key: 'route.gateway', label: 'default 줄의 via 뒤에 있는 기본 게이트웨이 주소는 무엇인가?', placeholder: 'IPv4 주소' },
      { key: 'route.network', label: 'via 없이 dev로 바로 이어지는 줄의 목적지 네트워크는 무엇인가? (슬래시와 숫자까지)', placeholder: '예: 192.168.10.0/24' },
      { key: 'route.pick', label: '8.8.8.8로 가는 패킷은 어느 줄을 따르는가?', choices: ['default 줄 (게이트웨이를 거친다)', 'via 없는 네트워크 줄 (직접 보낸다)'] },
    ],
    fixes: [
      ['nodefault', '<code>default</code> 줄이 없으면 먼저 경로 표 전체를 복사했는지 본다. 기본 경로가 없어도 특정 목적지로 가는 경로가 따로 있을 수 있다. 1-4에서 <code>ip route get 8.8.8.8</code>로 그 주소에 쓸 경로를 확인한다.'],
      ['multi', '<code>default</code> 줄이 두 개 이상이다: <code>metric</code> 값이 작은 줄을 먼저 쓴다. 이 앱도 metric이 가장 작은 줄의 게이트웨이를 정답으로 본다.'],
    ],
    fixFor: res => (res.kind === 'ip-route' && !res.values.gateway && res.status === 'partial' ? 'nodefault' : res.values.defaults && res.values.defaults.length > 1 ? 'multi' : null),
    after: 'save-gateway',
    next: 'route-get',
  };
  // 주소가 네트워크(CIDR) 안에 있는가 (IPv4만)
  const v4num = a => a.split('.').reduce((n, x) => n * 256 + (+x), 0);
  const inNet = (ip, net) => {
    const m = /^([\d.]+)\/(\d+)$/.exec(net || '');
    if (!m || !isV4(ip) || !isV4(m[1])) return false;
    const bits = +m[2], size = Math.pow(2, 32 - bits);
    return Math.floor(v4num(ip) / size) === Math.floor(v4num(m[1]) / size);
  };
  RULES['route.gateway'] = res => {
    if (!res.values.gateway) return { skip: '이 출력에는 via가 있는 default 줄이 없어 채점하지 않는다.' };
    return {
      type: 'ip', accept: [res.values.gateway], show: res.values.gateway, lines: res.evidence.gateway || [],
      explain: 'default 줄의 via 뒤 주소가 기본 게이트웨이다. 이 VM은 자기 네트워크 밖으로 가는 패킷을 모두 ' + res.values.gateway + '에 넘긴다. 이 주소를 내 환경 정보에 저장해 다음 명령에 채운다.',
    };
  };
  RULES['route.network'] = res => {
    const nets = res.values.connected.map(x => x.network);
    if (!nets.length) return { skip: '이 출력에는 via 없는 네트워크 줄이 없어 채점하지 않는다.' };
    return {
      type: 'text', accept: nets.concat(nets.map(n => n.split('/')[0])), show: nets.join(' 또는 '),
      lines: nets.map(n => (res.evidence['route:' + n] || [])[0]).filter(Boolean),
      explain: nets[0] + ' 줄에는 via가 없다. 이 네트워크 안의 장비에는 게이트웨이를 거치지 않고 ' + res.values.connected[0].dev + ' 장치로 직접 보낸다는 뜻이다. 이 VM의 주소도 이 네트워크 안에 있다.',
    };
  };
  RULES['route.pick'] = res => {
    const direct = res.values.connected.find(x => inNet('8.8.8.8', x.network));
    if (!direct && !res.values.gateway) return { skip: '8.8.8.8에 맞는 줄이 없어 채점하지 않는다.' };
    const show = direct ? 'via 없는 네트워크 줄 (직접 보낸다)' : 'default 줄 (게이트웨이를 거친다)';
    return {
      type: 'choice', accept: [show], show,
      lines: direct ? res.evidence['route:' + direct.network] : res.evidence.gateway,
      explain: direct ? '8.8.8.8이 ' + direct.network + ' 안에 있어 그 줄을 따른다.'
        : '8.8.8.8은 ' + (res.values.connected.map(x => x.network).join(', ') || '이 VM의 네트워크') + ' 안에 없다. 맞는 줄이 없으므로 기본 경로인 default 줄을 따라 게이트웨이 ' + res.values.gateway + '로 넘긴다.',
    };
  };

  // ----- 1-4 ip route get -----
  const SAMPLE_GET_OUT = '8.8.8.8 via 172.16.89.2 dev ens160 src 172.16.89.128 uid 1000\n    cache';
  const SAMPLE_GET_GW = '172.16.89.2 dev ens160 src 172.16.89.128 uid 1000\n    cache';
  CARDS['route-get'] = {
    no: '1-4',
    title: 'ip route get — 목적지 하나에 실제로 쓰이는 경로 읽기',
    question: '8.8.8.8로 보내는 패킷과 게이트웨이로 보내는 패킷은 각각 어떤 경로를 따르는가? 왜 한쪽에는 via가 있고 다른 쪽에는 없는가?',
    why: '1-3의 라우팅 테이블을 눈으로 읽고 짐작하는 대신, 특정 목적지에 실제로 어떤 경로가 쓰이는지 커널에게 직접 물어본다. 경로가 여러 줄이라 어느 줄이 쓰일지 헷갈릴 때 특히 유용하다. 여기서 본 \'게이트웨이를 거치는가, 직접 보내는가\'의 구분은 1-6 ping과 1-10 traceroute 결과를 읽을 때 다시 쓴다.',
    terms: {
      reading: [
        ['서브넷', '주소의 앞부분이 같은 장비들의 묶음, 곧 \'같은 동네\'다. /24라면 앞의 세 덩어리가 같으면 같은 서브넷이다. 시작하기 페이지와 1-2 참고.'],
        ['uid', 'user ID의 줄임말로, 리눅스가 계정마다 붙인 번호다. CentOS Stream에서는 설치할 때 만든 첫 일반 계정이 보통 1000번이다.'],
        ['cache', 'ip route get 출력의 끝에 붙어 나오는 표시 줄이다. 경로 판정(via, dev)에는 영향을 주지 않으므로 이 실습에서는 읽지 않는다.'],
      ],
    },
    place: 'ssh-vm',
    commands: env => [
      { label: '이 VM의 네트워크 밖에 있는 주소 (구글 공개 DNS 서버)', cmd: 'ip route get 8.8.8.8' },
      { label: '같은 네트워크 안에 있는 주소 (1-3에서 찾은 기본 게이트웨이)', cmd: 'ip route get ' + val(env.gateway, '게이트웨이주소') },
    ],
    needs: env => (env.gateway ? [] : ['게이트웨이주소']),
    lead: '1-1과 같은 창(SSH로 VM에 접속한 PowerShell 창)에서 아래 두 명령을 하나씩 실행한다.',
    parts: [
      ['ip route', '라우팅 테이블을 보고 다루는 명령이다(1-3).'],
      ['get', '목적지 하나를 주면, 그 목적지로 보낼 때 실제로 선택되는 경로 하나를 커널(리눅스의 핵심 프로그램)이 보는 그대로 보여준다. 경로를 찾아 보여줄 뿐 패킷을 실제로 보내지는 않는다.'],
      ['8.8.8.8', '목적지 IP다. 0-2에서 ping을 보낸 구글 공개 DNS 서버 주소다.'],
      ['게이트웨이 주소', '1-3에서 찾은 기본 게이트웨이 주소다. 같은 네트워크 안의 주소를 넣었을 때 결과가 어떻게 다른지 비교한다.'],
    ],
    values: env => env.gateway
      ? '(2)의 <code>' + env.gateway + '</code>는 1-3에서 저장한 기본 게이트웨이다. 자동으로 채웠다.'
      : '(2)의 <code>게이트웨이주소</code> 자리에 1-3의 <code>ip route</code>에서 찾은 default 줄의 via 뒤 주소를 넣는다. 1-3을 채점하면 자동으로 채워진다.',
    ends: '결과를 보여주고 바로 끝난다. 프롬프트가 다시 나타나면 끝난 것이다.',
    copy: {
      from: '목적지 IP로 시작하는 첫 줄. 예: <code>8.8.8.8 via ...</code>',
      to: '그 아래 들여쓴 <code>cache</code> 줄.',
      extra: '먼저 (1)의 출력만 ‘내 Linux 출력’에 붙여 넣고 ‘출력 읽기’를 누른다. 세 질문에 답해 채점한 뒤, 같은 칸을 (2)의 출력으로 바꾸고 다시 ‘출력 읽기’를 눌러 <code>via</code>가 있는지 비교한다.',
      fail: '<code>RTNETLINK answers: Network is unreachable</code> 같은 오류가 나오면 그 한 줄을 복사한다.',
    },
    pasteLabel: '내 Linux 출력',
    expect: 'ip-route-get',
    example: {
      shown: [{ label: '(1) <code>ip route get 8.8.8.8</code>', text: SAMPLE_GET_OUT }, { label: '(2) <code>ip route get 172.16.89.2</code>', text: SAMPLE_GET_GW }],
      output: '[jin@localhost ~]$ ip route get 8.8.8.8\n' + toExample(SAMPLE_GET_OUT),
      note: '아래 값(192.168.10.2, 192.168.10.130)은 예시다. 내 VM의 값과 다르다.',
    },
    reading: [
      '첫 줄의 맨 앞은 목적지다. 그 뒤의 <code>via</code>, <code>dev</code>, <code>src</code>는 1-3의 <code>ip route</code>와 같은 뜻이다.',
      '<code>8.8.8.8 via 172.16.89.2 dev ens160</code>: 8.8.8.8은 이 VM의 네트워크(172.16.89.0/24) 밖에 있다. 그래서 1-3의 <code>default</code> 줄이 선택되고, 게이트웨이 172.16.89.2를 거쳐 보낸다.',
      '<code>172.16.89.2 dev ens160</code>: <code>via</code>가 없다. 172.16.89.2는 이 VM과 같은 네트워크(같은 서브넷) 안에 있어 1-3의 <code>172.16.89.0/24</code> 줄이 선택됐다. 같은 서브넷의 장비에는 게이트웨이를 거치지 않고 직접 보낸다. 서브넷은 주소의 앞부분(/24라면 앞의 세 덩어리)이 같은 장비들의 묶음이다.',
      '<code>uid 1000</code>은 이 명령을 실행한 사용자의 번호다. 아래의 <code>cache</code> 줄과 함께 이 실습에서는 읽지 않는다.',
    ],
    questions: [
      { key: 'get.via', label: 'via 뒤의 주소는 무엇인가? via가 없으면 "없음"이라고 적는다.', placeholder: 'IPv4 주소 또는 없음' },
      { key: 'get.dev', label: '어느 장치로 내보내는가?', placeholder: '장치 이름' },
      { key: 'get.kind', label: '이 목적지로는 어떻게 보내는가?', choices: ['게이트웨이를 거쳐 보낸다', '같은 네트워크라 직접 보낸다'] },
    ],
    fixes: [
      ['unreach', '<code>RTNETLINK answers: Network is unreachable</code>: 이 목적지로 가는 경로가 없다. 1-3의 <code>ip route</code>에 <code>default</code> 줄이 있었는지 확인한다.'],
    ],
    fixFor: res => (res.outcome === 'unreachable' ? 'unreach' : null),
    next: 'nslookup',
  };
  RULES['get.via'] = res => {
    const v = res.values;
    return {
      type: 'ip', accept: v.via ? [v.via] : ['없음', '없다', 'none', '-'], show: v.via || '없음',
      lines: (v.via ? res.evidence.via : res.evidence.destination) || [],
      explain: v.via ? v.destination + '로 가는 패킷은 via 뒤의 ' + v.via + '(게이트웨이)에 넘겨 전달한다.'
        : '이 줄에는 via가 없다. ' + v.destination + '는 이 VM과 같은 네트워크 안에 있어 게이트웨이를 거치지 않는다.',
    };
  };
  RULES['get.dev'] = res => ({
    type: 'text', accept: [res.values.dev], show: res.values.dev, lines: res.evidence.dev || [],
    explain: 'dev 뒤의 ' + res.values.dev + '가 이 패킷을 내보내는 장치다. 1-1에서 찾은 장치와 같다.',
  });
  RULES['get.kind'] = res => {
    const show = res.values.via ? '게이트웨이를 거쳐 보낸다' : '같은 네트워크라 직접 보낸다';
    return {
      type: 'choice', accept: [show], show, lines: res.evidence.destination || res.evidence.via || [],
      explain: res.values.via ? 'via가 있으면 그 장비(게이트웨이)를 거쳐 보낸다. 목적지가 이 VM의 네트워크 밖에 있기 때문이다.'
        : 'via가 없으면 같은 서브넷 안의 목적지라 장치에서 바로 보낸다. 같은 서브넷 안에서는 게이트웨이가 필요 없다.',
    };
  };

  // ----- 1-5 nslookup -----
  const SAMPLE_NS_OK = 'Server:\t\t172.16.89.2\nAddress:\t172.16.89.2#53\n\nNon-authoritative answer:\nName:\tgoogle.com\nAddress: 142.250.198.142\nName:\tgoogle.com\nAddress: 2404:6800:4005:81b::200e';
  const SAMPLE_NS_NX = 'Server:\t\t172.16.89.2\nAddress:\t172.16.89.2#53\n\n** server can\'t find no-such-name.invalid: NXDOMAIN';
  const SAMPLE_NS_TO = ';; communications error to 192.0.2.1#53: timed out\n;; communications error to 192.0.2.1#53: timed out\n;; communications error to 192.0.2.1#53: timed out\n;; no servers could be reached';
  const NS_RESULTS = ['주소를 받았다', '이름이 없다는 답을 받았다 (NXDOMAIN)', '답을 받지 못했다 (응답 없음)'];
  CARDS['nslookup'] = {
    no: '1-5',
    title: 'nslookup — 질의한 DNS 서버와 조회 결과 구분하기',
    question: '이 VM은 어느 DNS 서버에 이름을 물어보는가? 그 서버는 어떤 주소를 알려 주는가? "그런 이름은 없다"는 답과 "답이 없다"는 어떻게 다른가?',
    why: 'IP 주소로는 되는데 이름으로 접속이 안 되면 DNS를 확인한다. NXDOMAIN은 물어본 이름이 없다는 답을 받은 경우다. 시간 초과는 기다리는 동안 DNS 답을 받지 못한 경우이므로 먼저 질문을 보낸 서버 주소를 확인한다.',
    terms: {
      parts: [
        ['문서용 주소 192.0.2.1', '192.0.2.0부터 192.0.2.255까지는 설명서와 예제에 쓰도록 따로 정해 둔 주소다. 실제 장비에 붙이지 않으므로 이 주소로 보낸 질문에는 아무도 답하지 않는다.'],
        ['.invalid', '실제 이름으로 쓰지 못하도록 따로 정해 둔 이름 끝부분이다. 그래서 .invalid로 끝나는 이름은 어느 DNS 서버에서도 \'없다\'는 답이 나온다.'],
      ],
      example: [
        ['포트', '한 장비 안에서 어느 프로그램에게 갈지 정하는 번호다. 주소가 건물이라면 포트는 그 안의 호수다. DNS 서버는 보통 53번 포트에서 질문을 받으며, 포트는 1-7에서 자세히 다룬다.'],
      ],
      reading: [
        ['Non-authoritative answer', '이 답을 준 DNS 서버가 그 이름을 직접 관리하는 서버가 아니라, 다른 서버에 물어서 받아 온 답이라는 표시다. 이상이 아니라 일반적인 조회 결과다.'],
        ['NXDOMAIN', 'Non-Existent Domain의 줄임말로, DNS 서버가 "그런 이름은 없다"고 답했다는 뜻이다. 서버에서 답은 받은 것이라 \'답이 없다\'(timed out)와는 다르다.'],
        ['NAT와 VMware NAT', 'NAT(Network Address Translation, 주소 변환)는 안쪽 네트워크 장비의 주소를 바깥에서 쓰는 주소로 바꿔 내보내고, 돌아온 응답을 다시 안쪽 장비에 넘겨 주는 방식이다. VMware NAT는 VMware가 만든 가상 장치가 이 일을 맡아, VM이 Windows PC의 인터넷 연결을 함께 쓰게 하는 방식이다. 이 실습에서는 그 가상 장치가 VM의 게이트웨이(1-3)다.'],
      ],
    },
    place: 'ssh-vm',
    commands: () => [
      { label: '있는 이름 조회', cmd: 'nslookup google.com' },
      { label: '없는 이름 조회', cmd: 'nslookup no-such-name.invalid' },
      { label: '응답하지 않는 주소를 DNS 서버로 지정해 조회', cmd: 'nslookup google.com 192.0.2.1' },
    ],
    lead: '1-1과 같은 창(SSH로 VM에 접속한 PowerShell 창)에서 아래 세 명령을 하나씩 실행한다. 하나를 붙여 넣어 읽고 채점한 뒤 다음 명령으로 넘어간다.',
    parts: [
      ['nslookup', 'DNS 서버에 이름을 물어보는 명령이다. DNS(Domain Name System)는 google.com 같은 이름을 IP 주소로 바꿔 주는 체계이고, DNS 서버는 그 질문에 답하는 컴퓨터다. 0-3에서 설치한 bind-utils 패키지에 들어 있다.'],
      ['google.com', '주소를 알고 싶은 이름이다. 이름 하나만 쓰면 이 VM에 설정된 기본 DNS 서버에 물어본다.'],
      ['no-such-name.invalid', '일부러 없는 이름을 넣었다. <code>.invalid</code>는 어떤 실제 이름에도 쓰지 않도록 따로 떼어 둔 이름이라, 이 이름은 어디에도 없다.'],
      ['192.0.2.1', '이름 뒤에 주소를 하나 더 쓰면 기본 DNS 서버 대신 그 주소에 물어본다. 192.0.2.1은 문서와 예제에 쓰도록 따로 떼어 둔 주소라 실제로 답하는 DNS 서버가 없다. 답을 받지 못하는 경우를 보려고 넣었다.'],
    ],
    values: () => '바꿀 값이 없다. 세 명령을 그대로 입력한다.',
    ends: '(1)과 (2)는 결과를 보여주고 바로 끝난다. (3)은 답을 기다리며 몇 번 다시 물어본 뒤 <code>;; no servers could be reached</code> 줄을 출력하고 끝난다. 그동안 몇 초 넘게 아무것도 나오지 않을 수 있다. 프롬프트가 다시 나타나면 끝난 것이다.',
    copy: {
      from: '<code>Server:</code>로 시작하는 줄. (3)처럼 <code>;;</code>로 시작하는 줄부터 나오면 첫 <code>;;</code> 줄.',
      to: '(1)은 마지막 <code>Address:</code> 줄. (2)는 <code>** server can\'t find ...</code> 줄. (3)은 <code>;; no servers could be reached</code> 줄.',
      extra: '명령 하나의 출력만 붙여 넣는다. 명령 줄까지 함께 복사하면 무엇을 물었는지 앱이 더 확실히 안다.',
      fail: '<code>nslookup: command not found</code>가 나오면 그 줄을 복사한다. 도구가 없다는 뜻이다.',
    },
    pasteLabel: '내 Linux 출력',
    expect: 'nslookup',
    gradeOn: ['fail'],
    example: {
      shown: [{ label: '(1) <code>nslookup google.com</code>', text: SAMPLE_NS_OK }, { label: '(2) <code>nslookup no-such-name.invalid</code>', text: SAMPLE_NS_NX }, { label: '(3) <code>nslookup google.com 192.0.2.1</code>', text: SAMPLE_NS_TO }],
      output: '[jin@localhost ~]$ nslookup google.com\n' + toExample(SAMPLE_NS_OK),
      note: '아래 DNS 서버 주소(192.168.10.2)는 예시다. 조회된 google.com의 주소도 위치와 시간에 따라 달라진다.',
    },
    reading: [
      '주소가 두 군데 나온다. 위쪽 <code>Server:</code>와 <code>Address: 172.16.89.2#53</code>은 <b>질의한 DNS 서버</b>, 곧 VM이 질문을 보낸 서버의 주소다. <code>#53</code>은 DNS가 쓰는 포트 번호 53이다. 작성자의 VM에서는 기본 게이트웨이와 같은 172.16.89.2다. VMware NAT 장치가 DNS 질문도 받아 대신 전달하기 때문이다.',
      '<code>Non-authoritative answer:</code> 아래의 <code>Name:</code>과 <code>Address:</code>는 <b>조회 결과</b>, 곧 google.com의 주소다. "Non-authoritative"는 이 답을 준 서버가 google.com을 직접 관리하는 서버가 아니라, 대신 찾아서 알려 준 답이라는 뜻이다.',
      '조회 결과에 점 네 덩어리(142.250.198.142)는 IPv4 주소, 콜론이 섞인 값(2404:6800:...)은 IPv6 주소다. 한 이름에 주소가 여러 개 붙어 있을 수 있다.',
      '<code>** server can\'t find no-such-name.invalid: NXDOMAIN</code>: DNS 서버가 <b>답을 했고</b>, 그 답이 "그런 이름은 없다(NXDOMAIN, Non-Existent Domain)"였다. 위쪽 Server: 줄은 질문을 보낸 서버를 가리킨다. 답을 받았다는 근거는 아래쪽의 NXDOMAIN이다.',
      '<code>;; communications error to 192.0.2.1#53: timed out</code>과 <code>;; no servers could be reached</code>: 정해진 시간 안에 <b>아무 답도 받지 못했다</b>. 이름이 있는지 없는지는 모른다. NXDOMAIN과는 다르다.',
    ],
    questions: [
      { key: 'ns.server', label: 'VM이 질문을 보낸 DNS 서버 주소는 무엇인가? Server: 줄이 없으면 communications error to 줄에서 to 다음부터 # 앞까지 읽는다.', placeholder: 'IPv4 주소' },
      { key: 'ns.result', label: '이 조회는 어떻게 끝났는가?', choices: NS_RESULTS },
      { key: 'ns.ipv4', label: '조회 결과로 받은 IPv4 주소는 무엇인가? 주소를 받지 못했으면 "없음"이라고 적는다.', placeholder: 'IPv4 주소 또는 없음' },
    ],
    fixes: [
      ['nx', '<code>** server can\'t find 이름: NXDOMAIN</code>: DNS 서버가 응답은 했고, 그런 이름은 없다고 답했다. 이름의 철자를 확인한다. DNS 서버까지는 닿았으므로 연결 문제가 아니다.'],
      ['timeout', '<code>;; communications error ... timed out</code>과 <code>;; no servers could be reached</code>: 정해진 시간 안에 DNS 서버에서 아무 답도 받지 못했다. 이름이 없다는 뜻이 아니다. 물어본 서버 주소가 맞는지, 그 서버까지 닿는지(1-3의 경로, 1-6의 ping)를 확인한다.'],
      ['servfail', '<code>** server can\'t find 이름: SERVFAIL</code>: DNS 서버가 답을 찾다가 실패했다고 알려 왔다. 이름이 없다는 뜻은 아니다. 잠시 뒤 다시 실행해 본다.'],
      ['notfound', '<code>nslookup: command not found</code>: 이 명령을 실행할 도구가 없다. 0-3의 <code>sudo dnf install -y bind-utils</code>로 설치하거나, 이 카드를 \'예시로 연습\'으로 진행한다.'],
    ],
    fixFor: res => (res.status === 'notfound' ? 'notfound' : { nxdomain: 'nx', timeout: 'timeout', servfail: 'servfail' }[res.outcome] || null),
    next: 'ping',
  };
  RULES['ns.server'] = res => {
    const v = res.values, s = v.serverAddress || v.server || v.failedServer;
    if (!s) return { skip: '이 출력에는 질의한 DNS 서버 주소가 없어 채점하지 않는다.' };
    return {
      type: 'ip', accept: [s], show: s, lines: (v.server ? res.evidence.server : res.evidence.outcome) || [],
      explain: v.server ? 'Server:와 그 아래 Address: 줄이 물어본 DNS 서버다. #53은 DNS가 쓰는 포트 번호라서 주소에 넣지 않는다.'
        : 'Server 줄이 없다. 대신 ";; communications error to ' + s + '#53" 줄에 물어본 서버 주소가 있다. 이 서버에서는 답을 받지 못했다.',
    };
  };
  RULES['ns.result'] = res => {
    const o = res.outcome;
    const show = o === 'answer' ? NS_RESULTS[0] : o === 'nxdomain' ? NS_RESULTS[1] : o === 'timeout' ? NS_RESULTS[2] : null;
    if (!show) return { skip: '이 출력(' + (o || '알 수 없음') + ')은 세 가지 보기 가운데 어느 것에도 딱 맞지 않아 채점하지 않는다. 위의 \'이렇게 나오면\'을 본다.' };
    return {
      type: 'choice', accept: [show], show, lines: (o === 'answer' ? res.evidence.answers : res.evidence.outcome) || [],
      explain: o === 'answer' ? 'Non-authoritative answer 아래에 Name과 Address 줄이 있다. DNS 서버가 이름에 해당하는 주소를 알려 줬다.'
        : o === 'nxdomain' ? 'NXDOMAIN은 DNS 서버가 "그런 이름은 없다"고 답했다는 뜻이다. 서버에서 답은 받았다.'
        : 'timed out과 no servers could be reached는 정해진 시간 안에 아무 답도 받지 못했다는 뜻이다. 이름이 없다는 답(NXDOMAIN)과 다르다.',
    };
  };
  RULES['ns.ipv4'] = res => {
    const ips = res.values.ipv4 || [];
    const lines = res.values.answers.filter(a => a.family === 4).map(a => a.line);
    return {
      type: 'ip', accept: ips.length ? ips : ['없음', '없다', 'none', '-'], show: ips.length ? ips.join(' 또는 ') : '없음',
      lines: lines.length ? lines : res.evidence.outcome || [],
      explain: ips.length ? 'Non-authoritative answer 아래의 Address 줄 가운데 점 네 덩어리로 된 값이 IPv4 조회 결과다. 위쪽 Server 아래의 Address(DNS 서버 주소)와 헷갈리지 않는다.' + (ips.length > 1 ? ' 주소가 여러 개라 어느 것을 적어도 정답이다.' : '')
        : '조회 결과(Name/Address 줄)가 없다. 주소를 받지 못했다.',
    };
  };

  // ----- 1-6 ping -----
  const SAMPLE_PING_GW = 'PING 172.16.89.2 (172.16.89.2) 56(84) bytes of data.\n64 bytes from 172.16.89.2: icmp_seq=1 ttl=128 time=0.528 ms\n64 bytes from 172.16.89.2: icmp_seq=2 ttl=128 time=0.484 ms\n64 bytes from 172.16.89.2: icmp_seq=3 ttl=128 time=0.487 ms\n64 bytes from 172.16.89.2: icmp_seq=4 ttl=128 time=0.347 ms\n\n--- 172.16.89.2 ping statistics ---\n4 packets transmitted, 4 received, 0% packet loss, time 3090ms\nrtt min/avg/max/mdev = 0.347/0.461/0.528/0.068 ms';
  const SAMPLE_PING_OUT = 'PING 8.8.8.8 (8.8.8.8) 56(84) bytes of data.\n64 bytes from 8.8.8.8: icmp_seq=1 ttl=128 time=132 ms\n64 bytes from 8.8.8.8: icmp_seq=2 ttl=128 time=52.8 ms\n64 bytes from 8.8.8.8: icmp_seq=3 ttl=128 time=52.3 ms\n64 bytes from 8.8.8.8: icmp_seq=4 ttl=128 time=50.3 ms\n\n--- 8.8.8.8 ping statistics ---\n4 packets transmitted, 4 received, 0% packet loss, time 3005ms\nrtt min/avg/max/mdev = 50.266/71.826/131.910/34.702 ms';
  const SAMPLE_PING_WIN = 'PING 172.16.89.1 (172.16.89.1) 56(84) bytes of data.\n\n--- 172.16.89.1 ping statistics ---\n4 packets transmitted, 0 received, 100% packet loss, time 3088ms';
  const PING_JUDGE = ['목적지가 ICMP 확인 요청에 응답했다', '응답이 없었다. 이것만으로는 장애라고 단정할 수 없다', '응답이 없었다. 목적지 장비에 장애가 있다'];
  CARDS['ping'] = {
    no: '1-6',
    title: 'ping -c 4 — 네 번 중 몇 번 응답을 받았는지 읽기',
    question: '게이트웨이, 인터넷 주소(8.8.8.8), Windows PC에 각각 ping을 보내면 네 번 중 몇 번 응답이 돌아오는가? 응답이 없으면 무엇을 알 수 있고 무엇을 알 수 없는가?',
    why: '상대 장비가 응답하는지를 가장 먼저, 가장 간단하게 확인하는 방법이 ping이다. 응답이 오면 그 장비까지 ICMP 확인 요청이 오간다는 것을 알 수 있지만, 응답이 없어도 장애라고 단정할 수는 없다. 방화벽이 ICMP만 막을 수 있기 때문이고, SSH 로그인이나 웹 접속이 되는지도 ping으로는 알 수 없다. 가장 가까운 출입문인 게이트웨이부터 인터넷, Windows PC 순서로 보내는 것은 가까운 곳이 되는지 먼저 확인해야 먼 곳이 실패했을 때 어디까지 되는지 나눌 수 있기 때문이고, Windows PC는 방화벽 때문에 응답이 없는 경우를 보려고 마지막에 넣었다.',
    terms: {
      why: [
        ['방화벽', '네트워크로 들어오고 나가는 패킷을 정해 둔 규칙에 따라 통과시키거나 막는 기능이다. Windows와 리눅스 모두 운영체제 안에 들어 있다. 시작하기 페이지의 \'네트워크 기초 지도\'(패킷과 ICMP)도 참고한다.'],
      ],
      parts: [
        ['ICMP 확인 요청', 'ICMP는 장비끼리 상태를 알리는 방식이고, ping은 ICMP로 "응답해 달라"는 요청을 보낸다. 시작하기 페이지와 0-2 참고.'],
      ],
      values: [
        ['VMnet8', 'VMware가 NAT 방식(1-5 참고)에 쓰도록 만든 가상 네트워크의 이름이다. Windows PC에는 이 네트워크에 연결된 가상 장치(VMware Network Adapter VMnet8)가 생기고, 그 장치에 Windows 쪽 주소가 붙는다.'],
        ['ipconfig', 'Windows에서 네트워크 장치마다 붙은 주소를 보여주는 명령이다. Windows PowerShell에서 실행한다.'],
      ],
      reading: [
        ['56(84) bytes', '바이트는 데이터 크기의 단위다. 56바이트는 확인 요청에 담는 내용이고, 여기에 IP 머리말 20바이트와 ICMP 머리말 8바이트를 더하면 84바이트가 된다. 응답 줄의 64 bytes는 내용 56바이트에 ICMP 머리말 8바이트를 더한 크기다.'],
        ['icmp_seq', 'seq는 sequence(순서)의 줄임말이다. 보낸 요청마다 1부터 하나씩 늘어나는 번호가 붙고, 응답 줄의 icmp_seq는 몇 번째 요청에 대한 응답인지 알려 준다. 중간 번호가 빠져 있으면 그 요청의 응답은 오지 않은 것이다.'],
        ['ttl=128', '작성자의 출력에서 응답 패킷이 VM에 도착했을 때 남은 ttl 값은 128이다. 이 숫자만으로 어느 장비가 응답을 만들었는지는 알 수 없다.'],
        ['rtt min/avg/max/mdev', 'rtt(round-trip time)는 보내고 응답을 받기까지 걸린 왕복 시간이다. min은 가장 짧은 값, avg는 평균, max는 가장 긴 값이다. mdev는 응답 시간이 얼마나 들쭉날쭉했는지를 나타내는 값으로, 클수록 고르지 않았다는 뜻이다.'],
      ],
      fixes: [
        ['Destination Host Unreachable', '"목적지 장비를 찾을 수 없다"는 알림이다. 같은 네트워크의 주소라면 보통 이 VM이 그 주소의 장비를 찾지 못해 스스로 알리고, 다른 네트워크의 주소라면 길 중간의 장비가 알려 온다. From 뒤의 주소가 이 알림을 보낸 장비다.'],
      ],
    },
    place: 'ssh-vm',
    commands: env => [
      { label: '기본 게이트웨이 (1-3에서 찾은 주소)', cmd: 'ping -c 4 ' + val(env.gateway, '게이트웨이주소') },
      { label: '인터넷 주소 (구글 공개 DNS 서버)', cmd: 'ping -c 4 8.8.8.8' },
      { label: 'Windows PC (VMware 네트워크 쪽 주소)', cmd: 'ping -c 4 -W 1 ' + val(winHost(env), 'Windows주소') },
    ],
    needs: env => [env.gateway ? null : '게이트웨이주소', winHost(env) ? null : 'Windows주소'].filter(Boolean),
    lead: '1-1과 같은 창(SSH로 VM에 접속한 PowerShell 창)에서 아래 세 명령을 하나씩 실행한다. 응답이 기대되는 게이트웨이부터 보낸다.',
    parts: [
      ['ping', '상대 장비에 \'응답해 달라\'는 짧은 확인 메시지(ICMP 확인 요청)를 보내고 답이 돌아오는지 본다(0-2).'],
      ['-c 4', 'count(횟수)의 c다. 확인 요청을 네 번 보낸 뒤 멈추라는 뜻이다. 이 옵션이 없으면 리눅스의 ping은 Ctrl + C를 누를 때까지 계속 보낸다.'],
      ['-W 1', '응답을 기다리는 시간을 초 단위로 정한다. 1이면 1초다. 응답하지 않을 수 있는 상대에게 보낼 때 너무 오래 기다리지 않게 하려고 (3)에만 붙였다.'],
      ['목적지 IP', '확인 요청을 보낼 장비의 주소다. (1)은 1-3에서 찾은 기본 게이트웨이, (2)는 0-2에서 쓴 8.8.8.8, (3)은 VMware 네트워크 쪽 Windows PC 주소다.'],
    ],
    values: env => {
      const w = winHost(env);
      return (env.gateway ? '(1)의 <code>' + env.gateway + '</code>는 1-3에서 저장한 기본 게이트웨이다. ' : '(1)의 <code>게이트웨이주소</code>는 1-3의 <code>ip route</code>에서 찾은 via 뒤 주소로 바꾼다. 1-3을 채점하면 자동으로 채워진다. ') +
        (w ? '(3)의 <code>' + w + '</code>는 내 VM IP(' + env.ipv4 + ')의 마지막 덩어리를 1로 바꾼 주소다. Windows PC 주소로 예상한 값이다.'
          : '(3)의 <code>Windows주소</code>는 Windows PC의 VMware 네트워크(VMnet8) 쪽 주소다.') +
        ' (3)을 실행하기 전에 Windows에서 PowerShell 창을 하나 더 열고 PS로 시작하는 프롬프트에서 <code>ipconfig</code>를 실행한다. VMware Network Adapter VMnet8의 IPv4 주소를 읽고, SSH로 VM에 접속해 둔 창으로 돌아와 그 주소를 (3)의 목적지로 쓴다.';
    },
    ends: '1초에 한 번씩 네 번 보낸 뒤 통계 줄을 출력하고 끝난다. 응답이 하나도 없어도 네 번 보낸 뒤 끝난다. 통계가 나오고 VM 프롬프트가 돌아올 때까지 기다린다.',
    copy: {
      from: '<code>PING</code>으로 시작하는 첫 줄.',
      to: '<code>packets transmitted</code>가 들어 있는 통계 줄. 그 아래 <code>rtt min/avg/max/mdev</code> 줄이 있으면 그 줄까지. 응답이 없으면 rtt 줄은 나오지 않는다.',
      extra: '명령 하나의 출력만 붙여 넣는다. 명령 줄까지 함께 복사하면 무엇을 보냈는지 앱이 더 확실히 안다.',
      fail: '<code>ping: ...: Name or service not known</code>처럼 한 줄 오류만 나오면 그 줄을 복사한다.',
    },
    pasteLabel: '내 Linux 출력',
    expect: 'ping',
    gradeOn: ['fail'],
    example: {
      shown: [{ label: '(1) <code>ping -c 4 172.16.89.2</code> — 게이트웨이', text: SAMPLE_PING_GW }, { label: '(2) <code>ping -c 4 8.8.8.8</code>', text: SAMPLE_PING_OUT }, { label: '(3) <code>ping -c 4 -W 1 172.16.89.1</code> — Windows PC', text: SAMPLE_PING_WIN }],
      output: '[jin@localhost ~]$ ping -c 4 192.168.10.2\n' + toExample(SAMPLE_PING_GW),
      note: '아래 값(192.168.10.2)은 예시다. 내 VM의 값과 다르다.',
    },
    reading: [
      '<code>PING 172.16.89.2 (172.16.89.2) 56(84) bytes of data.</code>: 목적지와 보낼 크기다. 56은 확인 요청에 담는 데이터 크기(바이트), 괄호 안의 84는 머리말까지 더한 전체 크기다.',
      '<code>64 bytes from 172.16.89.2: icmp_seq=1 ttl=128 time=0.528 ms</code>: 응답 하나다. <code>icmp_seq</code>는 몇 번째 요청에 대한 응답인지, <code>time</code>은 보내고 받기까지 걸린 왕복 시간이다. <code>ttl</code>은 응답이 도착했을 때 남은 수명 값이다.',
      '<code>4 packets transmitted, 4 received, 0% packet loss</code>: 네 번 보내 네 번 받았다. 몇 번 응답을 받았는지는 이 통계 줄의 received로 읽는다.',
      '(3)처럼 응답 줄 없이 <code>4 packets transmitted, 0 received, 100% packet loss</code>만 나오면 응답을 하나도 받지 못한 것이다. Windows PC는 기본 방화벽 설정이 다른 장비의 ping(ICMP 확인 요청)에 응답하지 않게 되어 있을 수 있다. 실제로 작성자의 환경에서는 172.16.89.1이 ping에 응답하지 않았지만 같은 Windows PC에서 0-4의 SSH 접속은 됐다. ping 실패만으로 장애라고 단정하지 않는다.',
    ],
    questions: [
      { key: 'ping.target', label: '확인 요청을 보낸 목적지 IP는 무엇인가? (PING 줄의 괄호 안)', placeholder: 'IPv4 주소' },
      { key: 'ping.replies', label: '네 번 중 목적지에서 받은 응답은 몇 번인가? (숫자만)', placeholder: '숫자' },
      { key: 'ping.judge', label: '이 결과로 말할 수 있는 것은 무엇인가?', choices: PING_JUDGE },
    ],
    fixes: [
      ['loss', '<code>100% packet loss</code>(응답 0번): 목적지에서 온 답을 받지 못했다. 상대가 꺼졌는지, 방화벽이 ICMP를 막는지, 경로가 끊겼는지 이것만으로는 구분할 수 없다. 특히 Windows PC는 기본 방화벽 설정 때문에 ping에 응답하지 않을 수 있다. 1-8의 nc나 1-9의 Test-NetConnection처럼 다른 방법으로 함께 확인한다.'],
      ['some', '일부만 응답했다(예: <code>4 packets transmitted, 3 received</code>): 네 번 보내 세 번 답을 받았다. 나머지 한 번은 요청이 목적지에 도착했는지, 돌아오는 답이 빠졌는지 알 수 없다.'],
      ['unreach-from', '<code>From 주소 icmp_seq=1 Destination Host Unreachable</code>: 목적지가 아니라 다른 장비(또는 이 VM 자신)가 "그 주소의 장비를 찾을 수 없다"고 알려 온 것이다. 목적지 응답으로 세지 않는다.'],
      ['resolve', '<code>ping: 이름: Name or service not known</code> 또는 <code>Temporary failure in name resolution</code>: 이름을 IP로 바꾸지 못해 확인 요청을 보내지도 못했다. ICMP 실패가 아니라 이름 조회 실패다. 1-5의 nslookup으로 확인한다.'],
      ['netunreach', '<code>ping: connect: Network is unreachable</code>: 이 목적지로 가는 경로가 없어 보내지도 못했다. 1-3의 <code>default</code> 줄을 확인한다.'],
    ],
    fixFor: res => (res.values && res.values.unreachable && res.values.unreachable.length ? 'unreach-from'
      : { none: 'loss', some: 'some', 'resolve-fail': 'resolve', 'network-unreachable': 'netunreach' }[res.outcome] || null),
    readNote: (res, env) => (res.values && res.values.targetIp && res.values.targetIp === winHost(env)
      ? '이 목적지(' + res.values.targetIp + ')는 VMware 네트워크 쪽 Windows PC 주소로 보인다. Windows는 기본 방화벽 설정에서 ping에 응답하지 않을 수 있다.' : null),
    next: 'ss',
  };
  RULES['ping.target'] = res => {
    const t = res.values.targetIp || res.values.target;
    if (!t) return { skip: '이 출력에는 목적지가 없어 채점하지 않는다.' };
    return {
      type: 'ip', accept: [t], show: t, lines: res.evidence.target || res.evidence.error || [],
      explain: 'PING 줄의 괄호 안이 확인 요청을 보낸 목적지 IP다.' + (res.values.target !== t && res.values.target ? ' 이름(' + res.values.target + ')을 넣었다면 괄호 안이 이름 조회로 얻은 IP다.' : ''),
    };
  };
  RULES['ping.replies'] = res => {
    const v = res.values;
    if (v.transmitted == null) return { skip: '통계 줄이 없어(요청을 보내지 못했거나 출력이 잘렸다) 응답 수를 채점하지 않는다.' };
    return {
      type: 'number', accept: [String(v.destinationReplies)], show: v.destinationReplies + '번',
      lines: (res.evidence.received || []).concat(res.evidence.notFromDestination || []),
      explain: '통계 줄의 "' + v.transmitted + ' packets transmitted, ' + v.received + ' received"는 ' + v.transmitted + '번 보내 ' + v.received + '번 받았다는 뜻이다.' +
        (v.destinationReplies !== v.received ? ' 그중 목적지가 아닌 곳에서 온 응답은 빼서 ' + v.destinationReplies + '번이다.' : '') +
        (v.errorReplies ? ' From ... Unreachable 줄 ' + v.errorReplies + '개는 목적지의 응답이 아니라 오류 알림이다.' : ''),
    };
  };
  RULES['ping.judge'] = res => {
    const v = res.values;
    if (v.transmitted == null) return { skip: '확인 요청을 보내지 못해(이름 조회 실패, 경로 없음 등) 이 질문은 채점하지 않는다. 위의 \'이렇게 나오면\'을 본다.' };
    const show = v.destinationReplies > 0 ? PING_JUDGE[0] : PING_JUDGE[1];
    return {
      type: 'choice', accept: [show], show, lines: res.evidence.received || [],
      explain: v.destinationReplies > 0 ? '목적지에서 응답을 받았다. 목적지까지 ICMP 확인 요청이 오갔다는 것까지 말할 수 있다. SSH 로그인이나 웹 접속이 되는지는 아직 모른다.'
        : '응답이 0번이다. 상대가 꺼졌는지, 방화벽이 ICMP만 막는지, 경로가 끊겼는지 이 출력만으로는 구분할 수 없다. 그래서 장애라고 단정하지 않는다.',
    };
  };

  // ----- 1-7 ss -lnt -----
  const SAMPLE_SS = 'State  Recv-Q Send-Q Local Address:Port Peer Address:Port\nLISTEN 0      128          0.0.0.0:22        0.0.0.0:*\nLISTEN 0      4096       127.0.0.1:631       0.0.0.0:*\nLISTEN 0      128             [::]:22           [::]:*\nLISTEN 0      4096           [::1]:631          [::]:*\nLISTEN 0      4096               *:9090            *:*';
  const SS_SCOPE = ['모든 주소에서 연결을 기다린다 (다른 PC에서 연결되는지는 별도로 검사한다)', '이 VM 안에서만 받는다 (127.0.0.1 또는 [::1])', '이 출력에 22번이 없다', '지정된 VM 주소에서 연결을 기다린다'];
  const ssLoopOnly = res => res.values.ports.filter(p => { const s = analyzer().ssPort(res, p); return s.state === 'listening' && s.scope === 'loopback'; });
  CARDS['ss'] = {
    no: '1-7',
    title: 'ss -lnt — 이 VM이 연결을 기다리는 주소와 포트 찾기',
    question: 'LISTEN 줄에서 어떤 주소와 포트를 읽을 수 있는가? 그중 이 VM 안에서만 연결을 기다리는 포트는 무엇인가?',
    why: '서비스에 접속이 안 되면 먼저 VM 안에서 해당 포트가 어느 주소로 연결을 기다리는지 확인한다. Windows PC에서 그 포트까지 실제로 연결되는지는 1-9에서 따로 검사한다.',
    terms: {
      question: [
        ['포트와 TCP', '포트는 한 장비 안에서 어느 프로그램에게 갈지 정하는 번호이고, TCP는 데이터를 주고받기 전에 먼저 연결을 맺는 방식이다. 시작하기 페이지의 \'네트워크 기초 지도\'와 1-5 참고.'],
      ],
      reading: [
        ['LISTEN', '서버 프로그램이 연결을 받으려고 포트를 열어 두고 기다리는 상태다. 가게가 문을 열어 두고 손님을 기다리는 것과 같다. 이 줄이 있어야 그 포트로 들어오는 연결을 받을 수 있다.'],
        ['0.0.0.0과 [::]와 *', '0.0.0.0은 이 VM의 모든 IPv4 주소, [::]는 모든 IPv6 주소에서 기다린다는 뜻이다. *는 특정 주소 하나에 한정하지 않고 기다린다는 표시다. 127.0.0.1과 [::1]은 VM 자신을 가리킨다.'],
        ['sshd와 데몬', '데몬은 화면 없이 뒤에서 계속 돌아가며 요청을 기다리는 프로그램이다. 이름 끝의 d가 daemon(데몬)의 d이고, sshd는 SSH 접속을 받는 데몬이다. 0-4의 systemctl이 켜고 끄는 서비스가 이런 프로그램이다.'],
        ['CUPS', '리눅스에서 인쇄를 맡는 프로그램이다. 631번 포트를 쓰며, 이 실습과는 관계가 없다.'],
        ['Cockpit', '웹 브라우저로 서버 상태를 보고 관리할 수 있게 해 주는 프로그램이다. 9090번 포트를 쓴다. 작성자의 VM에서는 이 포트로 연결을 기다리고 있었지만 이 실습에서는 쓰지 않는다.'],
      ],
    },
    place: 'ssh-vm',
    command: () => 'ss -lnt',
    lead: '1-1과 같은 창(SSH로 VM에 접속한 PowerShell 창)에서 <code>ss -lnt</code>를 입력하고 Enter를 누른다.',
    parts: [
      ['ss', 'socket statistics의 줄임말이다. 소켓을 보여준다. 소켓은 프로그램이 네트워크로 주고받기 위해 여는 통로다. 주소와 포트 번호로 구분한다. 포트는 한 장비 안에서 어느 프로그램에게 가는 연결인지 나누는 번호다(예: SSH는 보통 22).'],
      ['-l', 'listening의 l이다. 연결을 기다리는(LISTEN) 소켓만 보여준다. 이 옵션이 없으면 기다리는 소켓은 빠진다.'],
      ['-n', 'numeric의 n이다. 포트를 ssh 같은 서비스 이름으로 바꾸지 않고 22 같은 숫자 그대로 보여준다.'],
      ['-t', 'tcp의 t다. TCP 소켓만 보여준다. TCP는 연결을 먼저 맺은 뒤 주고받는 방식이고, SSH와 웹(HTTPS)이 이 방식을 쓴다.'],
    ],
    values: () => '바꿀 값이 없다. 그대로 입력한다. <code>-lnt</code>는 <code>-l -n -t</code> 세 옵션을 한데 붙여 쓴 것이다.',
    ends: '결과를 보여주고 바로 끝난다. 프롬프트가 다시 나타나면 끝난 것이다.',
    copy: {
      from: '<code>State</code>로 시작하는 제목 줄.',
      to: '마지막 <code>LISTEN</code> 줄. 작성자의 VM에서는 <code>*:9090</code>이 있는 줄이 마지막이었다. 줄 수는 VM마다 다르므로 빠짐없이 모두 복사한다.',
      extra: '제목 줄이나 마지막 줄이 빠지면 앱은 \'일부 누락 의심\'으로 표시하고, 목록에 없는 포트를 "기다리지 않는다"고 단정하지 않는다.',
      fail: '<code>ss: command not found</code>가 나오면 그 줄을 복사한다.',
    },
    pasteLabel: '내 Linux 출력',
    expect: 'ss',
    gradeOn: ['partial'],
    example: {
      shown: [{ text: SAMPLE_SS }],
      output: '[jin@localhost ~]$ ss -lnt\n' + SAMPLE_SS,
      shownNote: '아래는 작성자의 VM에서 실제로 나온 출력이다. 내 VM에서 기다리는 포트는 다를 수 있다.',
      note: '아래 출력은 예시다. 내 VM에서 기다리는 포트는 다를 수 있다.',
    },
    reading: [
      '제목 줄 아래 한 줄이 연결을 기다리는 소켓 하나다. <code>State</code>의 <code>LISTEN</code>은 연결을 기다리는 중이라는 뜻이다. <code>Recv-Q</code>와 <code>Send-Q</code>는 이 실습에서 읽지 않는다.',
      '<code>Local Address:Port</code>가 이 VM에서 기다리는 주소와 포트다. 마지막 콜론(:) 뒤가 포트 번호다. <code>Peer Address:Port</code>는 연결해 올 상대인데, 아직 정해지지 않아 <code>*</code>로 나온다.',
      '<code>0.0.0.0:22</code>: 0.0.0.0은 이 VM의 모든 IPv4 주소라는 뜻이다. 예시에서는 22번 포트가 모든 IPv4 주소에서 연결을 기다린다. SSH가 보통 22번을 쓰지만 이 표에는 프로그램 이름이 나오지 않는다.',
      '<code>127.0.0.1:631</code>: 127.0.0.1은 이 VM 자기 자신을 가리키는 주소(loopback)다. 이 포트는 이 VM 안에서 온 연결만 받고, 다른 PC의 연결은 받지 않는다. 631은 인쇄 서비스(CUPS)가 쓰는 포트다.',
      '<code>[::]:22</code>와 <code>[::1]:631</code>: 대괄호 안은 IPv6 주소다. <code>[::]</code>는 모든 IPv6 주소, <code>[::1]</code>은 IPv6의 자기 자신 주소다. 앞의 두 줄과 같은 내용을 IPv6로도 기다린다는 뜻이다.',
      '<code>*:9090</code>: <code>*</code>는 특정 주소 하나에 한정하지 않고 기다린다는 뜻이다. 9090은 0-4에서 SSH로 접속했을 때 <code>Web console: https://...:9090/</code>으로 안내된 웹 관리 화면(Cockpit)의 포트다.',
    ],
    questions: [
      { key: 'ss.ports', label: 'LISTEN 상태로 기다리는 포트 번호를 모두 적는다. (쉼표로 구분, 같은 번호는 한 번만)', placeholder: '예: 22, 631' },
      { key: 'ss.scope22', label: '22번 포트는 어느 주소에서 연결을 기다리는가?', choices: SS_SCOPE },
      { key: 'ss.loop', label: '이 VM 안에서만(127.0.0.1 또는 [::1]) 기다리는 포트 번호는 무엇인가? 없으면 "없음"이라고 적는다.', placeholder: '포트 번호 또는 없음' },
    ],
    fixes: [
      ['partial', '제목 줄(<code>State ...</code>)이 없거나 마지막 줄이 잘렸다: 출력 일부만 붙여 넣은 것이다. 목록에 없는 포트를 "기다리지 않는다"고 단정하지 않는다. 제목 줄부터 마지막 LISTEN 줄까지 다시 복사한다.'],
      ['no22', '전체 목록에 22번 LISTEN 줄이 없으면 현재 VM에서 TCP 22번으로 기다리는 소켓이 없는 것이다. SSH를 쓸 때는 VM 터미널에서 <code>systemctl status sshd</code>로 서비스 상태를 확인한다.'],
      ['loop', '<code>127.0.0.1:포트</code>나 <code>[::1]:포트</code>로만 기다리는 포트가 있다: 그 포트는 이 VM 안에서 온 연결만 받는다.'],
    ],
    fixFor: res => (res.status === 'partial' ? 'partial' : res.status !== 'ok' ? null
      : analyzer().ssPort(res, '22').state === 'not-listening' ? 'no22' : ssLoopOnly(res).length ? 'loop' : null),
    next: 'nc',
  };
  RULES['ss.ports'] = res => {
    if (res.status !== 'ok') return { skip: '출력 일부가 빠졌을 수 있어 포트 목록을 채점하지 않는다. 목록에 없는 포트가 없다고 단정하지 않는다.' };
    const ports = res.values.ports;
    if (!ports.length) return { skip: 'LISTEN 줄이 없어 채점하지 않는다.' };
    return {
      type: 'set', accept: [ports.join(',')], show: ports.join(', '), lines: res.values.listeners.map(x => x.line),
      explain: '각 LISTEN 줄의 Local Address:Port에서 마지막 콜론 뒤 숫자가 포트다. IPv4 줄과 IPv6 줄에 같은 포트가 두 번 나오면 한 번만 센다.',
    };
  };
  RULES['ss.scope22'] = res => {
    const s = analyzer().ssPort(res, '22');
    if (s.state === 'unknown') return { skip: s.reason };
    if (res.status === 'partial' && s.scope !== 'all') return { skip: '다른 수신 주소의 22번 줄이 빠졌을 수 있어 전체 수신 범위는 채점하지 않는다.' };
    const show = s.state === 'not-listening' ? SS_SCOPE[2] : { loopback: SS_SCOPE[1], all: SS_SCOPE[0], specific: SS_SCOPE[3] }[s.scope];
    return {
      type: 'choice', accept: [show], show, lines: s.lines,
      explain: s.reason + (s.scope === 'all' ? ' 0.0.0.0은 VM의 모든 IPv4 주소, [::]는 모든 IPv6 주소를 가리킨다.' : '') +
        ' Windows PC에서 VM의 22번 포트에 연결되는지는 1-9에서 Test-NetConnection으로 검사한다.',
    };
  };
  RULES['ss.loop'] = res => {
    if (res.status !== 'ok') return { skip: '출력 일부가 빠졌을 수 있어 채점하지 않는다.' };
    const loop = ssLoopOnly(res);
    return {
      type: 'set', accept: loop.length ? [loop.join(',')] : ['없음', '없다', 'none', '-'], show: loop.length ? loop.join(', ') : '없음',
      lines: loop.length ? [].concat.apply([], loop.map(p => analyzer().ssPort(res, p).lines)) : res.values.listeners.map(x => x.line),
      explain: loop.length ? '127.0.0.1이나 [::1]은 이 VM 자기 자신의 주소다. 이 주소로만 기다리는 포트는 이 VM 안에서 온 연결만 받는다. 같은 포트를 0.0.0.0이나 *로도 기다리면 여기에 넣지 않는다.'
        : '이 목록에서 자기 자신을 가리키는 주소로만 기다리는 포트는 없다.',
    };
  };

  // ----- 1-8 nc -vz -w 3 -----
  const SAMPLE_NC_OK = 'Ncat: Version 7.92 ( https://nmap.org/ncat )\nNcat: Connected to 172.16.89.128:22.\nNcat: 0 bytes sent, 0 bytes received in 0.01 seconds.';
  const SAMPLE_NC_RF = 'Ncat: Version 7.92 ( https://nmap.org/ncat )\nNcat: Connection refused.';
  const SAMPLE_NC_TO = 'Ncat: Version 7.92 ( https://nmap.org/ncat )\nNcat: TIMEOUT.';
  const NC_RESULTS = ['Connected (연결 성공)', 'Connection refused. (거절 응답)', 'TIMEOUT. (응답 없음)'];
  const NC_WHERE = ['VM 안에서 VM 자신의 주소로 (VM 내부에서 실행한 검사)', 'VM 안에서 다른 장비로', 'Windows PC에서 VM으로'];
  const selfTarget = (t, env) => !!t && (t === env.ipv4 || /^127\./.test(t) || t === 'localhost' || t === '::1');
  CARDS['nc'] = {
    no: '1-8',
    title: 'nc -vz -w 3 — 지정한 TCP 포트로 연결해 보기',
    question: '이 VM에서 지정한 주소의 TCP 포트로 연결하면 연결 성공, 거절 응답, 응답 없음 가운데 무엇이 나오는가?',
    why: 'ping에 답이 와도 SSH나 웹에 접속되지 않을 수 있다. nc는 지정한 주소와 포트로 TCP 연결이 맺어지는지 검사한다. 연결에 성공해도 로그인이나 서비스 동작은 따로 확인해야 한다.',
    terms: {
      question: [
        ['TCP 연결을 맺는다', '연결 요청을 보내고, 상대가 "받겠다"고 답하고, 다시 확인을 보내는 세 번의 주고받기로 연결이 맺어진다. 이 과정이 끝나야 데이터를 주고받을 수 있다. nc는 이 과정이 끝나는지까지만 확인한다.'],
      ],
      parts: [
        ['Ncat', 'nmap이라는 네트워크 도구 모음을 만든 곳에서 만든 nc다. nc(netcat)는 여러 버전이 있어 옵션과 출력이 조금씩 다르며, 이 교재는 CentOS Stream에 들어 있는 Ncat의 출력을 기준으로 한다.'],
        ['443번 포트', '웹사이트를 암호화해 주고받는 HTTPS가 보통 쓰는 포트다. 작성자의 VM에서는 1-7의 ss -lnt에 443번이 없었기 때문에, 거절 응답이 나오는 예로 썼다.'],
      ],
      reading: [
        ['거절 응답(Connection refused)', 'TCP 연결 요청에 거절 응답이 돌아온 경우다. 해당 포트에서 기다리는 프로그램이 없거나 방화벽이 거절 응답을 보낼 때 나타날 수 있다.'],
        ['응답 없음(TIMEOUT)', '정해 둔 시간 안에 아무 답도 오지 않은 것이다. 상대가 꺼졌거나 주소가 틀려 요청이 닿지 못할 때, 또는 방화벽이 요청을 조용히 버리도록 설정되어 있을 때 이렇게 나온다. 그래서 응답 없음만으로는 어디서 막혔는지 알 수 없다.'],
      ],
    },
    place: 'ssh-vm',
    commands: env => [
      { label: '이 VM 자신의 22번(SSH) 포트', cmd: 'nc -vz -w 3 ' + val(env.ipv4, 'VM주소') + ' 22' },
      { label: '이 VM 자신의 443번(HTTPS) 포트', cmd: 'nc -vz -w 3 ' + val(env.ipv4, 'VM주소') + ' 443' },
      { label: '응답하지 않는 주소의 22번 포트', cmd: 'nc -vz -w 3 192.0.2.1 22' },
    ],
    needs: env => (env.ipv4 ? [] : ['VM주소']),
    lead: '1-1과 같은 창(SSH로 VM에 접속한 PowerShell 창)에서 아래 세 명령을 하나씩 실행한다.',
    parts: [
      ['nc', '지정한 주소와 포트로 TCP 연결을 맺어 보는 명령이다. CentOS Stream의 nc는 Ncat이라는 프로그램이고, 0-3에서 설치한 nmap-ncat 패키지에 들어 있다.'],
      ['-v', 'verbose(자세히)의 v다. 연결이 됐는지, 왜 안 됐는지를 화면에 알려 준다. 이 옵션이 없으면 결과 줄이 나오지 않는다.'],
      ['-z', '연결이 되는지만 확인하고 데이터는 주고받지 않는다. 그래서 연결되면 바로 끊고 끝난다.'],
      ['-w 3', '연결을 기다리는 시간을 3초로 정한다. 3초 안에 연결되지 않으면 포기하고 끝난다.'],
      ['대상 IP와 포트', '연결할 장비의 주소와 포트 번호다. (1)(2)는 이 VM 자신의 주소, (3)의 192.0.2.1은 문서와 예제에 쓰도록 떼어 둔 주소라 응답하는 장비가 없다.'],
    ],
    values: env => env.ipv4
      ? '(1)(2)의 <code>' + env.ipv4 + '</code>는 0-2에서 저장한 내 VM의 IP다. 자동으로 채웠다.'
      : '(1)(2)의 <code>VM주소</code>는 0-2나 1-1에서 확인한 내 VM의 IPv4 주소로 바꾼다. 저장하면 자동으로 채워진다.',
    ends: '연결되거나 거절되면 바로 끝난다. 응답이 없으면 <code>-w 3</code>으로 정한 3초를 기다린 뒤 <code>TIMEOUT.</code>을 출력하고 끝난다.',
    copy: {
      from: 'SSH로 접속한 창에서 방금 실행한 <code>nc</code> 명령이 있는 줄.',
      to: '마지막 <code>Ncat:</code> 줄. 연결되면 <code>... bytes received in ... seconds.</code> 줄, 실패하면 <code>Connection refused.</code>나 <code>TIMEOUT.</code> 줄이다.',
      extra: '한 번 실행한 명령과 그 결과만 ‘내 Linux 출력’에 붙여 넣는다. 거절이나 시간 초과 줄에는 포트가 없다. 명령 줄의 마지막 숫자에서 대상 포트를, 그 앞에서 대상 주소를 읽고, Ncat: 결과 줄에서 성공·거절·시간 초과를 구분한다.',
      fail: '<code>nc: command not found</code>가 나오면 그 줄을 복사한다.',
    },
    pasteLabel: '내 Linux 출력',
    expect: 'nc',
    gradeOn: ['fail'],
    example: {
      shown: [{ label: '(1) <code>nc -vz -w 3 172.16.89.128 22</code>', text: SAMPLE_NC_OK }, { label: '(2) <code>nc -vz -w 3 172.16.89.128 443</code>', text: SAMPLE_NC_RF }, { label: '(3) <code>nc -vz -w 3 192.0.2.1 22</code>', text: SAMPLE_NC_TO }],
      output: '[jin@localhost ~]$ nc -vz -w 3 192.168.10.130 443\n' + SAMPLE_NC_RF,
      note: '아래 값(192.168.10.130)은 예시다. 내 VM의 값과 다르다.',
    },
    reading: [
      '<code>Ncat: Version 7.92</code>: 프로그램 이름과 버전이다. 이 nc가 Ncat이라는 표시다.',
      '<code>Ncat: Connected to 172.16.89.128:22.</code>: TCP 연결에 성공했다. 그 포트에서 연결을 기다리는 프로그램이 있다는 뜻이다. <code>-z</code>라서 연결만 확인하고 바로 끊었기 때문에 다음 줄이 <code>0 bytes sent, 0 bytes received</code>다. SSH 로그인까지 된다는 뜻은 아니다.',
      '<code>Ncat: Connection refused.</code>: 연결이 맺어지지 않았고 거절 응답을 받았다. 작성자의 VM에서는 1-7의 LISTEN 목록에도 443번이 없었다.',
      '<code>Ncat: TIMEOUT.</code>: <code>-w 3</code>으로 정한 3초 안에 아무 응답도 받지 못했다. 상대가 꺼졌거나, 중간에서 막혔거나, 주소가 틀렸을 수 있다. 0-4의 ssh에서 본 <code>Connection timed out</code>과 같은 상황이다.',
      '(1)(2)는 VM 안에서 VM 자신의 주소로 연결해 본 <b>VM 내부에서 실행한 검사</b>다. Windows PC에서 VM까지 연결되는지는 이것으로 알 수 없다. 그것은 1-9의 Test-NetConnection으로 검사한다.',
    ],
    questions: [
      { key: 'nc.result', label: '이 검사의 결과는 무엇인가?', choices: NC_RESULTS },
      { key: 'nc.port', label: '검사한 포트 번호는 무엇인가?', placeholder: '숫자' },
      { key: 'nc.where', label: '이 검사는 어디에서 어디로 연결해 본 것인가?', choices: NC_WHERE },
    ],
    fixes: [
      ['refused', '<code>Ncat: Connection refused.</code>: VM 자신을 검사했다면 1-7의 <code>ss -lnt</code> 목록에서 명령에 쓴 포트가 어느 주소로 기다리는지 확인한다. 거절 응답만으로 원인을 특정할 수 없다.'],
      ['timeout', '<code>Ncat: TIMEOUT.</code>: 3초 안에 아무 응답이 없었다. 주소가 맞는지, 상대가 켜져 있는지 확인한다. 방화벽이 연결을 조용히 버리는 경우에도 이렇게 나온다.'],
      ['noroute', '<code>Ncat: No route to host.</code>: 그 주소로 가는 길이 없다는 알림을 받았다. 주소가 맞는지, 1-3의 경로가 맞는지 확인한다.'],
      ['notfound', '<code>nc: command not found</code>: 이 명령을 실행할 도구가 없다. 0-3의 <code>sudo dnf install -y nmap-ncat</code>으로 설치하거나, 이 카드를 \'예시로 연습\'으로 진행한다.'],
    ],
    fixFor: res => (res.status === 'notfound' ? 'notfound' : { refused: 'refused', timeout: 'timeout', 'no-route': 'noroute' }[res.outcome] || null),
    readNote: (res, env) => (res.values && selfTarget(res.values.target, env)
      ? 'VM 내부에서 실행한 검사: 이 VM이 자기 자신의 주소(' + res.values.target + ')로 연결해 본 결과다. Windows PC에서 VM까지 연결되는지는 1-9의 Test-NetConnection으로 검사한다.' : null),
    next: 'tnc',
  };
  RULES['nc.result'] = res => {
    const o = res.outcome;
    const show = o === 'connected' ? NC_RESULTS[0] : o === 'refused' ? NC_RESULTS[1] : o === 'timeout' ? NC_RESULTS[2] : null;
    if (!show) return { skip: '이 결과(' + (o || '알 수 없음') + ')는 세 보기에 없어 채점하지 않는다. 위의 \'이렇게 나오면\'을 본다.' };
    return {
      type: 'choice', accept: [show], show, lines: res.evidence.outcome || [],
      explain: o === 'connected' ? 'Connected to 줄은 TCP 연결에 성공했다는 뜻이다. 그 포트에서 기다리는 프로그램이 있다.'
        : o === 'refused' ? res.message
        : 'TIMEOUT.은 정한 시간(-w 3) 안에 아무 응답도 받지 못했다는 뜻이다. 거절 응답과 달리 상대까지 닿았는지 알 수 없다.',
    };
  };
  RULES['nc.port'] = res => {
    const p = res.values.port;
    if (!p) return { skip: '출력에 포트 번호가 없다. 명령 줄까지 함께 복사하면 채점한다.' };
    return {
      type: 'number', accept: [String(p)], show: String(p), lines: res.values.outcome === 'connected' ? res.evidence.outcome || [] : [res.command ? '$ ' + res.command : ''].filter(Boolean),
      explain: res.values.outcome === 'connected' ? 'Connected to 주소:포트 줄에서 마지막 콜론 뒤가 포트 번호다.' : '실패하면 출력에 포트가 나오지 않는다. 명령 줄의 마지막 숫자가 검사한 포트다.',
    };
  };
  RULES['nc.where'] = (res, ctx) => {
    const t = res.values.target;
    if (!t) return { skip: '어느 주소를 검사했는지 출력에 없다. 명령 줄까지 함께 복사하면 채점한다.' };
    const self = selfTarget(t, ctx.env);
    const show = self ? NC_WHERE[0] : NC_WHERE[1];
    return {
      type: 'choice', accept: [show], show, lines: res.evidence.outcome || [],
      explain: (self ? t + '는 이 VM 자신의 주소다. 그래서 VM 내부에서 실행한 검사다.' : t + '는 이 VM의 주소가 아니다. VM 안에서 다른 장비로 연결해 본 것이다.') +
        ' nc는 VM 안에서 실행했으므로 Windows PC에서 시작한 연결이 아니다. Windows에서 VM까지는 1-9의 Test-NetConnection으로 검사한다.',
    };
  };

  // ----- 1-9 Test-NetConnection (Windows) -----
  const SAMPLE_TNC_OK = 'ComputerName     : 172.16.89.128\nRemoteAddress    : 172.16.89.128\nRemotePort       : 22\nInterfaceAlias   : VMware Network Adapter VMnet8\nSourceAddress    : 172.16.89.1\nTcpTestSucceeded : True';
  const SAMPLE_TNC_FAIL = 'TCP connect to (172.16.89.128 : 443) failed\nComputerName           : 172.16.89.128\nRemoteAddress          : 172.16.89.128\nRemotePort             : 443\nInterfaceAlias         : VMware Network Adapter VMnet8\nSourceAddress          : 172.16.89.1\nPingSucceeded          : True\nPingReplyDetails (RTT) : 1 ms\nTcpTestSucceeded       : False';
  const TNC_LOGIN = ['말할 수 없다 (TCP 연결이 되는지만 확인했다)', '말할 수 있다'];
  CARDS['tnc'] = {
    no: '1-9',
    title: 'Test-NetConnection — Windows PC에서 VM의 TCP 포트로 연결해 보기',
    question: 'Windows PC에서 VM의 22번(SSH) 포트와 443번(HTTPS) 포트로 TCP 연결이 되는가? 연결이 된다는 것은 어디까지를 뜻하는가?',
    why: '서버 안에서 되는 것과 실제 사용자 자리에서 되는 것은 다를 수 있다. 1-8의 (1)과 (2)는 VM에서 자기 주소로, (3)은 VM에서 다른 주소로 검사했다. 이 결과에는 바깥에서 VM으로 들어오는 길의 문제(방화벽, 경로)는 드러나지 않을 수 있다. 그래서 사용자 쪽인 Windows PC에서 서버(VM)까지 직접 연결해 본다. 다만 TCP 연결 성공은 그 포트까지 연결이 맺어진다는 뜻일 뿐, 로그인 성공은 아니다.',
    terms: {
      parts: [
        ['PowerShell 명령(cmdlet)', 'PowerShell의 명령은 Test-NetConnection처럼 \'동사-명사\' 모양의 이름을 쓰고, 이런 명령을 흔히 cmdlet(커맨드렛)이라고 부른다. 엄밀히 Test-NetConnection은 함수(Function) 형태로 들어 있지만 쓰는 방법은 같다. 대문자와 소문자를 가리지 않는다.'],
      ],
      reading: [
        ['InterfaceAlias', 'Windows가 네트워크 장치마다 붙인 이름이다. 여기서는 이 연결에 어느 장치를 썼는지 알려 준다.'],
        ['VMnet8', 'VMware가 NAT 방식에 쓰는 가상 네트워크다. VMware Network Adapter VMnet8은 Windows PC를 그 네트워크에 연결하는 가상 장치다. 1-6 참고.'],
        ['SourceAddress', '출발 주소다. 이 연결을 보낸 Windows 쪽 장치(InterfaceAlias)의 주소이고, VM 쪽에서 보면 연결해 온 상대의 주소다.'],
        ['PingSucceeded', 'TCP 연결에 실패하면 Test-NetConnection이 ping도 함께 해 보고 그 결과를 보여준다. True면 ICMP 응답을 받았다는 뜻이고, False여도 1-6처럼 방화벽 때문일 수 있다. 그 아래 PingReplyDetails (RTT)는 그 ping의 왕복 시간이다.'],
      ],
    },
    place: 'windows',
    commands: env => [
      { label: 'VM의 22번(SSH) 포트', cmd: 'Test-NetConnection ' + val(env.ipv4, 'VM주소') + ' -Port 22' },
      { label: 'VM의 443번(HTTPS) 포트', cmd: 'Test-NetConnection ' + val(env.ipv4, 'VM주소') + ' -Port 443' },
    ],
    needs: env => (env.ipv4 ? [] : ['VM주소']),
    lead: '이번 명령은 VM 안이 아니라 Windows PC에서 실행한다. SSH로 접속한 창이라면 <code>exit</code>로 접속을 끝내거나, PowerShell 창을 하나 더 연다. 프롬프트가 <code>PS C:\\...&gt;</code>인지 확인하고 아래 두 명령을 하나씩 실행한다.',
    parts: [
      ['Test-NetConnection', 'Windows PowerShell에 들어 있는 연결 진단 명령이다. 대상 컴퓨터로 연결해 보고 결과를 표로 보여준다. VM 안(리눅스)에는 없는 명령이다.'],
      ['VM 주소', '연결해 볼 대상 컴퓨터의 주소다. 내 VM의 IPv4 주소를 넣는다.'],
      ['-Port 22', '연결해 볼 대상 컴퓨터의 TCP 포트 번호다. 이 옵션을 주면 그 포트로 TCP 연결을 시도한다. 이 옵션이 없으면 ping만 해 본다.'],
    ],
    values: env => env.ipv4
      ? '<code>' + env.ipv4 + '</code>는 0-2에서 저장한 내 VM의 IP다. 자동으로 채웠다.'
      : '<code>VM주소</code>는 0-2나 1-1에서 확인한 내 VM의 IPv4 주소로 바꾼다. 저장하면 자동으로 채워진다.',
    ends: '결과 표가 나오고 <code>PS C:\\...&gt;</code> 프롬프트가 다시 나타나면 끝난 것이다. 연결이 되면 몇 초 안에 끝난다. 연결에 실패하면 응답을 기다리느라 더 오래 걸리고, 그동안 창 위쪽에 진행 표시가 잠깐 보일 수 있다.',
    copy: {
      from: '<code>TCP connect to (...) failed</code> 같은 경고 줄이 있으면 그 줄부터, 없으면 <code>ComputerName</code> 줄부터. 한국어 Windows에서는 경고 줄 앞에 <code>경고:</code>가 붙을 수 있다.',
      to: '<code>TcpTestSucceeded</code> 줄.',
      extra: '명령 하나의 출력만 붙여 넣는다. 위아래의 빈 줄은 함께 복사되어도 괜찮다.',
      fail: '<code>... 용어가 ... 인식되지 않습니다</code>나 <code>command not found</code>가 나오면 그 줄을 복사한다. 실행 위치가 틀렸을 수 있다.',
    },
    pasteLabel: '내 PowerShell 출력',
    expect: 'tnc',
    gradeOn: ['fail'],
    example: {
      shown: [{ label: '(1) <code>Test-NetConnection 172.16.89.128 -Port 22</code>', text: SAMPLE_TNC_OK }, { label: '(2) <code>Test-NetConnection 172.16.89.128 -Port 443</code>', text: SAMPLE_TNC_FAIL }],
      output: 'PS C:\\Users\\user> Test-NetConnection 192.168.10.130 -Port 22\n' + toExample(SAMPLE_TNC_OK),
      note: '아래 값(192.168.10.130, 192.168.10.1)은 예시다. 내 VM과 Windows PC의 값과 다르다.',
    },
    reading: [
      '<code>ComputerName</code>과 <code>RemoteAddress</code>는 연결해 본 대상, <code>RemotePort</code>는 연결해 본 포트다.',
      '<code>InterfaceAlias : VMware Network Adapter VMnet8</code>은 Windows PC가 이 연결에 쓴 네트워크 장치다. VMware가 Windows에 만들어 준 장치다. <code>SourceAddress : 172.16.89.1</code>은 연결을 보낸 Windows 쪽 주소다. 1-6에서 ping을 보낸 Windows PC 주소와 같다.',
      '<code>TcpTestSucceeded : True</code>: Windows PC에서 VM의 22번 포트로 TCP 연결에 성공했다. 1-8의 nc는 VM 안에서 자기 자신에게 연결해 본 것이고, 이것은 Windows에서 VM까지 연결해 본 것이다. 다만 TCP 연결 성공일 뿐 SSH 로그인 성공이 아니다. 로그인은 0-4처럼 ssh로 계정과 비밀번호를 넣어야 확인된다.',
      '<code>TCP connect to (172.16.89.128 : 443) failed</code>와 <code>TcpTestSucceeded : False</code>: 443번 포트로는 연결하지 못했다. 거절됐는지, 응답이 없었는지는 이 결과만으로 구분되지 않는다. 연결에 실패하면 ping도 해 보고 그 결과를 <code>PingSucceeded</code>로 함께 보여준다. <code>PingSucceeded : True</code>이므로 VM까지는 닿는다. 1-7의 <code>ss -lnt</code>에 443번 LISTEN 줄이 없던 것과 맞는다.',
    ],
    questions: [
      { key: 'tnc.tcp', label: 'TcpTestSucceeded 값은 무엇인가?', choices: ['True', 'False'] },
      { key: 'tnc.source', label: '연결을 보낸 Windows 쪽 주소(SourceAddress)는 무엇인가?', placeholder: 'IPv4 주소' },
      { key: 'tnc.login', label: '이 결과만으로 SSH 로그인까지 성공한다고 말할 수 있는가?', choices: TNC_LOGIN },
    ],
    fixes: [
      ['tcpfail', '<code>TcpTestSucceeded : False</code>: Windows PC에서 그 포트로 TCP 연결을 맺지 못했다. 거절됐는지 응답이 없었는지는 이 결과만으로 구분되지 않는다. VM 안에서 1-7의 <code>ss -lnt</code>로 그 포트를 기다리는지 확인한다. 443처럼 기다리는 프로그램이 없는 포트라면 실패가 정상이다.'],
      ['pingfail', '<code>TcpTestSucceeded : False</code>와 <code>PingSucceeded : False</code>: TCP 연결도 ping 응답도 없었다. 주소가 맞는지, VM이 켜져 있는지 확인한다. ping만 실패한 것으로는 장애라고 단정하지 않는다.'],
      ['noport', '<code>RemotePort</code>와 <code>TcpTestSucceeded</code> 줄 없이 <code>PingSucceeded</code>만 있다: <code>-Port</code> 없이 실행해 ping만 했다. <code>-Port 22</code>를 붙여 다시 실행한다.'],
      ['wrongplace', '<code>Test-NetConnection: command not found</code>: Test-NetConnection은 Windows PowerShell 명령이다. VM 안(SSH로 접속한 창)에서 실행했다. <code>exit</code>로 접속을 끝내고 <code>PS C:\\...&gt;</code> 프롬프트에서 다시 실행한다.'],
    ],
    fixFor: res => (res.status === 'notfound' ? 'wrongplace'
      : res.outcome === 'tcp-fail' ? (res.values.pingSucceeded === false ? 'pingfail' : 'tcpfail')
      : res.outcome === 'ping-ok' || res.outcome === 'ping-fail' ? 'noport' : null),
    readNote: (res, env) => (res.values && res.values.remoteAddress && res.values.remoteAddress === env.ipv4
      ? 'Windows PC에서 내 VM(' + env.ipv4 + ')으로 검사한 결과다. 1-8의 nc(VM 내부에서 실행한 검사)와 달리 Windows에서 VM까지의 TCP 연결을 확인했다.' : null),
    next: 'traceroute',
  };
  RULES['tnc.tcp'] = res => {
    const v = res.values;
    if (v.tcpTestSucceeded == null) return { skip: 'TcpTestSucceeded 줄이 없다. -Port를 붙여 실행했는지 확인한다.' };
    const show = v.tcpTestSucceeded ? 'True' : 'False';
    return {
      type: 'choice', accept: [show], show, lines: (res.evidence.tcpTestSucceeded || []).concat(res.evidence.warnings || []),
      explain: v.tcpTestSucceeded ? 'True는 Windows PC에서 ' + v.remoteAddress + '의 TCP ' + v.remotePort + '번으로 연결에 성공했다는 뜻이다.'
        : 'False는 TCP ' + v.remotePort + '번으로 연결하지 못했다는 뜻이다. 위의 TCP connect to ... failed 줄도 같은 내용이다.',
    };
  };
  RULES['tnc.source'] = res => {
    const s = res.values.sourceAddress;
    if (!s) return { skip: 'SourceAddress 줄이 없어 채점하지 않는다.' };
    return {
      type: 'ip', accept: [s], show: s, lines: res.evidence.sourceAddress || [],
      explain: 'SourceAddress는 이 연결을 보낸 Windows 쪽 주소다. InterfaceAlias(' + (res.values.interfaceAlias || '') + ') 장치의 주소다. VMware NAT에서는 보통 VM 네트워크의 .1이다.',
    };
  };
  RULES['tnc.login'] = res => ({
    type: 'choice', accept: [TNC_LOGIN[0]], show: TNC_LOGIN[0], lines: res.evidence.tcpTestSucceeded || [],
    explain: 'Test-NetConnection은 TCP 연결이 맺어지는지만 본다. TcpTestSucceeded : True여도 계정이나 비밀번호가 맞는지, SSH 로그인이 되는지는 확인하지 않았다. 로그인은 0-4처럼 ssh로 접속해 봐야 안다.',
  });

  // ----- 1-10 traceroute -n -----
  const starHops = (from, to) => { const a = []; for (let i = from; i <= to; i++) a.push((i < 10 ? ' ' : '') + i + '  * * *'); return a.join('\n'); };
  const SAMPLE_TR_GW = 'traceroute to 172.16.89.2 (172.16.89.2), 30 hops max, 60 byte packets\n' + starHops(1, 30);
  const SAMPLE_TR_OUT = 'traceroute to 8.8.8.8 (8.8.8.8), 30 hops max, 60 byte packets\n 1  172.16.89.2  0.581 ms  0.236 ms  0.086 ms\n' + starHops(2, 30);
  // [직접 만든 예시] 비교용: 목적지까지 응답이 돌아온 경우 (문서용 주소 203.0.113.0/24, 198.51.100.0/24 사용)
  const MADE_TR_REACHED = 'traceroute to 203.0.113.10 (203.0.113.10), 30 hops max, 60 byte packets\n 1  172.16.89.2  0.512 ms  0.301 ms  0.288 ms\n 2  * * *\n 3  198.51.100.1  8.104 ms  7.992 ms  8.051 ms\n 4  203.0.113.10  9.870 ms  9.802 ms  9.911 ms';
  const TR_SEEN = ['목적지 응답 확인', '중간 홉만 응답 (붙여 넣은 범위)', '응답한 홉이 하나도 없다 (모두 *)', '도달 불가(!H) 알림으로 종료'];
  const TR_JUDGE = ['목적지가 응답해 닿는 것을 확인했다', '주어진 출력만으로 판정하기 어렵다'];
  CARDS['traceroute'] = {
    no: '1-10',
    title: 'traceroute -n — 홉 번호, 응답한 IP, 왕복 시간, * 읽기',
    question: '목적지까지 가는 길에 어떤 장비가 응답하는가? 응답이 * 로만 나오면 무엇을 말할 수 있고 무엇을 말할 수 없는가?',
    why: '목적지까지 가는 길에서 어디까지 응답이 오는지 보면, 문제가 생긴 위치가 내 쪽 가까이인지 먼 곳인지 짐작할 수 있다. 다만 확인 패킷에 응답하지 않는 장비도 많아서, * 만으로 길이 끊겼다고 단정하지 않는다. 알 수 있는 것은 응답을 돌려준 장비의 주소와 왕복 시간까지이고, 응답하지 않은 홉에서 무슨 일이 있었는지는 알 수 없다. 그래서 1-6 ping, 1-8 nc 결과와 함께 읽는다.',
    terms: {
      parts: [
        ['홉', '목적지까지 가는 길에 거쳐 가는 장비 하나하나다. 시작하기 페이지의 \'네트워크 기초 지도\'(경로와 홉) 참고.'],
        ['라우터', '패킷을 받아 목적지 쪽의 다음 장비로 넘겨 주는 장비다. 1-3의 게이트웨이도 라우터의 하나다. traceroute의 홉 줄에 나오는 주소는 대부분 이런 장비의 주소다.'],
        ['TTL을 1씩 늘리는 이유', 'TTL은 거칠 수 있는 장비 수의 한도이고, 장비를 하나 지날 때마다 1씩 준다(0-2 참고). TTL을 1로 보내면 첫 번째 장비에서 0이 되어 그 장비가 알림을 돌려보내고, 2로 보내면 두 번째 장비가 돌려보낸다. 이렇게 1씩 늘려 가면 길 위의 장비를 가까운 순서대로 하나씩 알아낼 수 있다.'],
      ],
      reading: [
        ['30 hops max', 'TTL을 최대 30까지 늘려 본다는 뜻이다. 30은 기본값이고, 그 안에 목적지가 응답하지 않으면 30번 홉까지 출력하고 끝난다.'],
        ['60 byte packets', 'IP 머리말까지 포함한 확인 패킷 하나의 전체 크기가 60바이트라는 뜻이다. 이 실습에서는 읽지 않는다.'],
        ['* (별표)', '확인 패킷 하나에 대해 정해진 시간 안에 응답이 오지 않았다는 표시다. 한 홉에 세 번 보내므로 세 번 모두 없으면 * * *로 나온다. 알림을 돌려보내지 않도록 설정된 장비도 많아서, 별표는 \'응답이 없었다\'는 뜻일 뿐 \'길이 끊겼다\'는 뜻이 아니다.'],
        ['왕복 시간(ms)', '확인 패킷을 보내고 그 홉의 알림을 받기까지 걸린 시간이다. ms는 밀리초(0-2 참고)다.'],
      ],
    },
    place: 'ssh-vm',
    commands: env => [
      { label: '같은 네트워크의 기본 게이트웨이', cmd: 'traceroute -n ' + val(env.gateway, '게이트웨이주소') },
      { label: '인터넷 주소 (구글 공개 DNS 서버)', cmd: 'traceroute -n -w 2 8.8.8.8' },
    ],
    needs: env => (env.gateway ? [] : ['게이트웨이주소']),
    lead: '1-1과 같은 창(SSH로 VM에 접속한 PowerShell 창)에서 아래 두 명령을 하나씩 실행한다. 끝날 때까지 시간이 걸릴 수 있다.',
    parts: [
      ['traceroute', '목적지까지 패킷이 거쳐 가는 장비들을 차례로 알아보는 명령이다. 패킷에는 TTL(수명) 값이 있어서 장비를 하나 지날 때마다 1씩 줄고, 0이 되면 그 장비가 "시간 초과" 알림을 돌려보낸다. traceroute는 TTL을 1, 2, 3...으로 늘려 가며 보내서, 알림을 돌려준 장비를 한 줄씩 보여준다. 이 장비 하나하나를 홉(hop)이라고 한다. 0-3에서 설치한 traceroute 패키지에 들어 있다.'],
      ['-n', '응답한 장비의 주소를 이름으로 바꾸지 않고 IP 주소 그대로 보여준다. 이름을 찾느라 기다리지 않아 더 빨리 끝난다.'],
      ['-w 2', '확인 패킷 하나의 응답을 최대 2초까지 기다린다. 응답이 없는 홉이 많을 때 덜 기다리게 하려고 (2)에 붙였다.'],
      ['목적지 IP', '길을 알아볼 목적지다. (1)은 1-3에서 찾은 기본 게이트웨이, (2)는 8.8.8.8이다.'],
    ],
    values: env => env.gateway
      ? '(1)의 <code>' + env.gateway + '</code>는 1-3에서 저장한 기본 게이트웨이다. 자동으로 채웠다.'
      : '(1)의 <code>게이트웨이주소</code>는 1-3의 <code>ip route</code>에서 찾은 via 뒤 주소로 바꾼다. 1-3을 채점하면 자동으로 채워진다.',
    ends: '목적지가 응답하거나 최대 홉 수에 이르면 끝난다. 도달 불가 알림을 받고 일찍 끝날 수도 있다. 별표가 나오거나 중간에 !H가 한 번 보여도 VM 프롬프트가 돌아올 때까지 기다린다.',
    copy: {
      from: '<code>traceroute to</code>로 시작하는 첫 줄.',
      to: 'VM 프롬프트가 돌아오면 바로 위의 마지막 홉 줄까지 복사한다. 30번 전에 <code>!H</code>로 끝났다면 그 줄과 돌아온 프롬프트를 함께 복사한다. 작성자의 VM에서는 두 명령 모두 <code>30  * * *</code> 줄이 마지막이었다.',
      extra: '명령 하나의 출력만 붙여 넣는다. 줄이 많아 화면 위로 넘어갔다면 창을 위로 올려 첫 줄부터 복사한다.',
      fail: '<code>traceroute: command not found</code>가 나오면 그 줄을 복사한다.',
    },
    pasteLabel: '내 Linux 출력',
    expect: 'traceroute',
    gradeOn: ['unknown'],
    example: {
      shown: [
        { label: '(1) <code>traceroute -n 172.16.89.2</code> — 게이트웨이', text: SAMPLE_TR_GW },
        { label: '(2) <code>traceroute -n -w 2 8.8.8.8</code>', text: SAMPLE_TR_OUT },
        { label: '비교용 — 목적지까지 응답이 돌아온 경우', text: MADE_TR_REACHED, bar: '직접 만든 예시 · 실제 출력이 아니다' },
      ],
      shownNote: '(1)과 (2)는 작성자의 VM에서 실제로 나온 출력이다. 마지막 비교용 출력은 직접 만든 예시다.',
      output: '[jin@localhost ~]$ traceroute -n -w 2 8.8.8.8\n' + toExample(SAMPLE_TR_OUT),
      note: '아래 값(192.168.10.2)은 예시다. 내 VM의 값과 다르다.',
    },
    reading: [
      '첫 줄 <code>traceroute to 8.8.8.8 (8.8.8.8), 30 hops max, 60 byte packets</code>: 목적지와, 최대 30홉까지 알아본다는 것, 60바이트 크기의 확인 패킷을 보낸다는 것이다.',
      '그 아래 한 줄이 홉 하나다. 맨 앞 숫자가 홉 번호(몇 번째 장비인지)이고, 그 뒤가 응답한 장비의 IP다. 세 번의 검사 결과를 왼쪽부터 읽는다. 답이 온 자리에는 왕복 시간(ms)이, 시간 안에 답을 받지 못한 자리에는 *가 표시된다. 한 줄에 둘이 섞일 수 있다.',
      '<code>* * *</code>: 세 번 모두 정해진 시간 안에 응답이 없었다는 뜻이다. 이 표시만으로 어느 구간에서 요청이나 응답이 빠졌는지 알 수 없다.',
      '(1) 게이트웨이 172.16.89.2는 1-6에서 ping에 응답했는데, traceroute는 30홉 모두 <code>* * *</code>였다. 같은 서브넷에 있으므로 중간 장비 없이 1번 홉에 바로 나와야 할 목적지다. VMware NAT 장치가 traceroute의 확인 패킷에 응답을 돌려주지 않는 것으로 보인다. 이 출력만으로는 판정하기 어렵다.',
      '(2) 8.8.8.8은 1번 홉의 게이트웨이(172.16.89.2)만 응답하고 나머지는 <code>*</code>였다. VMware NAT를 지난 뒤의 장비가 보낸 알림이 VM까지 전달되지 않는 것으로 보인다. 1-6에서 8.8.8.8은 ping에 응답했으므로, 이 출력을 근거로 목적지에 닿지 못했다고 말할 수 없다. "주어진 출력만으로 판정하기 어려움"으로 둔다.',
      '비교용 예시처럼 마지막 줄에 목적지 주소가 나오면 목적지가 응답한 것이다. 2번 홉에서는 답을 받지 못했지만 3번 홉과 목적지에서는 받았다. 2번 줄의 별표만 보고 그곳에서 길이 끊겼다고 판단할 수 없다.',
    ],
    questions: [
      { key: 'tr.target', label: '목적지 IP는 무엇인가? (traceroute to 줄의 괄호 안)', placeholder: 'IPv4 주소' },
      { key: 'tr.hop1', label: '1번 홉에서 응답한 주소는 무엇인가? 1번 홉이 * * *이면 "*"라고 적는다.', placeholder: 'IPv4 주소 또는 *' },
      { key: 'tr.seen', label: '이 출력에서 보이는 것은 무엇인가?', choices: TR_SEEN },
      { key: 'tr.judge', label: '이 출력만으로 목적지까지 닿는지 판정할 수 있는가?', choices: TR_JUDGE },
    ],
    fixes: [
      ['allstar', '모든 홉이 <code>* * *</code>다: 응답한 장비가 하나도 없다. VMware NAT 환경에서는 게이트웨이처럼 ping에 응답하는 주소도 이렇게 나올 수 있다. 장애라고 단정하지 않고 "주어진 출력만으로 판정하기 어려움"으로 둔다. 1-6의 ping이나 1-8의 nc처럼 다른 방법으로 확인한다.'],
      ['midonly', '중간 홉만 응답하고 목적지는 나오지 않았다: VMware NAT 환경에서는 게이트웨이 너머의 응답이 VM에 전달되지 않아 흔히 이렇게 나온다. 목적지에 닿지 못했다고 단정하지 않는다.'],
      ['reached', '마지막에 목적지 주소가 나왔다: 목적지가 응답했다. 중간에 <code>* * *</code>인 홉이 있어도 그 너머의 목적지에서 답을 받은 검사다.'],
      ['unreachable', '<code>!H</code>는 목적지 장비에 닿을 수 없다는 알림이다. 이 검사에서 목적지의 정상 응답은 확인되지 않았다.'],
      ['uncertain', 'VM 화면과 붙여 넣은 마지막 홉을 대조한다. 프롬프트가 돌아왔다면 그 줄도 함께 복사한다. 직접 중단했다면 다시 실행한다.'],
      ['notfound', '<code>traceroute: command not found</code>: 이 명령을 실행할 도구가 없다. 0-3의 <code>sudo dnf install -y traceroute</code>로 설치하거나, 이 카드를 \'예시로 연습\'으로 진행한다.'],
    ],
    fixFor: res => (res.status === 'notfound' ? 'notfound'
      : res.values.complete !== true ? 'uncertain'
      : { 'host-unreachable': 'unreachable', 'no-response': 'allstar', 'intermediate-only': 'midonly', reached: 'reached' }[res.outcome] || null),
  };
  RULES['tr.target'] = res => {
    const t = res.values.targetIp;
    if (!t) return { skip: 'traceroute to 줄이 없어 채점하지 않는다.' };
    return { type: 'ip', accept: [t], show: t, lines: res.evidence.target || [], explain: '첫 줄 traceroute to 뒤 괄호 안이 목적지 IP다.' };
  };
  RULES['tr.hop1'] = res => {
    const h = res.values.hops.find(x => x.n === 1);
    if (!h) return { skip: '1번 홉 줄이 없어 채점하지 않는다.' };
    const r = h.responders;
    return {
      type: 'ip', accept: r.length ? r : ['*', '* * *', '없음'], show: r.length ? r.join(' 또는 ') : '*',
      lines: [h.line],
      explain: r.length ? '1로 시작하는 줄의 IP가 1번 홉에서 응답한 장비다. 보통 기본 게이트웨이다. 뒤의 ms 값 세 개는 세 번 보낸 확인 패킷의 왕복 시간이다.'
        : '1번 홉이 * * *다. 세 번 모두 응답을 받지 못했다. 그 자리에 장비가 없다는 뜻은 아니다.',
    };
  };
  RULES['tr.seen'] = res => {
    const o = res.outcome;
    if (o === 'host-unreachable' && res.values.complete) return {
      type: 'choice', accept: [TR_SEEN[3]], show: TR_SEEN[3], lines: res.evidence.unreachable, explain: res.message,
    };
    if (res.values.complete !== true) return { skip: '마지막 홉까지 포함됐는지 판정하기 어려워 전체 추적 결과는 채점하지 않는다.' };
    const show = o === 'reached' ? TR_SEEN[0] : o === 'intermediate-only' ? TR_SEEN[1] : o === 'no-response' ? TR_SEEN[2] : null;
    if (!show) return { skip: '출력이 끝까지 있지 않아 채점하지 않는다.' };
    const v = res.values;
    return {
      type: 'choice', accept: [show], show,
      lines: o === 'reached' ? res.evidence.destination : o === 'intermediate-only' ? v.respondedHops.map(h => h.line) : [v.hops[0].line, v.hops[v.hops.length - 1].line],
      explain: o === 'reached' ? v.destinationHop + '번 홉에 목적지 ' + v.targetIp + '가 나왔다.'
        : o === 'intermediate-only' ? '응답한 홉은 ' + v.respondedHops.map(h => h.n + '번(' + h.ips.join(', ') + ')').join(', ') + '뿐이고 목적지 ' + v.targetIp + '는 나오지 않았다.'
        : '1번부터 ' + v.hops.length + '번까지 모든 홉이 * * *다. 응답한 장비가 없다.',
    };
  };
  RULES['tr.judge'] = res => {
    const o = res.outcome;
    if (!o || res.status === 'partial') return { skip: '출력이 끝까지 있지 않아 채점하지 않는다.' };
    const show = o === 'reached' ? TR_JUDGE[0] : TR_JUDGE[1];
    return {
      type: 'choice', accept: [show], show, lines: res.evidence.destination || res.evidence.unreachable || res.evidence.target || [],
      explain: o === 'reached' ? '목적지 주소가 홉 줄에 나왔으므로 목적지까지 닿는 것을 확인했다.'
        : '붙여 넣은 범위에서 목적지의 정상 응답을 확인하지 못했다. 다른 검사에서도 닿지 않는다고 단정할 수 없다. 1-6의 ping이나 1-8의 nc로 함께 확인한다.',
    };
  };

  // ----- 0단계 확인 질문의 채점 규칙 (붙여 넣은 출력이 있을 때만 쓴다. fixed는 출력 없이도 채점) -----
  const normName = s => String(s || '').replace(/["']/g, '').replace(/\s+/g, ' ').trim();
  RULES['os.pretty'] = res => ({
    type: 'text', accept: [normName(res.values.prettyName)], show: res.values.prettyName,
    lines: res.evidence.prettyName || [],
    explain: 'PRETTY_NAME= 뒤의 따옴표 안 값이 사람이 읽기 쉬운 형태의 OS 이름이다. 따옴표는 빼고 적어도 된다.',
  });
  RULES['setup.ping.count'] = res => {
    const v = res.values;
    const show = res.outcome === 'network-unreachable' ? PING_COUNTS[5] : v.destinationReplies > 0 ? v.destinationReplies + '번' : PING_COUNTS[4];
    return {
      type: 'choice', accept: [show], show,
      lines: (res.evidence.received || res.evidence.error || []),
      explain: res.outcome === 'network-unreachable' ? 'Network is unreachable는 요청을 보낼 경로가 없어 보내지도 못했다는 뜻이다.'
        : '통계 줄의 "' + v.transmitted + ' packets transmitted, ' + v.received + ' received"는 ' + v.transmitted + '번 보내 ' + v.received + '번 받았다는 뜻이다.',
    };
  };
  RULES['setup.dns.ip'] = res => {
    if (!res.values.targetIp) return { skip: '이 출력에는 조회된 IP가 없어 채점하지 않는다.' };
    return {
      type: 'ip', accept: [res.values.targetIp], show: res.values.targetIp, lines: res.evidence.target || [],
      explain: '첫 줄 괄호 안의 값이 이름 조회로 얻은 IP다. 조회되는 IP는 위치와 시간에 따라 달라질 수 있으므로 내 출력의 값이 정답이다.',
    };
  };
  RULES['setup.pkg'] = (res, ctx) => {
    const p = ctx.q.key.replace('setup.pkg.', '');
    const st = res.values.packages && res.values.packages[p];
    if (!st || st === 'unknown') return { skip: '이 출력에서는 ' + p + '가 새로 설치되었는지 알 수 없어 채점하지 않는다.' };
    const show = st === 'new' ? '새로 설치됨' : '이미 설치되어 있었음';
    return {
      type: 'choice', accept: [show], show,
      lines: res.evidence['pkg:' + p] || res.evidence.end || [],
      explain: st === 'new' ? 'Installing: 아래 표나 Installed: 아래에 나온 패키지는 새로 설치한 것이다.'
        : res.values.nothingToDo && !(res.evidence['pkg:' + p] || []).length ? 'Nothing to do.는 요청한 패키지가 모두 이미 설치되어 있다는 뜻이다.'
        : 'Package ... is already installed. 줄은 이미 설치되어 있어서 건너뛴다는 뜻이다.',
    };
  };
  RULES['setup.ssh.who'] = () => ({
    type: 'choice', accept: ['VM의 주소'], show: 'VM의 주소', lines: [],
    explain: 'VM의 주소가 나온다. 창은 Windows의 PowerShell이지만 명령은 SSH로 접속한 VM에서 실행되기 때문이다. 이 내용은 2단계에서 다시 다룬다.',
  });

  // 1단계 실행 위치에 0-4의 접속 명령을 채운다
  PLACES['ssh-vm'].connect = env => 'ssh ' + sshTarget(env);
  EXAMPLE_ENV.user = 'jin';

  // ---------- 시작 안내 페이지 (SPEC 13장 '0단계를 시작하기 전에'를 입문자용으로 넓힌 것) ----------
  // 카드가 없는 안내 페이지다. 글은 `코드`, **굵게**, ==노란 표시== 만 꾸밈으로 쓴다.
  // 원고 문장(SPEC 13장 [원고])은 manuscript: true 로 표시해 그대로 둔다.
  const START_PAGE = {
    id: 'start', menu: '0단계를 시작하기 전에', no: '시작', guide: true, cards: [], group: '시작하기',
    title: '0단계를 시작하기 전에',
    sections: [
      { title: '이 실습으로 무엇을 할 수 있게 되는가', blocks: [
        '누군가 "접속이 안 된다"고 말하면 원인은 여러 곳에 있을 수 있다. 내 장비에 주소가 없을 수도 있고, 밖으로 나가는 길이 없을 수도 있고, 이름을 주소로 바꾸지 못했을 수도 있고, 상대가 응답하지 않을 수도 있고, 상대 프로그램이 연결을 받지 않을 수도 있다.',
        '이 실습에서는 내 장비의 **주소 → 경로 → 이름 조회 → 응답 → 포트** 순서로 어디까지 되는지 명령으로 하나씩 확인하는 법을 배운다. 어디까지 되고 어디서부터 안 되는지 알면 원인이 있는 곳을 좁힐 수 있다.',
        { table: { head: ['단계', '하는 일'], rows: [
          ['0단계 · 실습 환경 준비', '실습할 VM이 준비되었는지 확인하고, Windows PC에서 VM에 접속한다.'],
          ['1단계 · 명령 익히기', '주소·경로·이름 조회·응답·포트를 확인하는 명령을 하나씩 실행하고 출력을 읽는다.'],
          ['2단계 · 개념 이해', '1단계에서 내가 얻은 출력을 다시 보며 각 결과가 무엇을 뜻하고 어디까지 말해 주는지 이해한다.'],
          ['3단계 · 트러블슈팅', '"접속이 안 된다" 같은 증상을 받고, 어디에서 어떤 명령을 쓸지 직접 골라 원인을 좁힌다.'],
        ] } },
        { manuscript: true, text: '명령 실습을 시작하기 전에 실습할 VM이 준비되었는지 확인한다. 확인할 것은 네 가지다. 어떤 리눅스가 설치되어 있는가, VM이 네트워크에 연결되어 있는가, 실습에 쓸 도구가 설치되어 있는가, 내 Windows PC에서 VM에 접속할 수 있는가. 이 네 가지가 준비되면 1단계부터 막힘없이 진행할 수 있다.' },
      ] },
      { title: '실습 환경', blocks: [
        '이 실습은 컴퓨터 한 대(내 Windows PC) 안에서 모두 이루어진다. Windows PC 안에 가상의 컴퓨터를 하나 더 만들고, 두 컴퓨터를 가상의 네트워크로 잇는다.',
        { envmap: true },
        { table: { head: ['구성 요소', '무엇인가', '이 실습에서 하는 일'], rows: [
          ['Windows PC (호스트)', '지금 쓰고 있는 내 컴퓨터다. 다른 컴퓨터(VM)를 품고 있어서 호스트(host, 집주인)라고 부른다.', 'PowerShell에서 VM에 SSH로 접속하고(0-4), VM까지 TCP 연결을 검사한다(1-9).'],
          ['VMware', '컴퓨터 안에 가상의 컴퓨터를 만들어 실행해 주는 프로그램이다.', 'VM을 켜고, VM과 Windows PC를 잇는 가상 네트워크를 만든다.'],
          ['VM (가상 머신)', 'Windows 안에서 돌아가는 또 하나의 컴퓨터다. 실제 부품 대신 VMware가 흉내 낸 부품으로 동작한다.', '실습 명령 대부분을 실행하는 곳이다.'],
          ['CentOS Stream', '리눅스의 한 종류다. 리눅스는 서버에 많이 쓰는 운영체제(Windows처럼 컴퓨터를 움직이는 기본 프로그램)다.', 'VM에 설치된 운영체제다. 0-1에서 이름과 버전을 확인한다.'],
          ['가상 네트워크', 'VMware가 만든 가상의 네트워크다. VM과 Windows PC가 여기에 함께 연결된다. VMware의 NAT 방식에서는 VM이 이 네트워크를 거쳐 인터넷에 나간다. NAT는 VM이 밖으로 보낸 데이터의 출발지 주소를 Windows PC 쪽 주소로 바꾼다. 응답이 돌아오면 VMware가 요청한 VM으로 전달한다.', '1단계 명령으로 이 네트워크의 주소·출입문·응답·포트를 확인한다.'],
        ] } },
      ] },
      { title: '터미널과 프롬프트', blocks: [
        '터미널은 글자로 명령을 입력하고 결과를 글자로 받는 창이다. 아이콘을 마우스로 누르는 대신 명령을 한 줄씩 입력한다. 이 실습에서는 두 가지 터미널을 쓴다. 하나는 VMware 화면 안의 VM 터미널(리눅스)이고, 다른 하나는 Windows의 PowerShell이다. 앱의 명령마다 어느 터미널에서 실행하는지 적혀 있다.',
        { manuscript: true, text: '0-1부터 0-3까지는 VMware 화면 안의 VM 터미널에서 실행한다. VMware에서 VM을 켜고 계정 이름과 비밀번호로 로그인하면 jin@localhost:~$ 나 [jin@localhost ~]$ 처럼 끝에 $가 붙은 줄이 나타난다. 이 줄을 프롬프트라고 한다. 컴퓨터가 명령을 기다리고 있다는 표시다. 프롬프트 뒤에 명령을 입력하고 Enter를 누른다. 프롬프트 자체는 입력하지 않는다. VM 화면에 login:이 보이면 그 화면을 클릭하고 VM 계정 이름을 입력한 뒤 Enter를 누른다. Password:에서는 입력한 글자가 보이지 않아도 비밀번호를 끝까지 입력하고 Enter를 누른다.' },
        { table: { head: ['프롬프트의 부분', '뜻'], rows: [
          ['`jin`', 'VM(리눅스)에 로그인한 계정 이름이다. 사람마다 다르다. Windows 계정 이름과는 다를 수 있다.'],
          ['`localhost`', '이 컴퓨터(VM)의 이름(호스트 이름)이다.'],
          ['`~`', '지금 있는 폴더다. ~는 내 계정의 홈 폴더를 줄여 쓴 것이다.'],
          ['`$`', '일반 사용자로 로그인했다는 표시다. 관리자(root)로 로그인하면 #가 나온다.'],
        ] } },
        'Windows의 PowerShell에서는 `PS C:\\Users\\user>`처럼 PS로 시작하고 >로 끝나는 줄이 프롬프트다. user 자리에는 내 Windows 계정 이름이 나온다. 앱에서는 명령 앞에 프롬프트를 회색으로 보여주고, 복사 버튼은 프롬프트를 빼고 명령만 복사한다.',
        { table: { head: ['PowerShell 프롬프트의 부분', '뜻'], rows: [
          ['`PS`', 'PowerShell이라는 표시다.'],
          ['`C:\\Users\\user`', '지금 있는 폴더다. 이 예시에서는 Windows 계정의 홈 폴더다. 다른 폴더에서 열면 PS와 > 사이의 경로도 달라진다.'],
          ['`>`', '명령을 기다린다는 표시다.'],
        ] } },
        'Windows 계정과 VM(리눅스) 계정은 서로 다르다. Windows는 Windows대로, VM은 VM대로 계정이 따로 있어 이름이 다를 수 있다. 0-4에서 ssh로 접속할 때는 VM의 계정 이름을 쓴다.',
        '명령이 실행되는 동안에는 프롬프트가 나타나지 않는다. 프롬프트가 다시 나타나면 명령이 끝난 것이다. 끝나지 않고 계속 출력하는 명령은 Ctrl+C를 눌러 멈춘다.',
      ] },
      { title: '명령 한 줄 읽는 법', blocks: [
        '명령 한 줄은 명령 이름, 옵션, 인자로 나뉜다. 명령 이름은 무엇을 할지, 옵션은 어떻게 할지, 인자는 무엇에 대해 할지를 정한다.',
        { cmd: [['ping', 'name', '명령 이름', '상대에게 응답을 요청하는 확인 편지를 보낸다.'], ['-c 4', 'opt', '옵션과 값', '-c는 보낼 횟수를 정하는 옵션이고, 4는 그 값이다. 4번 보내고 끝낸다.'], ['8.8.8.8', 'arg', '인자', '편지를 보낼 대상이다.']] },
        { cmd: [['ss', 'name', '명령 이름', '이 장비의 연결과 연결 대기 상태를 보여준다.'], ['-lnt', 'opt', '옵션 셋을 붙여 쓴 것', '-l -n -t와 같다. -l은 연결을 기다리는 것만, -n은 이름 대신 숫자로, -t는 TCP만 보여준다.']] },
        { ul: [
          '**옵션은 -로 시작해 동작 방식을 바꾼다.** 옵션이 없어도 명령은 동작하지만, 옵션을 붙이면 보여주는 내용이나 끝나는 때가 달라진다.',
          '**옵션 뒤에 값이 붙을 수 있다.** `-c 4`에서 4는 -c 옵션의 값이다. 값을 받는 옵션과 받지 않는 옵션이 있다.',
          '**여러 옵션을 붙여 쓸 수 있다.** `-lnt`는 `-l -n -t`를 한 덩어리로 쓴 것이다.',
          '**인자는 명령의 대상이다.** ping에서는 응답을 받을 주소, nslookup에서는 조회할 이름이 인자다.',
          '**단어 사이는 한 칸 띄운다.** `ping -c 4 8.8.8.8`을 `ping-c4 8.8.8.8`처럼 붙여 쓰면 다른 명령으로 읽혀 실행되지 않는다.',
          '**대소문자를 구분한다.** 리눅스에서 `Ping`이라고 입력하면 ping을 찾지 못한다. 옵션도 `-c`와 `-C`를 다른 옵션으로 본다.',
        ] },
      ] },
      { title: '바꿔야 할 값', blocks: [
        '앱의 명령에서 ==노란색==으로 표시된 부분은 그대로 입력하면 안 되는 자리다. 이 값들은 내 환경에서 확인한 값으로 바꿔야 한다. 값을 확인해 저장하면 노란 자리가 내 값으로 자동으로 채워진다.',
        { table: { head: ['노란 표시', '무엇인가', '왜 사람마다 다른가', '어디서 저장되는가', '채워지는 곳'], rows: [
          ['==장치이름==', 'VM의 네트워크 장치(가상 랜카드) 이름이다. 예: ens160', 'VMware가 VM에 붙인 가상 랜카드의 종류와 순서에 따라 리눅스가 이름을 붙이므로 VM마다 다를 수 있다.', '0-2 ip -br addr를 점검하기, 또는 1-1을 채점한 뒤 장치를 고르면 저장된다.', '1-2 ip addr show dev'],
          ['==VM주소==', 'VM의 IPv4 주소다. 예: 172.16.89.128', 'VMware의 가상 네트워크 범위가 PC마다 다르고, 그 안에서 VM마다 다른 주소를 받는다.', '0-2 ip -br addr를 점검하기, 또는 1-2를 채점하면 저장된다. 0-4의 VM 주소 칸에 직접 적어도 된다.', '0-4 ssh, 1-6 ping (3), 1-8 nc, 1-9 Test-NetConnection'],
          ['==게이트웨이주소==', 'VM이 자기 네트워크 밖으로 나갈 때 거치는 출입문의 주소다. 예: 172.16.89.2', '가상 네트워크 범위가 PC마다 다르므로 출입문 주소도 다르다.', '1-3 ip route를 채점하면 저장된다.', '1-4 ip route get, 1-6 ping, 1-10 traceroute'],
          ['==계정이름==', 'VM에 로그인할 때 쓰는 이름이다. 예: jin', 'VM에 리눅스를 설치할 때 각자 정한 이름이다.', '0-4의 계정 이름 칸에 적고 \'명령에 채우기\'를 누르면 저장된다.', '0-4 ssh, 1단계 각 카드의 접속 명령'],
        ] } },
        '저장한 값은 화면의 \'내 환경 정보\' 칸에서 볼 수 있고, \'내 환경 정보 초기화\'로 지울 수 있다. 예시로 연습할 때 나온 예시 값은 저장하지 않는다.',
      ] },
      { title: '이 앱의 진행 순서', blocks: [
        { flow: ['명령 복사', '터미널에서 실행', '출력 복사', '앱에 붙여넣기', '출력 읽기', '질문에 답하고 채점'] },
        { callout: true, title: '실행만 하면 앱은 결과를 모른다', text: '0-1부터 0-4까지는 터미널 화면을 보며 확인 질문에 답하고 **점검하기**를 누른다. 출력 붙여넣기는 선택이다. 실제 터미널 실습의 0-2 (1)에서 켜진 장치(UP) 중 lo가 아닌 장치의 이름과 같은 줄의 IPv4 주소를 확인 질문에 적고 **점검하기**를 누르면 두 값이 저장된다.' },
        '1단계에서는 내 출력을 붙여 넣고 ‘출력 읽기’를 누른 다음 질문에 답한 뒤 채점한다. 1-1에서는 쓸 수 있는 장치가 하나면 자동으로 저장되고, 여러 개면 채점 뒤 하나를 고른다. 1-2에서는 고른 장치의 IPv4 주소가, 1-3에서는 기본 게이트웨이가 출력에 있을 때 저장된다.',
        '각 카드의 \'예시로 연습\'을 누르면 작성자의 VM에서 나온 예시 출력으로 같은 과정을 연습할 수 있다. 내 VM이 아직 준비되지 않았을 때 쓴다.',
      ] },
      { title: '네트워크 기초 지도', blocks: [
        '이 실습에 필요한 개념만 짧게 정리한다. 각 개념은 1단계의 명령 하나와 짝을 이룬다.',
        { table: { cls: 'concepts', head: ['개념', '비유', '쉬운 설명', '확인하는 1단계 명령'], rows: [
          ['IP 주소', '집 주소', '네트워크에 연결된 장치마다 붙는 주소다. 이 실습에서 찾을 IPv4 주소는 점으로 나뉜 숫자 네 덩어리(예: 172.16.89.128)로 쓴다. 편지를 보내려면 받는 사람 주소를 알아야 하듯, 통신하려면 상대의 IP 주소를 알아야 한다.', '`ip addr` (1-1, 1-2)'],
          ['같은 네트워크 · 서브넷', '같은 동네', '주소의 앞부분이 같은 장치끼리는 같은 네트워크에 있다. 172.16.89.128/24에서 /24는 앞의 세 덩어리(172.16.89)가 같으면 같은 동네라는 뜻이다. 같은 동네 안에서는 출입문을 거치지 않고 바로 보낸다.', '`ip addr` (1-2), `ip route` (1-3)'],
          ['게이트웨이', '동네 밖으로 나가는 출입문', '다른 네트워크(인터넷 등)로 가는 패킷은 게이트웨이에게 넘긴다. 게이트웨이는 동네 밖으로 패킷을 내보내 준다. 이 실습에서는 VMware가 만든 가상 장치가 게이트웨이 역할을 한다.', '`ip route` (1-3), `ip route get` (1-4)'],
          ['DNS', '이름을 주소로 바꾸는 전화번호부', 'google.com 같은 이름은 사람이 기억하기 쉽게 붙인 것이다. 실제 통신은 IP 주소로 하므로 이름을 주소로 바꿔야 한다. 이 일을 해 주는 서버가 DNS 서버다.', '`nslookup` (1-5)'],
          ['패킷과 ICMP', '편지 한 통, \'응답해 달라\'는 확인 편지', '네트워크로 오가는 데이터는 패킷이라는 작은 묶음으로 나뉘어 간다. ICMP는 장비끼리 상태를 알리는 방식이고, ping은 ICMP로 "응답해 달라"는 확인 편지를 보낸다. 방화벽이 이 편지를 막을 수 있어서, 응답이 없다고 꼭 장비가 꺼진 것은 아니다.', '`ping` (1-6)'],
          ['포트와 TCP', '건물 안의 호수, 먼저 연결을 맺고 주고받는 방식', 'IP 주소가 건물이라면 포트는 그 안의 호수다. 한 장비 안에서 어느 프로그램에게 갈지 번호로 정한다(SSH는 보통 22번). TCP는 데이터를 주고받기 전에 먼저 서로 연결을 맺는 방식이다.', '`ss -lnt` (1-7), `nc` (1-8), `Test-NetConnection` (1-9)'],
          ['경로와 홉', '편지가 거쳐 가는 우체국들', '패킷은 목적지까지 여러 장비를 거쳐 간다. 거쳐 가는 장비 하나하나를 홉이라고 한다. 응답하지 않는 홉은 * 로 나온다.', '`traceroute` (1-10)'],
        ] } },
        { callout: true, text: '이 순서(주소 → 출입문 → 이름 조회 → 응답 → 포트)가 곧 통신 문제를 점검하는 순서다.' },
        '인터페이스는 컴퓨터가 통신에 쓰는 통로다. ip addr에서 ens160 같은 이름은 VMware가 연결한 가상 랜카드를, lo는 VM이 자기 자신과 통신하는 통로를 가리킨다.',
      ] },
    ],
  };

  const SETUP_PAGES = [
    { id: 'setup-os', menu: 'OS 확인', no: '0-1', cards: ['setup-os'], group: '0단계 · 실습 환경 준비',
      title: '어떤 리눅스가 설치되어 있는가?',
      intro: [] },
    { id: 'setup-net', menu: '네트워크 확인', no: '0-2', cards: ['setup-ip', 'setup-ping-ip', 'setup-ping-name'], group: '0단계 · 실습 환경 준비',
      title: 'VM이 네트워크에 연결되어 있는가? — ip -br addr, ping',
      intro: [
        '이 명령들로 답할 질문: VM이 IP 주소를 받았는가? 인터넷에 닿는가? 도메인 이름을 IP 주소로 바꿀 수 있는가?',
        '실행 위치: VMware 화면 안의 VM 터미널',
        '세 명령을 하나씩 입력한다. 결과를 확인한 뒤 다음 명령으로 넘어간다.',
      ],
      together: 'setup-ping-name' },
    { id: 'setup-dnf', menu: '실습 도구 설치', no: '0-3', cards: ['setup-dnf'], group: '0단계 · 실습 환경 준비',
      title: '실습 도구가 설치되어 있는가?',
      intro: [] },
    { id: 'setup-ssh', menu: 'Windows에서 SSH 접속', no: '0-4', cards: ['setup-ssh'], group: '0단계 · 실습 환경 준비',
      title: '내 Windows PC에서 VM에 접속할 수 있는가?',
      intro: ['0-1부터 0-3까지와 달리 이번 명령은 VM 터미널이 아니라 Windows PC의 PowerShell에서 실행한다.'] },
  ];

  const PAGES = [START_PAGE].concat(SETUP_PAGES, [
    { id: 'lab-ip-br', menu: 'ip -br addr', cards: ['ip-br-addr'], group: '1단계 · 명령 익히기',
      title: '이 VM의 장치와 IP 주소 찾기',
      intro: '1단계에서는 명령의 뜻을 읽고, 내 터미널에 직접 입력하고, 나온 출력에서 값을 찾는다. 먼저 이 VM에 어떤 네트워크 장치가 있고 어떤 주소가 붙어 있는지 확인한다.' },
    { id: 'lab-ip-addr', menu: 'ip addr show dev', cards: ['ip-addr-dev'], group: '1단계 · 명령 익히기',
      title: '고른 장치의 주소 자세히 읽기',
      intro: '1-1에서 고른 장치 하나만 자세히 본다. 같은 주소가 inet 줄에 어떻게 나오는지, inet과 inet6이 어떻게 다른지 읽는다.' },
    { id: 'lab-ip-route', menu: 'ip route', cards: ['ip-route'], group: '1단계 · 명령 익히기',
      title: '기본 경로와 게이트웨이 찾기',
      intro: '패킷을 어디로 보낼지는 라우팅 테이블이 정한다. 이 VM이 자기 네트워크 밖으로 가는 패킷을 누구에게 넘기는지(기본 게이트웨이) 찾는다.' },
    { id: 'lab-route-get', menu: 'ip route get', cards: ['route-get'], group: '1단계 · 명령 익히기',
      title: '목적지 하나에 실제로 쓰이는 경로 읽기',
      intro: '목적지가 내 네트워크 밖에 있을 때와 안에 있을 때 선택되는 경로를 비교한다. 같은 서브넷으로는 via 없이 직접 보낸다.' },
    { id: 'lab-nslookup', menu: 'nslookup', cards: ['nslookup'], group: '1단계 · 명령 익히기',
      title: '질의한 DNS 서버와 조회 결과 구분하기',
      intro: '이름을 IP로 바꿀 때 누구에게 물어보는지, 어떤 답을 받는지 읽는다. "그런 이름은 없다"는 답(NXDOMAIN)과 "답이 없다"(응답 없음)를 구분한다.' },
    { id: 'lab-ping', menu: 'ping -c 4', cards: ['ping'], group: '1단계 · 명령 익히기',
      title: '네 번 중 몇 번 응답을 받았는지 읽기',
      intro: '응답이 기대되는 게이트웨이부터 ping을 보낸다. 응답이 없을 때 그것만으로 장애라고 단정할 수 없는 이유를 함께 본다.' },
    { id: 'lab-ss', menu: 'ss -lnt', cards: ['ss'], group: '1단계 · 명령 익히기',
      title: '이 VM이 연결을 기다리는 주소와 포트 찾기',
      intro: '서버 안에서 LISTEN 줄의 수신 주소와 포트를 읽는다. 모든 주소에서 기다리는 포트와 이 VM 안에서만 기다리는 포트를 구분한다.' },
    { id: 'lab-nc', menu: 'nc -vz -w 3', cards: ['nc'], group: '1단계 · 명령 익히기',
      title: '지정한 TCP 포트로 연결해 보기',
      intro: 'Linux 클라이언트에서 TCP 포트로 연결을 시도해 연결 성공, 거절 응답, 응답 없음을 구분한다. VM 안에서 자기 주소를 검사한 결과는 VM 내부에서 실행한 검사로 본다.' },
    { id: 'lab-tnc', menu: 'Test-NetConnection', cards: ['tnc'], group: '1단계 · 명령 익히기',
      title: 'Windows PC에서 VM의 TCP 포트로 연결해 보기',
      intro: 'Windows PC에서 VM까지 TCP 연결이 되는지 PowerShell로 검사한다. TCP 연결 성공과 SSH 로그인 성공을 구분한다.' },
    { id: 'lab-traceroute', menu: 'traceroute -n', cards: ['traceroute'], group: '1단계 · 명령 익히기',
      title: '홉 번호, 응답한 IP, 왕복 시간, * 읽기',
      intro: '목적지까지 거쳐 가는 장비들을 알아본다. VMware NAT 환경에서는 * 가 많이 나올 수 있으므로, 목적지 응답 확인 · 중간 홉만 응답 · 판정하기 어려움을 구분한다.' },
  ]);

  root.LabData = { PLACES, CARDS, RULES, PAGES, EXAMPLE_ENV };
})(typeof self !== 'undefined' ? self : this);
