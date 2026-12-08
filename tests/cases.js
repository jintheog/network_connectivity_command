/*
 * tests/cases.js — 출력 분석 엔진 테스트 (node: test.js, 브라우저: test.html에서 함께 쓴다)
 *
 * 실제 출력: samples/samples-linux.txt, samples/windows.txt, samples/samples-setup.txt(0단계)
 * MADE_UP(아래)의 출력은 샘플에 없는 경우를 시험하려고 직접 만든 예시다. 이름 앞에 [직접 만든 예시]를 붙인다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AnalyzerTests = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ===== 직접 만든 예시 (실제 샘플 아님) =====
  const MADE_UP = {
    notFoundNslookup: '[jin@localhost ~]$ nslookup google.com\n-bash: nslookup: command not found\n[jin@localhost ~]$ ',
    notFoundTraceroute: 'jin@localhost:~$ traceroute -n 8.8.8.8\nbash: traceroute: command not found',
    notFoundNcSudo: '[root@localhost ~]# nc -vz -w 3 172.16.89.128 22\nbash: nc: command not found',
    notFoundWinSsh: "PS C:\\Users\\jin> ssh jin@172.16.89.128\nssh : 'ssh' 용어가 cmdlet, 함수, 스크립트 파일 또는 실행할 수 있는 프로그램 이름으로 인식되지 않습니다. 이름이 정확한지 확인하고 경로가 포함된 경우 경로가 올바른지 검증한 다음 다시 시도하십시오.",
    pingPartialLoss: 'PING 192.168.10.2 (192.168.10.2) 56(84) bytes of data.\n64 bytes from 192.168.10.2: icmp_seq=1 ttl=128 time=0.611 ms\n64 bytes from 192.168.10.2: icmp_seq=2 ttl=128 time=0.502 ms\n64 bytes from 192.168.10.2: icmp_seq=4 ttl=128 time=0.488 ms\n\n--- 192.168.10.2 ping statistics ---\n4 packets transmitted, 3 received, 25% packet loss, time 3061ms\nrtt min/avg/max/mdev = 0.488/0.533/0.611/0.055 ms',
    pingNoStats: '[jin@localhost ~]$ ping -c 4 172.16.89.2\nPING 172.16.89.2 (172.16.89.2) 56(84) bytes of data.\n64 bytes from 172.16.89.2: icmp_seq=1 ttl=128 time=0.528 ms\n64 bytes from 172.16.89.2: icmp_seq=2 ttl=128 time=0.484 ms',
    pingResolveFail: '[jin@localhost ~]$ ping -c 4 google.com\nping: google.com: Temporary failure in name resolution',
    pingUnreachable: 'PING 192.168.10.77 (192.168.10.77) 56(84) bytes of data.\nFrom 192.168.10.130 icmp_seq=1 Destination Host Unreachable\nFrom 192.168.10.130 icmp_seq=2 Destination Host Unreachable\nFrom 192.168.10.130 icmp_seq=3 Destination Host Unreachable\n\n--- 192.168.10.77 ping statistics ---\n4 packets transmitted, 0 received, +3 errors, 100% packet loss, time 3071ms\npipe 3',
    ssHeadless: 'LISTEN 0      128          0.0.0.0:22        0.0.0.0:*\nLISTEN 0      4096       127.0.0.1:631       0.0.0.0:*',
    ssCutLast: 'State  Recv-Q Send-Q Local Address:Port Peer Address:Port\nLISTEN 0      128          0.0.0.0:22        0.0.0.0:*\nLISTEN 0      4096       127.0.0.1:631',
    ssLoopback443: '[root@web ~]# ss -lnt\nState  Recv-Q Send-Q Local Address:Port Peer Address:Port\nLISTEN 0      128          0.0.0.0:22        0.0.0.0:*\nLISTEN 0      511        127.0.0.1:443       0.0.0.0:*',
    brMulti: 'lo               UNKNOWN        127.0.0.1/8 ::1/128\nens160           UP             192.168.10.130/24 fe80::20c:29ff:fe11:2233/64\nens224           UP             10.10.0.5/24 fe80::20c:29ff:fe11:4455/64\nvirbr0           DOWN           192.168.122.1/24',
    brOtherVm: 'jin@localhost:~$ ip -br addr\nlo               UNKNOWN        127.0.0.1/8 ::1/128\nens33            UP             192.168.10.130/24 fe80::20c:29ff:fe11:2233/64',
    brOnlyLo: 'lo               UNKNOWN        127.0.0.1/8 ::1/128\nens160           DOWN',
    routeOtherVm: 'default via 192.168.10.2 dev ens33 proto dhcp src 192.168.10.130 metric 100\n192.168.10.0/24 dev ens33 proto kernel scope link src 192.168.10.130 metric 100',
    routeNoDefault: '172.16.89.0/24 dev ens160 proto kernel scope link src 172.16.89.128 metric 100',
    addrNoDevice: '[jin@localhost ~]$ ip addr show dev ens33\nDevice "ens33" does not exist.',
    addrCut: '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000\n    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00\n    inet 127.0.0.1/8 scope host lo\n2: ens160: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc mq state UP group default qlen 1000',
    nsServerOnly: 'Server:\t\t172.16.89.2\nAddress:\t172.16.89.2#53\n',
    nsAnswerOnly: 'Non-authoritative answer:\nName:\tgoogle.com\nAddress: 142.250.198.142',
    nsServfail: 'Server:\t\t172.16.89.2\nAddress:\t172.16.89.2#53\n\n** server can\'t find example.broken: SERVFAIL',
    ncVersionOnly: 'Ncat: Version 7.92 ( https://nmap.org/ncat )',
    traceReached: 'traceroute to 192.0.2.20 (192.0.2.20), 30 hops max, 60 byte packets\n 1  10.0.1.1  1.123 ms  1.010 ms  0.998 ms\n 2  * * *\n 3  192.0.2.20  5.402 ms  5.311 ms  5.390 ms',
    traceCut: 'traceroute to 8.8.8.8 (8.8.8.8), 30 hops max, 60 byte packets\n 1  172.16.89.2  0.581 ms  0.236 ms  0.086 ms\n 2  * * *\n 3  * * *',
    traceNoHeader: ' 1  172.16.89.2  0.581 ms  0.236 ms  0.086 ms\n 2  * * *',
    winPingTimeout: 'PS C:\\Users\\jin> ping 172.16.89.1\n\nPing 172.16.89.1 32바이트 데이터 사용:\n요청 시간이 만료되었습니다.\n요청 시간이 만료되었습니다.\n요청 시간이 만료되었습니다.\n요청 시간이 만료되었습니다.\n\n172.16.89.1에 대한 Ping 통계:\n    패킷: 보냄 = 4, 받음 = 0, 손실 = 4 (100% 손실),',
    winPingUnreach: 'Ping 192.168.10.77 32바이트 데이터 사용:\n192.168.10.1의 응답: 대상 호스트에 연결할 수 없습니다.\n192.168.10.1의 응답: 대상 호스트에 연결할 수 없습니다.\n192.168.10.1의 응답: 대상 호스트에 연결할 수 없습니다.\n192.168.10.1의 응답: 대상 호스트에 연결할 수 없습니다.\n\n192.168.10.77에 대한 Ping 통계:\n    패킷: 보냄 = 4, 받음 = 4, 손실 = 0 (0% 손실),',
    winPingEnglish: 'Pinging 192.168.10.130 with 32 bytes of data:\nReply from 192.168.10.130: bytes=32 time<1ms TTL=64\nReply from 192.168.10.130: bytes=32 time=1ms TTL=64\nRequest timed out.\nReply from 192.168.10.130: bytes=32 time=1ms TTL=64\n\nPing statistics for 192.168.10.130:\n    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),\nApproximate round trip times in milli-seconds:\n    Minimum = 0ms, Maximum = 1ms, Average = 0ms',
    tncKoreanWarn: 'PS C:\\Users\\jin> Test-NetConnection 192.168.10.130 -Port 443\n경고: TCP connect to (192.168.10.130 : 443) failed\n경고: Ping to 192.168.10.130 failed with status: TimedOut\n\n\nComputerName           : 192.168.10.130\nRemoteAddress          : 192.168.10.130\nRemotePort             : 443\nInterfaceAlias         : VMware Network Adapter VMnet8\nSourceAddress          : 192.168.10.1\nPingSucceeded          : False\nPingReplyDetails (RTT) : 0 ms\nTcpTestSucceeded       : False',
    tncPortNoResult: 'ComputerName     : 172.16.89.128\nRemoteAddress    : 172.16.89.128\nRemotePort       : 22',
    unknownText: '안녕하세요\n이건 터미널 출력이 아닙니다',
    // command-not-found 도우미 형식 (첫 예시의 두 줄은 사용자가 VM에서 실제로 본 줄을 옮긴 것)
    nfIpTyped: 'jin@localhost:~$ 172.16.89.128\nbash: 172.16.89.128: command not found...',
    nfHelperInstall: "jin@localhost:~$ traceroute -n 8.8.8.8\nbash: traceroute: command not found...\nInstall package 'traceroute' to provide command 'traceroute'? [N/y] n",
    nfHelperPkgDiffers: "[jin@localhost ~]$ nslookup google.com\nbash: nslookup: command not found...\nInstall package 'bind-utils' to provide command 'nslookup'? [N/y] n\n[jin@localhost ~]$ ",
    nfSimilar: "[jin@localhost ~]$ pign -c 4 8.8.8.8\nbash: pign: command not found...\nSimilar command is: 'ping'",
    nfSimilarMany: "[jin@localhost ~]$ s -lnt\nbash: s: command not found...\nSimilar commands are:\n'ss'\n'sh'",
    nfDashBash: '-bash: nc: command not found',
    nfBashLine1: 'bash: line 1: traceroute: command not found',
    nfWinNode: "PS C:\\Users\\jin> node test.js\nnode : 'node' 용어가 cmdlet, 함수, 스크립트 파일 또는 실행할 수 있는 프로그램 이름으로 인식되지 않습니다. 이름이 정확한지 확인하고 경로가 포함된 경우 경로가 올바른지 검증한 다음 다시 시도하십시오.\n위치 줄:1 문자:1\n+ node test.js\n+ ~~~~\n    + CategoryInfo          : ObjectNotFound: (node:String) [], CommandNotFoundException\n    + FullyQualifiedErrorId : CommandNotFoundException",
    nfWinWrapped: "node : 'node' 용어가 cmdlet, 함수, 스크립트 파일 또는 실행할 수 있는 프로그램 이름으로 인식되지\n않습니다.",
    // Linux ping: 다른 장비(게이트웨이)가 보낸 오류 알림과 목적지 응답이 섞인 경우
    pingMixedUnreach: 'PING 172.16.89.200 (172.16.89.200) 56(84) bytes of data.\nFrom 172.16.89.2 icmp_seq=1 Destination Host Unreachable\n64 bytes from 172.16.89.200: icmp_seq=2 ttl=64 time=0.512 ms\n64 bytes from 172.16.89.200: icmp_seq=3 ttl=64 time=0.498 ms\n\n--- 172.16.89.200 ping statistics ---\n4 packets transmitted, 2 received, +1 errors, 50% packet loss, time 3050ms',
    // Windows ping: 통계에 받음 = 2인데 응답 줄은 1개만 복사한 경우
    winPingMissingLine: 'Ping 172.16.89.128 32바이트 데이터 사용:\n172.16.89.128의 응답: 바이트=32 시간<1ms TTL=64\n\n172.16.89.128에 대한 Ping 통계:\n    패킷: 보냄 = 4, 받음 = 2, 손실 = 2 (50% 손실),',
    osRelease: 'NAME="CentOS Stream"\nVERSION="10 (Coughlan)"\nID_LIKE="rhel fedora"\nVERSION_ID="10"\nPRETTY_NAME="CentOS Stream 10 (Coughlan)"',
    // ----- 0단계 실패 형식 (samples-setup.txt에 없는 경우) -----
    osCentos7: '[root@localhost ~]# cat /etc/os-release\nNAME="CentOS Linux"\nVERSION="7 (Core)"\nID="centos"\nID_LIKE="rhel fedora"\nVERSION_ID="7"\nPRETTY_NAME="CentOS Linux 7 (Core)"',
    osNoFile: '[jin@localhost ~]$ cat /etc/os_release\ncat: /etc/os_release: No such file or directory',
    osNoPretty: 'NAME="CentOS Stream"\nVERSION="10 (Coughlan)"',
    dnfNothing: "[jin@localhost ~]$ sudo dnf install -y bind-utils traceroute nmap-ncat\n[sudo] password for jin: \nLast metadata expiration check: 0:12:03 ago on Wed 25 Nov 2026 05:40:11 PM KST.\nPackage bind-utils-32:9.18.33-31.el10.x86_64 is already installed.\nPackage traceroute-3:2.1.6-3.el10.x86_64 is already installed.\nPackage nmap-ncat-4:7.92-5.el10.x86_64 is already installed.\nDependencies resolved.\nNothing to do.\nComplete!",
    dnfWrongPw: "[jin@localhost ~]$ sudo dnf install -y bind-utils traceroute nmap-ncat\n[sudo] password for jin: \nSorry, try again.\n[sudo] password for jin: \nSorry, try again.\n[sudo] password for jin: \nsudo: 3 incorrect password attempts",
    dnfNotSudoer: '[jin@localhost ~]$ sudo dnf install -y bind-utils traceroute nmap-ncat\n[sudo] password for jin: \njin is not in the sudoers file.',
    dnfRepoFail: "[jin@localhost ~]$ sudo dnf install -y bind-utils traceroute nmap-ncat\nCentOS Stream 10 - BaseOS                       0.0  B/s |   0  B     00:30    \nErrors during downloading metadata for repository 'baseos':\n  - Curl error (6): Couldn't resolve host name for https://mirrors.centos.org/metalink?repo=centos-baseos-10-stream&arch=x86_64 [Could not resolve host: mirrors.centos.org]\nError: Failed to download metadata for repo 'baseos': Cannot prepare internal mirrorlist: Curl error (6): Couldn't resolve host name",
    dnfNoMatch: '[jin@localhost ~]$ sudo dnf install -y bind-utils tracerout nmap-ncat\nLast metadata expiration check: 0:20:11 ago on Wed 25 Nov 2026 05:40:11 PM KST.\nNo match for argument: tracerout\nError: Unable to find a match: tracerout',
    sshTimeout: 'PS C:\\Users\\jin> ssh jin@172.16.89.200\nssh: connect to host 172.16.89.200 port 22: Connection timed out',
    sshRefused: 'PS C:\\Users\\jin> ssh jin@172.16.89.128\nssh: connect to host 172.16.89.128 port 22: Connection refused',
    sshDenied: "PS C:\\Users\\jin> ssh root@172.16.89.128\nroot@172.16.89.128's password:\nPermission denied, please try again.\nroot@172.16.89.128's password:\nPermission denied, please try again.\nroot@172.16.89.128's password:\nroot@172.16.89.128: Permission denied (publickey,gssapi-keyex,gssapi-with-mic,password).",
    sshHostQuestion: "PS C:\\Users\\jin> ssh jin@172.16.89.128\nThe authenticity of host '172.16.89.128 (172.16.89.128)' can't be established.\nED25519 key fingerprint is SHA256:Qx3o1n0mXf2kq9C8Yb7Lr2dW5uVtA6sZ0hPeJcK4gM8.\nThis key is not known by any other names.\nAre you sure you want to continue connecting (yes/no/[fingerprint])?",
    sshFirstLogin: "PS C:\\Users\\jin> ssh jin@172.16.89.128\nThe authenticity of host '172.16.89.128 (172.16.89.128)' can't be established.\nED25519 key fingerprint is SHA256:Qx3o1n0mXf2kq9C8Yb7Lr2dW5uVtA6sZ0hPeJcK4gM8.\nThis key is not known by any other names.\nAre you sure you want to continue connecting (yes/no/[fingerprint])? yes\nWarning: Permanently added '172.16.89.128' (ED25519) to the list of known hosts.\njin@172.16.89.128's password:\nPermission denied, please try again.\njin@172.16.89.128's password:\nLast login: Wed Nov 25 17:52:07 2026 from 172.16.89.1\n[jin@localhost ~]$ ",
  };

  function runCases(A, sampleText, D, concepts) {
    const linux = A.parseSamples(sampleText.linux);
    const win = A.parseSamples(sampleText.win);
    const setup = A.parseSamples(sampleText.setup || '');
    const block = (set, cmd) => {
      const b = set.find(x => x.command === cmd);
      if (!b) throw new Error('샘플에 없는 명령: ' + cmd);
      return b.output;
    };
    const L = cmd => block(linux, cmd);
    const W = cmd => block(win, cmd);
    const S = cmd => block(setup, cmd);
    // 실제 샘플을 다른 형태로 붙여 넣은 것처럼 바꾸기
    const withPrompt = (prompt, cmd, out) => prompt + ' ' + cmd + '\n' + out + '\n' + prompt + ' ';
    const crlf = s => s.replace(/\n/g, '\r\n');

    const results = [];
    function test(name, fn) {
      const errors = [];
      const t = {
        eq(actual, expected, label) {
          const a = JSON.stringify(actual), e = JSON.stringify(expected);
          if (a !== e) errors.push((label || '') + ' 기대값 ' + e + ', 실제값 ' + a);
        },
        ok(cond, label) { if (!cond) errors.push(label || '조건이 거짓'); },
      };
      try { fn(t); } catch (err) { errors.push('예외: ' + (err && err.stack || err)); }
      results.push({ name, ok: !errors.length, errors });
    }
    const has = (arr, s) => (arr || []).some(l => l.indexOf(s) >= 0);

    // ---------- 샘플 파일 자체 ----------
    test('샘플 파일: Linux 블록 19개, Windows 블록 5개를 읽는다', t => {
      t.eq(linux.length, 19, 'Linux 블록 수');
      t.eq(win.length, 5, 'Windows 블록 수');
      t.eq(win[0].command, 'ping 172.16.89.128', 'BOM 뒤 첫 명령');
    });
    test('실제 샘플 24개 모두 명령 종류를 알아본다', t => {
      linux.concat(win).forEach(b => {
        const cmd = A.parseCommand(b.command);
        const r = A.analyze(b.output);
        const want = cmd.kind === 'ping' && b.shell === 'PS>' ? 'win-ping' : cmd.kind;
        t.eq(r.kind, want, b.command);
        const r2 = A.analyze((b.shell === 'PS>' ? 'PS C:\\Users\\jin> ' : '[jin@localhost ~]$ ') + b.command + '\n' + b.output, { expect: want });
        t.ok(r2.status !== 'other' && r2.status !== 'unknown' || want === 'traceroute', b.command + ' (명령 줄 포함) 상태: ' + r2.status);
      });
    });

    // ---------- ip -br addr ----------
    test('실제 ip -br addr: ens160 172.16.89.128/24, lo는 후보에서 뺀다', t => {
      const r = A.analyze(L('ip -br addr'), { expect: 'ip-br-addr' });
      t.eq(r.status, 'ok'); t.eq(r.values.interfaces.length, 2);
      t.eq(r.values.candidates, ['ens160']);
      t.eq(r.values.primary, { name: 'ens160', ipv4: '172.16.89.128', prefix: 24 });
      const ens = r.values.interfaces[1];
      t.eq(ens.ipv6.map(a => a.address + '/' + a.prefix), ['fe80::20c:29ff:fe8f:fd2d/64']);
      t.ok(has(r.evidence.primary, '172.16.89.128/24'), '근거 줄');
    });
    test('[직접 만든 예시] 복수 인터페이스: ens160·ens224 둘 다 후보, virbr0(DOWN)은 사용 가능 목록에서 뺀다', t => {
      const r = A.analyze(MADE_UP.brMulti);
      t.eq(r.status, 'ok'); t.eq(r.outcome, 'multiple');
      t.eq(r.values.candidates, ['ens160', 'ens224', 'virbr0']);
      t.eq(r.values.usable.map(u => u.name + '=' + u.ipv4[0]), ['ens160=192.168.10.130', 'ens224=10.10.0.5']);
      t.eq(r.values.primary, null, '하나로 정하지 않는다');
    });
    test('[직접 만든 예시] 서로 다른 VM IP: 172.16.89.128과 192.168.10.130에서 정답이 달라진다', t => {
      const a = A.analyze(L('ip -br addr'));
      const b = A.analyze(MADE_UP.brOtherVm);
      t.eq(a.values.primary.ipv4, '172.16.89.128');
      t.eq(b.values.primary.ipv4, '192.168.10.130');
      t.eq(b.values.primary.name, 'ens33');
      t.eq(b.command, 'ip -br addr', 'jin@localhost:~$ 프롬프트의 명령 줄');
      const ra = A.analyze(L('ip route')), rb = A.analyze(MADE_UP.routeOtherVm);
      t.eq([ra.values.gateway, rb.values.gateway], ['172.16.89.2', '192.168.10.2']);
    });
    test('[직접 만든 예시] lo만 IPv4가 있으면 실패 응답', t => {
      const r = A.analyze(MADE_UP.brOnlyLo);
      t.eq(r.status, 'fail'); t.eq(r.outcome, 'no-ipv4');
    });

    // ---------- ip addr ----------
    test('실제 ip addr: inet과 inet6, 접두사 길이, brd를 구분한다', t => {
      const r = A.analyze(L('ip addr'), { expect: 'ip-addr' });
      t.eq(r.status, 'ok');
      const ens = r.values.interfaces.find(i => i.name === 'ens160');
      t.eq(ens.ipv4.map(a => [a.address, a.prefix, a.brd, a.scope]), [['172.16.89.128', 24, '172.16.89.255', 'global']]);
      t.eq(ens.ipv6.map(a => [a.address, a.prefix, a.scope]), [['fe80::20c:29ff:fe8f:fd2d', 64, 'link']]);
      t.eq(ens.mac, '00:0c:29:8f:fd:2d'); t.eq(ens.state, 'UP');
      t.ok(has(r.evidence['ipv4:ens160'], 'inet 172.16.89.128/24'), '근거 줄');
      t.eq(r.values.interfaces[0].ipv4[0].address, '127.0.0.1');
    });
    test('실제 ip addr show dev ens160: 지정한 장치를 target으로 잡는다', t => {
      const r = A.analyze('[jin@localhost ~]$ ip addr show dev ens160\n' + L('ip addr show dev ens160'));
      t.eq(r.status, 'ok'); t.eq(r.values.showDev, 'ens160');
      t.eq(r.values.target && r.values.target.ipv4[0].address, '172.16.89.128');
    });
    test('[직접 만든 예시] 없는 장치(ens33) → 실패 응답', t => {
      const r = A.analyze(MADE_UP.addrNoDevice);
      t.eq(r.kind, 'ip-addr'); t.eq(r.status, 'fail'); t.eq(r.values.missingDevice, 'ens33');
    });
    test('[직접 만든 예시] ip addr 끝이 잘림 → 일부 누락 의심', t => {
      const r = A.analyze(MADE_UP.addrCut);
      t.eq(r.status, 'partial'); t.ok(r.recopy, '다시 복사 안내');
    });

    // ---------- ip route / ip route get ----------
    test('실제 ip route: 기본 게이트웨이 172.16.89.2, 장치 ens160', t => {
      const r = A.analyze(L('ip route'));
      t.eq(r.status, 'ok'); t.eq(r.values.gateway, '172.16.89.2'); t.eq(r.values.defaultDev, 'ens160'); t.eq(r.values.defaultSrc, '172.16.89.128');
      t.eq(r.values.connected, [{ network: '172.16.89.0/24', dev: 'ens160', src: '172.16.89.128' }]);
      t.ok(has(r.evidence.gateway, 'default via 172.16.89.2'), '근거 줄');
    });
    test('[직접 만든 예시] default 줄이 없으면 일부 누락 의심', t => {
      const r = A.analyze(MADE_UP.routeNoDefault);
      t.eq(r.status, 'partial'); t.eq(r.values.gateway, null);
    });
    test('실제 ip route get 8.8.8.8: via 172.16.89.2를 거친다', t => {
      const r = A.analyze(L('ip route get 8.8.8.8'), { expect: 'ip-route-get' });
      t.eq(r.status, 'ok'); t.eq(r.values.via, '172.16.89.2'); t.eq(r.values.dev, 'ens160'); t.eq(r.values.direct, false); t.eq(r.values.src, '172.16.89.128');
    });
    test('실제 ip route get 172.16.89.2: 같은 서브넷이라 via가 없다', t => {
      const r = A.analyze(L('ip route get 172.16.89.2'), { expect: 'ip-route-get' });
      t.eq(r.status, 'ok'); t.eq(r.values.via, null); t.eq(r.values.direct, true); t.eq(r.outcome, 'direct');
    });

    // ---------- nslookup ----------
    test('실제 nslookup google.com: DNS 서버와 조회 결과를 구분한다', t => {
      const r = A.analyze(L('nslookup google.com'), { expect: 'nslookup' });
      t.eq(r.status, 'ok'); t.eq(r.outcome, 'answer');
      t.eq(r.values.serverAddress, '172.16.89.2'); t.eq(r.values.port, 53);
      t.eq(r.values.ipv4, ['142.250.198.142']); t.eq(r.values.ipv6, ['2404:6800:4005:81b::200e']);
      t.ok(r.values.answers.every(a => a.address !== '172.16.89.2'), 'DNS 서버 주소가 조회 결과에 섞이지 않는다');
      t.ok(has(r.evidence.server, '172.16.89.2#53'), '서버 근거 줄');
    });
    test('실제 nslookup NXDOMAIN과 시간 초과를 구분한다', t => {
      const nx = A.analyze(L('nslookup no-such-name.invalid'));
      const to = A.analyze(L('nslookup google.com 192.0.2.1'));
      t.eq([nx.status, nx.outcome], ['fail', 'nxdomain']); t.eq(nx.values.name, 'no-such-name.invalid');
      t.eq([to.status, to.outcome], ['fail', 'timeout']); t.eq(to.values.failedServer, '192.0.2.1');
      t.ok(has(nx.evidence.outcome, 'NXDOMAIN'), 'NXDOMAIN 근거'); t.ok(has(to.evidence.outcome, 'timed out'), '시간 초과 근거');
    });
    test('[직접 만든 예시] nslookup: 서버 줄만 있음/결과만 있음 → 일부 누락, SERVFAIL → 실패 응답', t => {
      t.eq(A.analyze(MADE_UP.nsServerOnly).status, 'partial');
      const a = A.analyze(MADE_UP.nsAnswerOnly);
      t.eq(a.status, 'partial'); t.eq(a.values.ipv4, ['142.250.198.142']);
      const s = A.analyze(MADE_UP.nsServfail); t.eq([s.status, s.outcome], ['fail', 'servfail']);
    });

    // ---------- ping (Linux) ----------
    test('실제 ping 172.16.89.2 / 8.8.8.8: 4번 보내 4번 받음', t => {
      ['ping -c 4 172.16.89.2', 'ping -c 4 8.8.8.8'].forEach(c => {
        const r = A.analyze(L(c), { expect: 'ping' });
        t.eq([r.status, r.outcome, r.values.transmitted, r.values.received, r.values.replies.length], ['ok', 'all', 4, 4, 4], c);
        t.eq(r.values.ttls, [128], c + ' TTL');
        t.ok(has(r.evidence.received, '4 received'), c + ' 근거 줄');
      });
    });
    test('실제 ping 응답 없음(172.16.89.1, 192.0.2.1): 실패 응답이지만 방화벽이라고 단정하지 않는다', t => {
      ['ping -c 4 -W 1 172.16.89.1', 'ping -c 4 -W 1 192.0.2.1'].forEach(c => {
        const r = A.analyze(L(c));
        t.eq([r.status, r.outcome, r.values.received], ['fail', 'none', 0], c);
        t.ok(!/방화벽이 (막|차단)/.test(r.message), c + ' 메시지가 원인을 단정하지 않는다');
      });
    });
    test('[직접 만든 예시] ping 일부 손실: 4번 중 3번', t => {
      const r = A.analyze(MADE_UP.pingPartialLoss);
      t.eq([r.status, r.outcome, r.values.received, r.values.lossPercent], ['ok', 'some', 3, 25]);
    });
    test('[직접 만든 예시] ping 통계 줄 없음 → 일부 누락 의심', t => {
      const r = A.analyze(MADE_UP.pingNoStats);
      t.eq(r.status, 'partial'); t.eq(r.values.replies.length, 2); t.eq(r.values.received, null);
    });
    test('[직접 만든 예시] ping 이름 조회 실패, Destination Host Unreachable', t => {
      const a = A.analyze(MADE_UP.pingResolveFail);
      t.eq([a.kind, a.status, a.outcome], ['ping', 'fail', 'resolve-fail']);
      const b = A.analyze(MADE_UP.pingUnreachable);
      t.eq([b.status, b.outcome, b.values.errors, b.values.unreachable.length], ['fail', 'none', 3, 3]);
    });

    // ---------- ping (Windows) ----------
    test('실제 Windows ping(한국어): 보냄 4, 받음 4, TTL 64', t => {
      const r = A.analyze(W('ping 172.16.89.128'), { expect: 'win-ping' });
      t.eq([r.status, r.outcome, r.values.sent, r.values.received, r.values.replies.length], ['ok', 'all', 4, 4, 4]);
      t.eq(r.values.ttls, [64]); t.eq(r.values.replies[0].below, true, '시간<1ms');
      t.eq(r.values.targetIp, '172.16.89.128');
      t.ok(has(r.evidence.received, '받음 = 4'), '근거 줄');
    });
    test('[직접 만든 예시] Windows ping: 시간 만료 4번 / 연결할 수 없음을 받음으로 세는 경우 / 영어판', t => {
      const a = A.analyze(MADE_UP.winPingTimeout);
      t.eq([a.status, a.outcome, a.values.timeouts, a.command], ['fail', 'none', 4, 'ping 172.16.89.1']);
      t.ok(/ICMP/.test(a.message), 'ICMP 차단 가능성을 설명한다');
      const b = A.analyze(MADE_UP.winPingUnreach);
      t.eq([b.status, b.outcome, b.values.received, b.values.destinationReplies, b.values.errorReplies], ['fail', 'none', 4, 0, 4]);
      const c = A.analyze(MADE_UP.winPingEnglish);
      t.eq([c.status, c.outcome, c.values.received, c.values.timeouts], ['ok', 'some', 3, 1]);
    });

    // ---------- ss ----------
    test('실제 ss -lnt: 22·631·9090, 22는 모든 주소, 631은 loopback', t => {
      const r = A.analyze(L('ss -lnt'), { expect: 'ss' });
      t.eq(r.status, 'ok'); t.eq(r.values.ports, ['22', '631', '9090']);
      const p22 = A.ssPort(r, 22), p631 = A.ssPort(r, 631), p9090 = A.ssPort(r, 9090), p443 = A.ssPort(r, 443);
      t.eq([p22.state, p22.scope], ['listening', 'all']); t.eq(p22.addresses, ['0.0.0.0:22', '[::]:22']);
      t.eq([p631.state, p631.scope], ['listening', 'loopback']);
      t.eq([p9090.state, p9090.scope], ['listening', 'all']);
      t.eq(p443.state, 'not-listening', '전체 출력에서 443이 없으면 없다고 말할 수 있다');
      t.ok(has(p22.lines, '0.0.0.0:22'), '근거 줄');
    });
    test('[직접 만든 예시] ss 일부만 복사: 제목 줄 없음 / 마지막 줄 잘림 → 443을 "없음"으로 단정하지 않는다', t => {
      const a = A.analyze(MADE_UP.ssHeadless, { expect: 'ss' });
      t.eq(a.status, 'partial'); t.eq(A.ssPort(a, 443).state, 'unknown'); t.eq(A.ssPort(a, 22).state, 'listening');
      t.ok(a.recopy && a.recopy.indexOf('State') >= 0, '다시 복사할 범위 안내');
      const b = A.analyze(MADE_UP.ssCutLast, { expect: 'ss' });
      t.eq(b.status, 'partial'); t.eq(A.ssPort(b, 9090).state, 'unknown');
    });
    test('[직접 만든 예시] ss: 127.0.0.1:443은 loopback에서만 수신 (# 프롬프트 포함)', t => {
      const r = A.analyze(MADE_UP.ssLoopback443);
      t.eq(r.status, 'ok'); t.eq(r.command, 'ss -lnt');
      const p = A.ssPort(r, 443); t.eq([p.state, p.scope], ['listening', 'loopback']);
    });

    // ---------- nc (Ncat) ----------
    test('실제 nc(Ncat): 연결 성공 / 연결 거부 / 시간 초과를 구분한다', t => {
      const ok = A.analyze('[jin@localhost ~]$ nc -vz -w 3 172.16.89.128 22\n' + L('nc -vz -w 3 172.16.89.128 22'));
      const rf = A.analyze('[jin@localhost ~]$ nc -vz -w 3 172.16.89.128 443\n' + L('nc -vz -w 3 172.16.89.128 443'));
      const to = A.analyze(L('nc -vz -w 3 192.0.2.1 22'));
      t.eq([ok.status, ok.outcome, ok.values.target, ok.values.port], ['ok', 'connected', '172.16.89.128', '22']);
      t.eq([rf.status, rf.outcome, rf.values.port], ['fail', 'refused', '443']);
      t.eq([to.status, to.outcome], ['fail', 'timeout']);
      t.ok(to.notes.some(n => n.indexOf('명령 줄') >= 0), '대상을 모르면 명령 줄 복사를 안내');
      t.ok(/로그인/.test(ok.message), '연결 성공이 로그인 성공이 아님을 설명');
    });
    test('[직접 만든 예시] nc: Version 줄만 있음 → 일부 누락 의심', t => {
      t.eq(A.analyze(MADE_UP.ncVersionOnly).status, 'partial');
    });

    // ---------- traceroute ----------
    test('실제 traceroute 172.16.89.2: 모두 * → 판정 불가', t => {
      const r = A.analyze(L('traceroute -n 172.16.89.2'));
      t.eq([r.status, r.outcome, r.values.hops.length, r.values.respondedHops.length, r.values.maxHops], ['unknown', 'no-response', 30, 0, 30]);
    });
    test('실제 traceroute 8.8.8.8: 1번 홉(172.16.89.2)만 응답 → 중간 홉만 응답', t => {
      const r = A.analyze(L('traceroute -n -w 2 8.8.8.8'), { expect: 'traceroute' });
      t.eq([r.status, r.outcome, r.values.destinationReached], ['ok', 'intermediate-only', false]);
      t.eq(r.values.respondedHops.map(h => [h.n, h.ips]), [[1, ['172.16.89.2']]]);
      t.eq(r.values.hops[0].rtts, [0.581, 0.236, 0.086]);
    });
    test('[직접 만든 예시] traceroute: 목적지 도달 / 중간에 끊김 / 머리줄 없음', t => {
      const a = A.analyze(MADE_UP.traceReached);
      t.eq([a.status, a.outcome, a.values.destinationHop], ['ok', 'reached', 3]);
      t.ok(has(a.evidence.destination, '192.0.2.20  5.402 ms'), '목적지 근거 줄');
      t.eq(A.analyze(MADE_UP.traceCut).status, 'unknown', '연속된 앞부분만으로 마지막 줄인지 확인할 수 없다');
      const c = A.analyze(MADE_UP.traceNoHeader);
      t.eq([c.kind, c.status], ['traceroute', 'partial']);
    });

    // ---------- Test-NetConnection ----------
    test('실제 Test-NetConnection 22: TCP 성공, SSH 로그인 성공으로 말하지 않는다', t => {
      const r = A.analyze(W('Test-NetConnection 172.16.89.128 -Port 22'), { expect: 'tnc' });
      t.eq([r.status, r.outcome, r.values.remotePort, r.values.tcpTestSucceeded], ['ok', 'tcp-ok', 22, true]);
      t.eq(r.values.sourceAddress, '172.16.89.1');
      t.ok(/로그인 성공.*확인한 것은 아니다/.test(r.message), '로그인과 구분');
      t.ok(has(r.evidence.tcpTestSucceeded, 'True'), '근거 줄');
    });
    test('실제 Test-NetConnection 443: TCP 실패, ping은 성공, 경고 줄을 근거로 남긴다', t => {
      const r = A.analyze(W('Test-NetConnection 172.16.89.128 -Port 443'));
      t.eq([r.status, r.outcome, r.values.pingSucceeded, r.values.tcpTestSucceeded], ['fail', 'tcp-fail', true, false]);
      t.ok(has(r.evidence.warnings, 'TCP connect to (172.16.89.128 : 443) failed'), '경고 근거 줄');
    });
    test('[직접 만든 예시] Test-NetConnection 한국어 경고와 PS 프롬프트 / TcpTestSucceeded 빠짐', t => {
      const r = A.analyze(MADE_UP.tncKoreanWarn);
      t.eq([r.status, r.outcome, r.values.pingSucceeded, r.values.warnings.length, r.command], ['fail', 'tcp-fail', false, 2, 'Test-NetConnection 192.168.10.130 -Port 443']);
      const p = A.analyze('PS C:\\Users\\jin> Test-NetConnection 172.16.89.128 -Port 22\n' + MADE_UP.tncPortNoResult);
      t.eq(p.status, 'partial');
    });

    // ---------- 빈 입력 / 다른 명령 / 판정 불가 / 도구 없음 ----------
    test('[직접 만든 예시] 빈 입력: 빈 문자열, 공백·줄바꿈만, 프롬프트만', t => {
      t.eq(A.analyze('').status, 'empty');
      t.eq(A.analyze('   \r\n\n\t\n').status, 'empty');
      t.eq(A.analyze('[jin@localhost ~]$ ').status, 'empty');
      t.eq(A.analyze(null).status, 'empty');
    });
    test('[직접 만든 예시] 명령 줄만 있고 출력 없음 → 일부 누락 의심', t => {
      const r = A.analyze('[jin@localhost ~]$ ss -lnt\n[jin@localhost ~]$ ');
      t.eq([r.kind, r.status], ['ss', 'partial']);
    });
    test('[직접 만든 예시] 다른 명령의 출력: ss를 기대했는데 ip route, ip -br addr을 기대했는데 os-release', t => {
      const a = A.analyze(L('ip route'), { expect: 'ss' });
      t.eq([a.status, a.kind], ['other', 'ip-route']); t.ok(a.recopy && a.recopy.indexOf('State') >= 0, 'ss 복사 안내');
      const b = A.analyze(MADE_UP.osRelease, { expect: 'ip-br-addr' });
      t.eq([b.status, b.kind], ['other', 'os-release']);
      const c = A.analyze(W('ping 172.16.89.128'), { expect: 'ping' });
      t.eq([c.status, c.kind], ['other', 'win-ping'], 'Linux ping 자리에 Windows ping');
    });
    test('[직접 만든 예시] 알아볼 수 없는 글 → 판정 불가', t => {
      const r = A.analyze(MADE_UP.unknownText, { expect: 'ping' });
      t.eq([r.status, r.kind], ['unknown', null]);
    });
    test('[직접 만든 예시] command not found → 도구 없음, 설치 명령 안내', t => {
      const a = A.analyze(MADE_UP.notFoundNslookup, { expect: 'nslookup' });
      t.eq([a.status, a.kind, a.values.tool, a.values.install], ['notfound', 'nslookup', 'nslookup', 'sudo dnf install -y bind-utils']);
      t.ok(has(a.evidence.tool, 'command not found'), '근거 줄');
      t.eq(A.analyze(MADE_UP.notFoundTraceroute).values.install, 'sudo dnf install -y traceroute');
      t.eq(A.analyze(MADE_UP.notFoundNcSudo).values.install, 'sudo dnf install -y nmap-ncat');
      const w = A.analyze(MADE_UP.notFoundWinSsh);
      t.eq([w.status, w.values.tool, w.values.os], ['notfound', 'ssh', 'windows']);
      t.ok(/OpenSSH/.test(w.message), 'OpenSSH 클라이언트 안내');
    });

    // ---------- 프롬프트·공백·CRLF ----------
    test('[직접 만든 예시] 프롬프트 4종 + CRLF + 탭: 결과가 원본과 같다', t => {
      const out = L('nslookup google.com');
      const base = A.analyze(out);
      ['[jin@localhost ~]$', 'jin@localhost:~$', '[root@localhost ~]#', '$'].forEach(p => {
        const r = A.analyze(crlf(withPrompt(p, 'nslookup google.com', out)));
        t.eq([r.status, r.values.serverAddress, r.values.ipv4, r.command], [base.status, '172.16.89.2', ['142.250.198.142'], 'nslookup google.com'], p);
        t.eq(r.ignoredLines.length, 2, p + ' 프롬프트 줄 2개 제외');
      });
    });
    test('[직접 만든 예시] 앞 공백·여분 빈 줄·명령 줄만(프롬프트 없이) 복사', t => {
      const out = L('ping -c 4 8.8.8.8').split('\n').map(l => '  ' + l).join('\n');
      const r = A.analyze('ping -c 4 8.8.8.8\n\n\n' + out + '\n\n');
      t.eq([r.status, r.values.received, r.command], ['ok', 4, 'ping -c 4 8.8.8.8']);
      const b = A.analyze('  ' + L('ip -br addr').replace(/\n/g, '\n   '));
      t.eq(b.values.primary && b.values.primary.ipv4, '172.16.89.128');
    });
    test('[직접 만든 예시] 두 명령을 한꺼번에 붙여 넣으면 기대한 명령 부분을 고른다', t => {
      const text = '[jin@localhost ~]$ ip route\n' + L('ip route') + '\n[jin@localhost ~]$ ss -lnt\n' + L('ss -lnt') + '\n[jin@localhost ~]$ ';
      const a = A.analyze(text, { expect: 'ip-route' });
      t.eq([a.kind, a.status, a.values.gateway], ['ip-route', 'ok', '172.16.89.2']);
      const b = A.analyze(text, { expect: 'ss' });
      t.eq([b.kind, b.status], ['ss', 'ok']);
    });
    test('재입력 후 재분석: 같은 질문에 새 출력의 값이 나온다 (이전 결과가 남지 않는다)', t => {
      const first = A.analyze(L('ip route'), { expect: 'ip-route' });
      const second = A.analyze(MADE_UP.routeOtherVm, { expect: 'ip-route' });
      const third = A.analyze(L('ip route'), { expect: 'ip-route' });
      t.eq([first.values.gateway, second.values.gateway, third.values.gateway], ['172.16.89.2', '192.168.10.2', '172.16.89.2']);
    });

    // ---------- 2차: command-not-found 도우미 형식 ----------
    test('[직접 만든 예시] "command not found..." + Install package 줄 → 도구 없음, 설치 안내', t => {
      const r = A.analyze(MADE_UP.nfHelperInstall, { expect: 'traceroute' });
      t.eq([r.status, r.kind, r.values.tool, r.values.install], ['notfound', 'traceroute', 'traceroute', 'sudo dnf install -y traceroute']);
      t.ok(has(r.evidence.tool, 'command not found...') && has(r.evidence.tool, 'Install package'), '근거 줄 2개');
      t.ok(/\[N\/y\]/.test(r.message), 'y로 바로 설치할 수 있다는 안내');
      const p = A.analyze(MADE_UP.nfHelperPkgDiffers);
      t.eq([p.status, p.kind, p.values.package, p.values.install], ['notfound', 'nslookup', 'bind-utils', 'sudo dnf install -y bind-utils'], 'Install package 줄의 패키지 이름');
    });
    test('[직접 만든 예시] 주소를 명령처럼 입력: "bash: 172.16.89.128: command not found..."', t => {
      const r = A.analyze(MADE_UP.nfIpTyped);
      t.eq([r.status, r.values.tool, r.values.notACommand, r.values.install], ['notfound', '172.16.89.128', true, undefined]);
      t.ok(/명령이 아니라 주소/.test(r.message), '주소만 입력했다는 설명');
    });
    test('[직접 만든 예시] Similar command is / Similar commands are 줄', t => {
      const a = A.analyze(MADE_UP.nfSimilar);
      t.eq([a.status, a.values.tool, a.values.similar], ['notfound', 'pign', 'ping']);
      const b = A.analyze(MADE_UP.nfSimilarMany);
      t.eq([b.status, b.values.tool, b.values.similar], ['notfound', 's', 'ss']);
    });
    test('[직접 만든 예시] "-bash:" / "bash: line 1:" 앞머리', t => {
      const a = A.analyze(MADE_UP.nfDashBash);
      t.eq([a.status, a.kind, a.values.install], ['notfound', 'nc', 'sudo dnf install -y nmap-ncat']);
      const b = A.analyze(MADE_UP.nfBashLine1);
      t.eq([b.status, b.kind, b.values.install], ['notfound', 'traceroute', 'sudo dnf install -y traceroute']);
    });
    test('[직접 만든 예시] PowerShell "\'node\' 용어가 cmdlet ... 인식되지 않습니다" (줄바꿈된 경우 포함)', t => {
      const a = A.analyze(MADE_UP.nfWinNode);
      t.eq([a.status, a.values.tool, a.values.os, a.values.install], ['notfound', 'node', 'windows', undefined]);
      const b = A.analyze(MADE_UP.nfWinWrapped);
      t.eq([b.status, b.values.tool], ['notfound', 'node']);
    });

    // ---------- 2차: 목적지에서 받은 정상 응답 수 ----------
    test('실제 Windows ping 172.16.89.200: 통계 받음 = 1이지만 목적지 응답은 0 (172.16.89.1의 오류 응답)', t => {
      const r = A.analyze(W('ping 172.16.89.200'), { expect: 'win-ping' });
      t.eq([r.status, r.outcome, r.values.sent, r.values.received], ['fail', 'none', 4, 1]);
      t.eq([r.values.destinationReplies, r.values.errorReplies, r.values.timeouts, r.values.targetIp], [0, 1, 3, '172.16.89.200']);
      t.ok(has(r.evidence.notFromDestination, '172.16.89.1의 응답: 대상 호스트에 연결할 수 없습니다'), '오류 응답 근거 줄');
      t.ok(has(r.evidence.received, '받음 = 1'), '통계 근거 줄');
      t.eq(r.evidence.destinationReplies, undefined, '목적지 응답 근거 줄 없음');
      t.ok(/172\.16\.89\.1/.test(r.message) && /0개/.test(r.message), '통계와 다른 이유를 설명');
    });
    test('실제 Windows ping no-such-name.invalid: ICMP 실패가 아니라 이름 조회 실패', t => {
      const r = A.analyze(W('ping no-such-name.invalid'), { expect: 'win-ping' });
      t.eq([r.kind, r.status, r.outcome, r.values.target], ['win-ping', 'fail', 'resolve-fail', 'no-such-name.invalid']);
      t.ok(/이름 조회 실패/.test(r.message), '이름 조회 실패로 설명');
      t.ok(has(r.evidence.error, '호스트를 찾을 수 없습니다'), '근거 줄');
    });
    test('실제 Windows ping 172.16.89.128: 목적지 응답 4 = 통계 받음 4', t => {
      const r = A.analyze(W('ping 172.16.89.128'));
      t.eq([r.values.destinationReplies, r.values.errorReplies, r.values.received], [4, 0, 4]);
      // 근거 줄은 같은 내용을 한 번만 남긴다(샘플에 "시간=2ms" 줄이 2개 있다)
      t.eq(r.evidence.destinationReplies.length, 3);
    });
    test('[직접 만든 예시] Windows ping: 받음 = 2인데 응답 줄 1개만 복사 → 일부 누락 의심', t => {
      const r = A.analyze(MADE_UP.winPingMissingLine);
      t.eq([r.status, r.values.destinationReplies, r.values.received], ['partial', 1, 2]);
    });
    test('[직접 만든 예시] Linux ping: "From 172.16.89.2 ... Destination Host Unreachable"은 목적지 응답이 아니다', t => {
      const a = A.analyze(MADE_UP.pingMixedUnreach);
      t.eq([a.status, a.outcome, a.values.destinationReplies, a.values.errorReplies], ['ok', 'some', 2, 1]);
      t.ok(has(a.evidence.notFromDestination, 'From 172.16.89.2 icmp_seq=1'), '오류 알림 근거 줄');
      t.ok(a.notes.some(n => /목적지 응답으로 세지 않는다/.test(n)), '세지 않는 이유');
      const b = A.analyze(MADE_UP.pingUnreachable);
      t.eq([b.values.destinationReplies, b.values.errorReplies], [0, 3]);
      const c = A.analyze(L('ping -c 4 8.8.8.8'));
      t.eq([c.values.destinationReplies, c.values.errorReplies], [4, 0], '실제 샘플');
    });

    // ---------- 3차: 실행 위치가 틀린 경우 ----------
    test('[직접 만든 예시] Linux 명령을 Windows PowerShell에서 실행: 설치 안내 대신 SSH 접속 안내', t => {
      const r = A.analyze("PS C:\\Users\\jin> ip -br addr\nip : 'ip' 용어가 cmdlet, 함수, 스크립트 파일 또는 실행할 수 있는 프로그램 이름으로 인식되지 않습니다.", { expect: 'ip-br-addr' });
      t.eq([r.status, r.kind, r.values.wrongPlace, r.values.install], ['notfound', 'ip-br-addr', 'windows', undefined]);
      t.ok(/ssh/.test(r.message), 'SSH 접속 안내');
    });
    test('[직접 만든 예시] Windows 명령을 VM 안에서 실행: 설치 안내 없이 exit 안내', t => {
      const r = A.analyze('[jin@localhost ~]$ Test-NetConnection 172.16.89.128 -Port 22\nbash: Test-NetConnection: command not found...');
      t.eq([r.status, r.values.wrongPlace, r.values.install], ['notfound', 'linux', undefined]);
      t.ok(/exit/.test(r.message), 'exit 안내');
    });

    // ---------- 0단계: 실습 환경 준비 (samples-setup.txt) ----------
    test('실제 샘플(0단계): 블록 5개를 읽고 명령 줄을 붙여도 모두 정상으로 읽는다', t => {
      t.eq(setup.map(b => b.command), ['cat /etc/os-release', 'ping -c 4 8.8.8.8', 'ping -c 4 google.com', 'sudo dnf install -y bind-utils traceroute nmap-ncat', 'ssh jin@172.16.89.128']);
      const want = ['os-release', 'ping', 'ping', 'dnf', 'ssh'];
      setup.forEach((b, i) => {
        const r = A.analyze(b.output, { expect: want[i] });
        t.eq([r.kind, r.status], [want[i], 'ok'], b.command + ' (출력만)');
        const pre = b.shell === 'PS>' ? 'PS C:\\Users\\jin> ' : 'jin@localhost:~$ ';
        const r2 = A.analyze(pre + b.command + '\n' + b.output, { expect: want[i] });
        t.eq([r2.kind, r2.status], [want[i], 'ok'], b.command + ' (명령 줄 포함)');
      });
    });
    test('실제 cat /etc/os-release: PRETTY_NAME과 지원 버전 판정', t => {
      const r = A.analyze(S('cat /etc/os-release'), { expect: 'os-release' });
      t.eq([r.values.prettyName, r.values.versionId, r.values.idLike, r.values.support], ['CentOS Stream 10 (Coughlan)', '10', 'rhel fedora', 'supported']);
      t.ok(has(r.evidence.prettyName, 'PRETTY_NAME='), '근거 줄');
      t.eq(r.unparsed, [], '모든 줄을 알아본다');
    });
    test('[직접 만든 예시] os-release 판정: CentOS Linux 7은 지원 종료, 파일 이름 오타, PRETTY_NAME 누락', t => {
      const a = A.analyze(MADE_UP.osCentos7, { expect: 'os-release' });
      t.eq([a.status, a.values.support], ['ok', 'eol']);
      const b = A.analyze(MADE_UP.osNoFile, { expect: 'os-release' });
      t.eq([b.status, b.outcome, b.kind], ['fail', 'no-file', 'os-release']);
      t.ok(/하이픈/.test(b.message), '철자 안내');
      const c = A.analyze(MADE_UP.osNoPretty, { expect: 'os-release' });
      t.eq(c.status, 'partial');
    });
    test('[직접 만든 예시] 학습자가 적은 OS 이름 판정(classifyOs)', t => {
      const s = x => A.classifyOs(x).support;
      t.eq(['CentOS Stream 10 (Coughlan)', 'CentOS Stream 9', 'Rocky Linux 9.4 (Blue Onyx)', 'AlmaLinux 10.0', 'CentOS Linux 7 (Core)', 'CentOS Linux 8', 'CentOS Stream 8', 'Rocky Linux 8.10', 'Ubuntu 24.04 LTS', ''].map(s),
        ['supported', 'supported', 'supported', 'supported', 'eol', 'eol', 'eol', 'unlisted', 'other', 'other']);
    });
    test('실제 sudo dnf install: traceroute는 새로 설치, bind-utils·nmap-ncat은 이미 설치', t => {
      const cmd = 'sudo dnf install -y bind-utils traceroute nmap-ncat';
      const r = A.analyze('[jin@localhost ~]$ ' + cmd + '\n' + S(cmd), { expect: 'dnf' });
      t.eq([r.status, r.outcome], ['ok', 'complete']);
      t.eq(r.values.packages, { 'bind-utils': 'already', traceroute: 'new', 'nmap-ncat': 'already' });
      t.eq([r.values.gpgImported, r.values.sudoPrompt], [true, true]);
      t.ok(has(r.evidence['pkg:traceroute'], 'traceroute'), '근거 줄');
      t.eq(r.unparsed, [], '모든 줄을 알아본다');
    });
    test('[직접 만든 예시] dnf: Nothing to do / 비밀번호 3번 틀림 / sudoers 없음 / 저장소 실패 / 패키지 이름 오타', t => {
      const a = A.analyze(MADE_UP.dnfNothing, { expect: 'dnf' });
      t.eq([a.status, a.outcome, a.values.packages.traceroute], ['ok', 'nothing', 'already']);
      t.eq([A.analyze(MADE_UP.dnfWrongPw).status, A.analyze(MADE_UP.dnfWrongPw).outcome], ['fail', 'wrong-password']);
      t.eq(A.analyze(MADE_UP.dnfNotSudoer).outcome, 'not-sudoer');
      t.eq(A.analyze(MADE_UP.dnfRepoFail, { expect: 'dnf' }).outcome, 'repo');
      const e = A.analyze(MADE_UP.dnfNoMatch, { expect: 'dnf' });
      t.eq([e.status, e.outcome, e.values.noMatch], ['fail', 'no-match', ['tracerout']]);
    });
    test('실제 ssh 접속: 비밀번호 뒤 리눅스 프롬프트가 나오면 접속 성공', t => {
      const r = A.analyze('PS C:\\Users\\jin> ssh jin@172.16.89.128\n' + S('ssh jin@172.16.89.128'), { expect: 'ssh' });
      t.eq([r.status, r.outcome, r.values.user, r.values.host], ['ok', 'connected', 'jin', '172.16.89.128']);
      t.ok(has(r.evidence.login, 'jin@localhost:~$'), '프롬프트 줄이 근거');
    });
    test('[직접 만든 예시] ssh: timed out / refused / Permission denied(root) / 호스트 확인 질문 / 첫 접속 후 성공 / ssh 없음', t => {
      t.eq([A.analyze(MADE_UP.sshTimeout).status, A.analyze(MADE_UP.sshTimeout).outcome], ['fail', 'timeout']);
      t.eq(A.analyze(MADE_UP.sshRefused).outcome, 'refused');
      const d = A.analyze(MADE_UP.sshDenied, { expect: 'ssh' });
      t.eq([d.status, d.outcome, d.values.user], ['fail', 'denied', 'root']);
      t.ok(/root/.test(d.message), 'root 안내');
      const keyOnly = A.analyze('ssh jin@192.0.2.20\njin@192.0.2.20: Permission denied (publickey).', { expect: 'ssh' });
      t.eq(keyOnly.outcome, 'denied');
      t.ok(keyOnly.message.includes('인증을 거부') && !keyOnly.message.includes('비밀번호가 틀'), '공개 키 인증 거부를 비밀번호 오류로 단정하지 않는다');
      const q = A.analyze(MADE_UP.sshHostQuestion, { expect: 'ssh' });
      t.eq([q.status, q.outcome], ['partial', 'host-question']);
      t.ok(/yes/.test(q.message), 'yes 안내');
      const f = A.analyze(MADE_UP.sshFirstLogin, { expect: 'ssh' });
      t.eq([f.status, f.outcome, f.values.denied, f.values.keyAdded], ['ok', 'connected', 1, true]);
      t.ok(f.notes.some(note => note.includes('인증 재시도 요청이 1번')), '중간 재시도와 최종 로그인 성공을 구분한다');
      const n = A.analyze(MADE_UP.notFoundWinSsh, { expect: 'ssh' });
      t.eq([n.status, n.kind], ['notfound', 'ssh']);
      t.ok(/OpenSSH/.test(n.message), 'OpenSSH 안내');
    });
    test('[직접 만든 예시] ssh로 접속한 뒤 이어서 실행한 ip -br addr도 함께 붙여 넣으면 각각 읽는다', t => {
      const txt = MADE_UP.sshFirstLogin + 'ip -br addr\n' + 'lo               UNKNOWN        127.0.0.1/8 ::1/128\nens160           UP             192.168.10.130/24';
      t.eq(A.analyze(txt, { expect: 'ssh' }).outcome, 'connected');
      t.eq(A.analyze(txt, { expect: 'ip-br-addr' }).values.primary.ipv4, '192.168.10.130');
    });

    // ---------- 1단계 나머지 명령 ----------
    test('[직접 만든 예시] ip route get의 RTNETLINK 오류 줄은 명령 줄을 따라 ip route get으로 읽는다', t => {
      const r = A.analyze('[jin@localhost ~]$ ip route get 10.9.9.9\nRTNETLINK answers: Network is unreachable', { expect: 'ip-route-get' });
      t.eq([r.kind, r.status, r.outcome], ['ip-route-get', 'fail', 'unreachable']);
      const r2 = A.analyze('[jin@localhost ~]$ ip route\nRTNETLINK answers: Operation not permitted', { expect: 'ip-route' });
      t.eq(r2.kind, 'ip-route', 'ip route의 오류는 그대로 ip route');
    });
    test('[직접 만든 예시] traceroute 비교용: 중간 홉이 * * *여도 마지막에 목적지가 나오면 목적지 응답 확인', t => {
      const r = A.analyze('traceroute to 203.0.113.10 (203.0.113.10), 30 hops max, 60 byte packets\n 1  172.16.89.2  0.512 ms  0.301 ms  0.288 ms\n 2  * * *\n 3  198.51.100.1  8.104 ms  7.992 ms  8.051 ms\n 4  203.0.113.10  9.870 ms  9.802 ms  9.911 ms', { expect: 'traceroute' });
      t.eq([r.status, r.outcome, r.values.destinationHop], ['ok', 'reached', 4]);
      const g = A.analyze(L('traceroute -n 172.16.89.2'), { expect: 'traceroute' });
      t.eq([g.status, g.outcome], ['unknown', 'no-response'], '실제: 게이트웨이 30홉 모두 *');
      const o = A.analyze(L('traceroute -n -w 2 8.8.8.8'), { expect: 'traceroute' });
      t.eq([o.status, o.outcome, o.values.lastResponder], ['ok', 'intermediate-only', '172.16.89.2'], '실제: 8.8.8.8은 1홉만');
    });

    test('[직접 만든 예시] 0-4 본문·수기 점검·붙여넣기 점검은 같은 지문 대조 순서를 안내한다', t => {
      const c = D.CARDS['setup-ssh'];
      const q = c.ask[0];
      const waiting = c.check({ answers: { [q.key]: q.choices[5] } });
      const pasted = c.check({ result: A.analyze(MADE_UP.sshHostQuestion) });
      const stopped = c.check({ result: A.analyze(MADE_UP.sshHostQuestion + ' no\nHost key verification failed.') });
      t.eq([waiting.state, pasted.state, stopped.state], ['unknown', 'unknown', 'problem']);
      for (const text of [c.endsSteps[0], waiting.why, pasted.why, stopped.why]) {
        t.ok(/PowerShell.*키 종류.*CentOS VM 콘솔.*ssh_host_ed25519_key.pub.*ECDSA.*RSA.*SHA256:.*일치할 때만.*yes.*no.*VM 주소와 키 종류/.test(text), text);
      }
      const login = A.analyze(MADE_UP.sshFirstLogin);
      t.ok(/접속했다/.test(c.check({ result: login }).why));
      t.ok(has(login.notes, '대조했는지는 이 출력으로 알 수 없다'));
    });
    test('1-7 실제 LISTEN 표와 재구성한 주소별 표에 맞는 선택지·해설을 표시한다', t => {
      const sample = L('ss -lnt'), header = sample.split('\n')[0];
      const choices = D.CARDS.ss.questions.find(q => q.key === 'ss.scope22').choices;
      for (const [address, choice] of [['0.0.0.0', 0], ['127.0.0.1', 1], ['172.16.89.128', 3]]) {
        const r = A.analyze(choice === 0 ? sample : header + '\nLISTEN 0 128 ' + address + ':22 0.0.0.0:*');
        const rule = D.RULES['ss.scope22'](r);
        t.eq(rule.accept, [choices[choice]]); t.ok(rule.explain.includes(address));
        t.ok(/1-9/.test(rule.explain) && /1-9/.test(r.message));
        t.ok(!/다른 PC에서 오는 연결도 받는다/.test(rule.explain));
      }
    });
    test('1-8 실제 명령과 Ncat 출력을 붙여 넣으면 세 질문과 거절 해설을 채점한다', t => {
      const env = { ipv4: '172.16.89.128' };
      const q = D.CARDS.nc.questions;
      for (const [i, target, port] of [[0, env.ipv4, '22'], [1, env.ipv4, '443'], [2, '192.0.2.1', '22']]) {
        const cmd = 'nc -vz -w 3 ' + target + ' ' + port;
        const r = A.analyze(withPrompt('jin@localhost:~$', cmd, L(cmd)));
        const rules = q.map(item => D.RULES[item.key](r, { env }));
        t.eq(rules.map(rule => rule.show), [q[0].choices[i], port, q[2].choices[i === 2 ? 1 : 0]]);
        if (i === 1) {
          t.ok(/443.*TCP 연결에 거절 응답.*ss -lnt.*수신 주소/.test(r.message));
          t.eq(rules[0].explain, r.message); t.ok(has(rules[1].lines, cmd));
        }
      }
    });
    const traceHeader = 'traceroute to 192.0.2.1 (192.0.2.1), 30 hops max, 60 byte packets\n';
    const endH = '1  172.16.89.2  1.0 ms !H  1.0 ms !H  1.0 ms !H';
    const mixed = '1  172.16.89.2  1.0 ms !H  *  *';
    const destination = '192.0.2.1  1.0 ms  1.0 ms  1.0 ms';
    for (const [name, rows, status, complete, end, reached] of [
      ['목적지 응답 종료', '1  ' + destination, 'ok', true, 'destination', true],
      ['도달 불가 종료', endH, 'ok', true, 'host-unreachable', false],
      ['중간 !H 이후 목적지 응답', mixed + '\n2  ' + destination, 'ok', true, 'destination', true],
      ['중간 별표 이후 목적지 응답', '1  * * *\n2  ' + destination, 'ok', true, 'destination', true],
      ['2번 홉 복사 누락', '1  * * *\n3  ' + destination, 'partial', false, 'destination', true],
      ['마지막인지 알 수 없는 !H', mixed, 'unknown', null, null, false],
      ['마지막 !H 뒤 VM 프롬프트', mixed + '\njin@localhost:~$', 'ok', true, 'host-unreachable', false],
      ['중간 !H 뒤 다른 홉에서 복사 끝', mixed + '\n2  * * *', 'unknown', null, null, false],
      ['직접 중단한 뒤 VM 프롬프트', mixed + '\n^C\njin@localhost:~$', 'unknown', null, 'interrupted', false],
    ]) test('[직접 만든 예시] 1-10 ' + name, t => {
      const r = A.analyze(traceHeader + rows);
      t.eq([r.status, r.values.complete, r.values.endReason, r.values.destinationReached], [status, complete, end, reached]);
      const card = D.CARDS.traceroute;
      const seen = D.RULES['tr.seen'](r), judge = D.RULES['tr.judge'](r);
      if (complete) {
        t.eq(card.fixFor(r), reached ? 'reached' : 'unreachable');
        t.ok(seen.show.includes(reached ? '목적지 응답' : '!H'));
        t.ok(judge.show.includes(reached ? '닿는 것을 확인' : '판정하기 어렵다'));
        if (!reached) t.ok(has(judge.lines, '!H') && /목적지 응답은 확인되지 않았다/.test(seen.explain));
      } else {
        t.ok(seen.skip); t.eq(card.fixFor(r), 'uncertain');
        t.ok(status === 'partial' ? /빠졌다/.test(r.message) : /판정하기 어렵다/.test(r.message));
      }
    });
    test('2단계 첫 방문과 수기 기록은 터미널 원문을 만들지 않는다', t => {
      const empty = concepts.record('ping', { ipv4: '10.0.0.2' }, {}, 0);
      const manual = concepts.record('setup-ssh', { answers: { 'setup.ssh.result': '로그인했다' } }, {}, 0);
      t.eq([empty.text, empty.result, manual.text, manual.result], ['', null, '', null]);
      t.eq(manual.source, '내가 기록한 접속 결과');
    });
    test('2단계 실제 출력과 분석 결과를 재사용하고 예시로 전환해도 원문을 보존한다', t => {
      const text = W('Test-NetConnection 172.16.89.128 -Port 443');
      const previous = { text, result: A.analyze(text) };
      const real = concepts.record('tnc', previous, {}, 0);
      const ex = concepts.record('tnc', previous, {mode:'example'}, 0);
      t.ok(real.result === previous.result); t.eq(real.text, text);
      t.ok(concepts.direction(real).includes('443번')); t.eq(ex.source, '예시 출력');
      t.ok(concepts.summary(ex).includes('True')); t.ok(concepts.summary(real).includes('False'));
    });
    test('2단계의 네 근거 문제는 실제 출력의 정답·오답·미입력을 구분한다', t => {
      for (const [key, text] of [['ip-addr-dev', L('ip addr show dev ens160')], ['route-get', L('ip route get 8.8.8.8')], ['nslookup', L('nslookup no-such-name.invalid')], ['tnc', W('Test-NetConnection 172.16.89.128 -Port 22')]]) {
        const rec = concepts.record(key, {}, {mode:'paste', text}, 0);
        const line = concepts.answerLines(rec)[0];
        t.ok(line && text.includes(line)); t.eq(concepts.judge(rec, line), '정답');
        t.eq(concepts.judge(rec, text.split('\n')[0] === line ? 'cache' : text.split('\n')[0] || '다른 줄'), '다시 확인');
        t.eq(concepts.judge(rec, ''), '미입력');
      }
    });
    test('2단계에 다른 명령을 붙여 넣으면 해당 활동의 근거로 채점하지 않는다', t => {
      const rec = concepts.record('tnc', {}, { mode:'paste', text:L('ss -lnt') }, 0);
      t.eq(rec.result.status, 'other'); t.eq(concepts.answerLines(rec), []); t.eq(concepts.judge(rec, 'LISTEN'), '판정 보류');
    });
    test('2-5는 가린 검사마다 별도 다음 행동과 추론 범위를 제시한다', t => {
      const last = concepts.pages[4];
      t.eq(last.sources, ['ping','ss','tnc','setup-ssh']);
      t.eq(new Set(last.sources.map(k => concepts.next[k])).size, 4);
      for (const [k,pattern] of [['ping',/ICMP/],['ss',/ss -lnt/],['tnc',/Test-NetConnection/],['setup-ssh',/SSH 로그인을 시도하고 인증 뒤/]]) t.ok(pattern.test(concepts.next[k]));
    });
    test('2-4 근거 선택지의 값은 Windows 원문 안의 연속 공백을 보존한다', t => {
      const text = W('Test-NetConnection 172.16.89.128 -Port 443');
      const host = {};
      concepts.open(host, concepts.pages[3], key => ({text:key === 'tnc' ? text : ''}), s => String(s));
      const line = text.split(/\r?\n/).find(l => l.startsWith('TcpTestSucceeded'));
      t.ok(host.innerHTML.includes('value="' + line + '"'), '브라우저가 선택지 표시 문구의 공백을 접어도 값은 원문과 같아야 한다');
    });
    test('2-5 가림을 바꾸면 해당 원문과 이전 해설이 화면에서 사라진다', t => {
      const host = {querySelector: () => ({scrollIntoView() {}})};
      const page = Object.assign({}, concepts.pages[4], {id:'test-hidden'});
      concepts.open(host, page, () => ({}), s => String(s));
      host.onclick({target:{dataset:{examples:''}}});
      t.ok(!host.innerHTML.includes('data-source="setup-ssh"') && !host.innerHTML.includes('Last login:'));
      host.onsubmit({preventDefault() {}});
      t.ok(host.innerHTML.includes('미입력 ·'));
      for (let i = 0; i < 4; i++) host.oninput({target:{dataset:{writing:String(i)}, value:'자유롭게 쓴 관찰'}});
      host.onsubmit({preventDefault() {}});
      t.ok(host.innerHTML.includes(concepts.next['setup-ssh']));
      host.onchange({target:{dataset:{hidden:''}, value:'tnc'}});
      t.ok(!host.innerHTML.includes('data-source="tnc"') && !host.innerHTML.includes('TcpTestSucceeded : True'));
      t.ok(!host.innerHTML.includes(concepts.next['setup-ssh']));
    });
    const passed = results.filter(r => r.ok).length;
    return { results, passed, failed: results.length - passed, total: results.length };
  }

  return { runCases, MADE_UP };
});
