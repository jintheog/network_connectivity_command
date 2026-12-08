/* 사건의 검사 조건, 모의 출력, 근거 해석. DOM 없이도 같은 판정을 실행한다. */
(function (root) {
  'use strict';
  const A = root.NetAnalyzer, D = root.LabData, C = root.LabConcepts;
  const places = { win: 'Windows PC의 PowerShell', vm: 'VMware의 CentOS VM 콘솔' };
  const scenarios = {
    dns: { title: 'DNS 조회', symptom: 'CentOS에서 평소 쓰던 이름으로 접속할 수 없습니다.', target: '고객이 입력한 도메인 이름', tests: ['dns','ping','route'], variants: ['주소 반환','이름 없음','응답 시간 초과'] },
    ssh: { title: 'SSH 접속', symptom: '제 Windows PC에서 실습 서버에 로그인할 수 없습니다.', target: 'CentOS VM의 SSH 서비스', tests: ['addr','ping','tcp','ss','ssh'], variants: ['계정 접속 문의'] },
    https: { title: 'HTTPS 접속', symptom: '이름 조회와 ping에는 답이 오는데 웹페이지가 열리지 않습니다.', target: '고객이 사용한 HTTPS 주소와 서비스 포트', tests: ['dns','ping','tcp','ss','nc','web'], variants: ['웹페이지 접속 문의'] },
    trace: { title: '경로 추적', symptom: '중간에 답이 없는 구간이 보입니다. 어디까지 갔는지 모르겠습니다.', target: 'VM에서 검사할 목적지 IP 주소', tests: ['trace','route','ping'], variants: ['중간 별표','도달 불가 알림','마지막 줄 미확인'] },
  };
  Object.entries(scenarios).forEach(([id,s],i) => D.PAGES.push({
    id:'incident-' + id, incident:id, no:'3-' + (i+1), group:'3단계 · 통신 트러블슈팅', title:s.title, menu:s.title, cards:[],
  }));
  const tests = {
    dns: ['이름 조회 · nslookup','nslookup'], ping: ['목적지 응답 · ping','ping'],
    route: ['선택 경로 · ip route get','route-get'], addr: ['VM 주소 · ip -br addr','ip-br-addr'],
    tcp: ['PC의 TCP 연결 · Test-NetConnection','tnc'], ss: ['서버의 수신 상태 · ss -lnt','ss'],
    ssh: ['계정 로그인 · ssh','setup-ssh'], nc: ['VM 내부 TCP 연결 · nc','nc'],
    web: ['HTTPS 응답 · curl.exe',null], trace: ['홉 응답 · traceroute','traceroute'],
  };
  function allowed(id,k,place) {
    if (!scenarios[id].tests.includes(k)) return false;
    if (k === 'ping' || k === 'dns') return place === 'vm' || (place === 'win' && ['https','ssh'].includes(id));
    return place === (['tcp','ssh','web'].includes(k) ? 'win' : 'vm');
  }
  const ip = '172.16.89.128', resolver = '172.16.89.2', external = '203.0.113.8';
  function defaults(id,mode,env) {
    const mock = mode !== 'real';
    let target = mock ? ip : env.ipv4 || '';
    if (id === 'dns') target = mock ? 'office.example.test' : 'google.com';
    if (id === 'https') target = mock ? 'web.example.test' : '';
    if (id === 'trace') target = mock ? external : env.gateway || '';
    return { target, auxiliary:mock ? resolver : env.gateway || '', user:mock ? 'jin' : env.user || '', port:id === 'https' ? '443' : '22', path:'/' };
  }
  function command(k,place,p) {
    const h = p.target;
    const commands = { dns:'nslookup '+h, ping:(place === 'win' ? 'ping ' : 'ping -c 4 ')+h,
      route:'ip route get '+h, addr:'ip -br addr', tcp:'Test-NetConnection '+h+' -Port '+p.port,
      ss:'ss -lnt', ssh:'ssh '+(p.port === '22' ? '' : '-p '+p.port+' ')+p.user+'@'+h,
      nc:'nc -vz -w 3 '+h+' '+p.port, trace:'traceroute -n -w 2 '+h,
      web:'curl.exe -sS -D - -o NUL --max-time 15 "https://'+h+':'+p.port+p.path+'"' };
    return commands[k];
  }
  function sample(id,k,place,p,variant) {
    const h = p.target, port = p.port, web = id === 'https', dest = h.includes('example.test') ? ip : h;
    const cmd = command(k,place,p);
    switch(k) {
      case 'addr': return 'lo UNKNOWN 127.0.0.1/8 ::1/128\nens160 UP '+ip+'/24';
      case 'dns': {
        const server = 'Server: '+resolver+'\nAddress: '+resolver+(place === 'vm' ? '#53' : '')+'\n\n';
        if (id === 'dns' && variant === 1) return server+"** server can't find "+h+': NXDOMAIN';
        if (id === 'dns' && variant === 2) return ';; communications error to '+resolver+'#53: timed out\n;; no servers could be reached';
        return server+'Name: '+h+'\nAddress: '+ip;
      }
      case 'ping': {
        if (place === 'win') return 'Pinging '+h+(dest !== h ? ' ['+dest+']' : '')+' with 32 bytes of data:\n'+Array(4).fill('Reply from '+dest+': bytes=32 time<1ms TTL=64').join('\n')+'\nPackets: Sent = 4, Received = 4, Lost = 0 (0% loss),';
        return 'PING '+h+' ('+dest+') 56(84) bytes of data.\n'+[1,2,3,4].map(n=>'64 bytes from '+dest+': icmp_seq='+n+' ttl=64 time=0.2 ms').join('\n')+'\n4 packets transmitted, 4 received, 0% packet loss, time 3010ms';
      }
      case 'route': return h+(id === 'trace' ? ' via '+resolver : '')+' dev ens160 src '+ip+' uid 1000\n    cache';
      case 'tcp': return 'ComputerName : '+h+'\nRemoteAddress : '+ip+'\nRemotePort : '+port+'\nTcpTestSucceeded : '+(web ? 'False' : 'True');
      case 'ss': return 'State Recv-Q Send-Q Local Address:Port Peer Address:Port\nLISTEN 0 128 '+(web ? '127.0.0.1' : '0.0.0.0')+':'+port+' 0.0.0.0:*';
      case 'ssh': return cmd+'\n'+p.user+'@'+h+': Permission denied (publickey,password).';
      case 'nc': return cmd+'\nNcat: Connection refused.';
      case 'web': return 'curl: (7) Failed to connect to '+h+' port '+port;
      case 'trace': {
        const start = 'traceroute to '+h+' ('+h+'), 30 hops max, 60 byte packets\n 1  '+resolver+'  0.2 ms  0.3 ms  0.2 ms\n';
        return start+[' 2  * * *\n 3  '+h+'  5 ms  5 ms  6 ms',' 2  '+resolver+'  1 ms !H  2 ms !H  1 ms !H',' 2  * * *'][variant];
      }
    }
  }
  function guide(k,place) {
    if (k === 'ssh') return '일반 사용자 계정을 쓴다. 처음 연결하면 VMware 콘솔에서 같은 종류의 호스트 키 지문을 대조한다. 일치할 때만 yes를 입력한다. 다르거나 확인할 수 없으면 멈추고 대상과 키 종류를 다시 확인한다. 명령 줄부터 로그인 뒤 VM 프롬프트 또는 마지막 오류까지 복사한다. 비밀번호는 옮기지 않는다.';
    if (k === 'web') return '같은 HTTPS 경로로 GET 요청을 보낸다. 실행한 명령 줄과 HTTP 상태 줄부터 마지막 응답 헤더 또는 curl 오류까지 옮긴다. 쿠키 등 민감한 헤더는 제외한다.';
    if (place === 'win' && k === 'ping') return '네 번 보낸 뒤 첫 Ping 줄부터 패킷 통계와 마지막 시간 줄까지 복사한다. 이름 오류만 나오면 그 줄을 옮긴다.';
    if (place === 'win' && k === 'dns') return '서버 이름과 주소부터 조회한 이름의 마지막 주소 또는 마지막 오류까지 복사한다.';
    const copy = D.CARDS[tests[k][1]].copy;
    if (k === 'dns') return 'Server: 또는 첫 ;; 오류부터 마지막 조회 주소, NXDOMAIN 또는 시간 초과 오류까지 복사한다.';
    return [k === 'nc' ? 'VMware 콘솔에서 실행한 nc 명령 줄부터 복사한다.' : copy.from,copy.to,copy.fail].join(' ');
  }
  const follow = {
    addr:'콘솔에서 확인한 VM 주소와 Windows에서 사용한 목적지를 대조한다.',
    route:'선택된 경로만 확인했다. VM에서 같은 목적지의 응답을 검사한다.',
    ss:'Windows PowerShell에서 같은 서버와 포트로 TCP 연결을 시도한다.',
    nc:'VM 내부에서 얻은 결과다. Windows PowerShell에서 같은 포트를 별도로 검사한다.',
    web:'Windows에서 고객이 사용한 같은 URL을 열고 상태 코드와 페이지 내용을 대조한다.',
  };
  // 한국어 Windows의 레이블을 기존 DNS 분석기에 전달하고 근거는 원문으로 돌려준다.
  function windowsDns(text) {
    const original = text.split(/\r?\n/), restored = new Map();
    const normalized = original.map(line => {
      let value = line.replace(/^\s*서버\s*:/,'Server:').replace(/^\s*이름\s*:/,'Name:')
        .replace(/^\s*주소\s*:/,'Address:').replace(/^\s*권한 없는 응답\s*:/,'Non-authoritative answer:');
      if (/^DNS request timed out\./i.test(line.trim()) || /DNS 요청 시간이 초과/.test(line)) value = ';; no servers could be reached';
      const missing = /(?:find\s+|에서\s+)([\w.-]+)(?:을\(를\)|을|를|:).*?(?:Non-existent domain|존재하지 않는 도메인)/i.exec(line);
      if (missing) value = "** server can't find "+missing[1]+': NXDOMAIN';
      restored.set(value.trim(),line);
      return value;
    });
    return {text:normalized.join('\n'),restore:line=>restored.get(line.trim()) || line};
  }
  function compareConditions(fields, hasCommand) {
    const different = [], missing = [];
    for (const [label, expected, actual, normalize = String] of fields) {
      if (actual == null) missing.push(label);
      else if (normalize(actual) !== normalize(expected)) different.push(label+'(선택값 '+expected+', '+(hasCommand ? '명령값 ' : '출력값 ')+actual+')');
    }
    return {
      mismatch: different.length ? '선택한 점검 조건과 다른 값이 있다. '+different.join(', ')+'.' : '',
      limitation: missing.length ? ' '+(hasCommand ? '붙인 명령과 출력' : '명령 줄 없이 붙인 출력')+'에서 '+missing.join('·')+' 값을 대조할 수 없다.' : '',
    };
  }
  const hostKey = value => value.toLowerCase().replace(/\.$/, '');
  function readWeb(p,text) {
    const used = A.segment(text).segments.filter(s => s.command || s.lines.some(l => l.trim()));
    const isCurl = s => /^curl(?:\.exe)?(?:\s|$)/i.test(s.command || '');
    const seg = used.findLast(isCurl) || used.at(-1);
    const hasCommand = !!seg && isCurl(seg);
    const urls = hasCommand ? [...seg.command.matchAll(/(?:^|\s)(?:--url=)?["']?(https?:\/\/[^\s"']+)/gi)] : [];
    const url = urls.length === 1 ? /^(https?):\/\/(?:[^/?#]*@)?(\[[^\]]+\]|[^@:/?#]+)(?::(\d+))?([/?][^#]*)?(?:#.*)?$/i.exec(urls[0][1]) : null;
    const line = seg?.lines.find(l=>/^HTTP\/\d(?:\.\d)?\s+[2-5]\d\d\b/i.test(l) && !/Connection established/i.test(l)) ||
      seg?.lines.find(l=>/^curl: \(\d+\)/.test(l));
    const failure = /^curl: \(\d+\) (?:Failed to connect to (\S+) port (\d+)|Could not resolve host: (\S+))/i.exec(line || '');
    const suffix = url?.[4] || '';
    const path = url && (suffix.startsWith('/') ? suffix : '/'+suffix);
    const conditions = compareConditions([
      ...(url ? [['프로토콜','https',url[1],hostKey]] : []),
      ['호스트',p.target,url?.[2] || failure?.[1] || failure?.[3],hostKey],
      ['포트',p.port,url ? url[3] || (url[1].toLowerCase() === 'https' ? 443 : 80) : failure?.[2],Number],
      ['경로',p.path,path],
    ], hasCommand);
    return {line, ...conditions};
  }
  function interpret(id,k,place,p,text,whole) {
    const key = tests[k][1];
    const insufficient = fact => ({fact,lines:[],next:k === 'ssh'
      ? 'Windows PowerShell에서 같은 계정·주소·포트로 SSH를 시도하고 명령 줄부터 로그인 뒤 VM 프롬프트 또는 마지막 오류 줄까지 다시 수집한다.'
      : '선택한 장비와 대상, 복사 시작·마지막 줄을 확인하고 다시 붙여 넣는다.', uncertain:true});
    const mismatched = fact => ({...insufficient(fact), mismatch:true});
    if (!text.trim()) return insufficient('출력이 비어 있다.');
    if (k === 'web') {
      const {line, mismatch, limitation} = readWeb(p,text);
      if (mismatch) return mismatched(mismatch);
      if (!line) return insufficient('HTTP 상태 줄이나 curl 오류가 필요하다.');
      const fact = line.startsWith('curl:') ? 'HTTPS 요청 중 curl 오류가 발생했다. 이 출력에서는 페이지 응답을 확인하지 못했다.' : '붙인 출력에 '+line.trim()+' 응답이 있다. 화면 내용은 별도로 확인한다.';
      return {fact:fact+limitation,lines:[line],next:follow.web};
    }
    const dnsText = k === 'dns' && place === 'win' ? windowsDns(text) : null;
    const r = A.analyze(dnsText?.text ?? text,{expect:place === 'win' && k === 'ping' ? 'win-ping' : D.CARDS[key].expect});
    const v = r.values, e = r.evidence;
    const sshCommand = r.commandInfo?.kind === 'ssh' ? r.commandInfo : null;
    const sshConditions = k === 'ssh' ? compareConditions([
      ['계정',p.user,sshCommand?.user || v.user],
      ['호스트',p.target,sshCommand?.host || v.host,hostKey],
      ['포트',p.port,sshCommand?.host ? sshCommand.port || 22 : v.port,Number],
    ], !!sshCommand) : null;
    if (sshConditions?.mismatch) return mismatched(sshConditions.mismatch);
    if (r.status === 'notfound' && v.wrongPlace) return insufficient(places[place]+'에서 해당 명령을 다시 실행한다.');
    if (['other','empty','notfound'].includes(r.status) || !r.kind) return insufficient(r.message+' '+(r.recopy || ''));
    const observed = [v.computerName,v.remoteAddress,v.host,v.target,v.targetIp,v.destination,v.name].filter(x=>typeof x === 'string');
    const portSeen = v.remotePort || v.port;
    if ((!['addr','ss','ssh'].includes(k) && observed.length && !observed.some(x=>x.toLowerCase() === p.target.toLowerCase())) ||
        (['nc','tcp'].includes(k) && portSeen && Number(portSeen) !== Number(p.port)))
      return insufficient('출력의 대상 주소·이름 또는 포트가 선택한 대상과 다르다.');
    let lines = C.answerLines({result:r,key}), fact = r.message, next = follow[k];
    if (k === 'addr') lines = (v.interfaces || []).filter(i=>!i.loopback && i.ipv4.length).map(i=>i.line);
    if (k === 'trace' && v.hops?.length) {
      lines = [v.hops.at(-1).line];
      next = v.complete ? '같은 VM에서 같은 IP의 ping 응답과 비교한다. 별표만으로 끊긴 위치를 정할 수 없다.' : 'VM 프롬프트와 제목부터 마지막 홉까지 대조한 뒤 다시 복사한다.';
      fact += v.destinationReached ? ' 붙인 줄에서 목적지 응답이 보인다.' : ' 붙인 줄에서 목적지의 정상 응답은 확인되지 않는다.';
    } else if (k === 'ss' && v.listeners) {
      const port = A.ssPort(r,p.port);
      lines = port.lines;
      if (port.state === 'listening') fact = port.reason;
      else if (whole && port.state === 'not-listening') fact = port.reason;
      else return insufficient('붙인 범위에서는 해당 포트의 수신 여부를 확정하기 어렵다. 전체 표를 확인한다.');
    } else if (!['ok','fail'].includes(r.status)) return insufficient(r.message+(sshConditions?.limitation || '')+' '+(r.recopy || ''));
    if (k === 'dns') {
      if (r.outcome !== 'answer' && (v.serverAddress || v.failedServer || v.server)) fact += ' 조회에 사용한 서버는 '+(v.serverAddress || v.failedServer || v.server)+'다.';
      next = ({answer:'반환 주소가 의도한 서버인지 대조하고 고객이 쓰는 서비스 포트를 확인한다.',nxdomain:'고객이 입력한 이름의 철자와 도메인을 대조한다.',timeout:'VM에서 응답하지 않은 DNS 서버 주소로 ip route get을 실행한다.'})[r.outcome] || '조회한 DNS 서버와 오류 줄을 다시 확인한다.';
    } else if (k === 'ssh') {
      lines = r.outcome === 'connected' ? e.login : e.error;
      if (r.outcome === 'connected') {
        lines = lines.filter(l=>l === v.linuxPrompt || /^\s*Last login:/.test(l));
        fact = 'SSH 로그인에 성공했다. '+fact;
      }
      if (r.outcome === 'denied') fact = '이 인증 시도가 거절됐다. 원인은 이 줄만으로 특정할 수 없다.';
      fact += sshConditions.limitation;
      next = r.outcome === 'denied' ? 'VM 콘솔에서 사용한 계정과 서버에서 허용한 인증 방식을 확인한다.' : r.outcome === 'connected' ? '이번 시도에서는 로그인에 성공했다. 고객이 실패했던 시점의 대상과 계정을 대조한다.' : 'VMware 콘솔에서 VM 주소와 SSH 포트의 수신 상태를 확인한다.';
    } else if (k === 'tcp') {
      if (!v.remotePort || !v.remoteAddress || v.tcpTestSucceeded == null) return insufficient('RemoteAddress, RemotePort, TcpTestSucceeded 줄을 함께 확인한다.');
      next = v.tcpTestSucceeded ? (id === 'ssh' ? 'Windows에서 실제 SSH 로그인을 시도해 계정 인증 결과를 확인한다.' : 'Windows에서 같은 HTTPS 주소를 요청해 응답을 확인한다.') : 'VMware 콘솔에서 해당 포트의 수신 주소를 확인한다.';
    } else if (k === 'nc') {
      if (!v.port || !v.target) return insufficient('실행한 nc 명령 줄부터 마지막 Ncat 결과 줄까지 함께 옮긴다.');
      lines = (e.outcome || []).filter(l=>!/^Ncat: \d+ bytes sent/.test(l.trim()));
    } else if (k === 'ping') {
      lines = v.destinationReplies > 0 ? e.destinationReplies : [...(e.stats || []),...(e.error || []),...(e.notFromDestination || [])];
      next = ({dns:'IP의 ICMP 결과를 확인했다. VM에서 고객의 이름을 DNS 서버에 조회한다.',ssh:'Windows의 TCP 연결과 SSH 계정 로그인은 각각 어떤 검사로 확인할까?',https:'같은 웹 서버의 TCP 포트와 HTTPS 응답을 Windows에서 확인한다.',trace:'VM에서 같은 IP로 경로를 추적해 어느 홉이 응답하는지 본다.'})[id];
    }
    lines = lines || [];
    if (dnsText) lines = lines.map(dnsText.restore);
    // 분석기는 공백을 정규화한다. 선택지와 인용에는 붙여 넣은 줄 자체를 쓴다.
    const normalize = l => l.trim().replace(/\u00a0/g,' ');
    const accepted = new Set(lines.map(normalize));
    const originals = text.split(/\r?\n/).filter(l=>accepted.has(normalize(l)));
    if (!originals.length) return insufficient(r.message);
    return {fact,lines:[...new Set(originals)],next};
  }
  root.Incidents = {places,scenarios,tests,allowed,defaults,command,guide,sample,interpret};
})(typeof self !== 'undefined' ? self : this);
