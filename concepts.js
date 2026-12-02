/* 2단계는 같은 세션의 원본 카드를 읽는다. 비교용 입력은 원본 카드를 바꾸지 않는다. */
(function (root) {
  'use strict';
  const D = root.LabData, A = root.NetAnalyzer;
  const activities = [
    ['address', '이 주소는 어느 컴퓨터의 것인가?', ['setup-ssh', 'ip-br-addr', 'ip-addr-dev'], 'ip-addr-dev',
      '고른 장치에 설정된 IPv4 주소를 보여 주는 inet 줄을 고른다.',
      'Windows에서 ssh를 시작해도 로그인 뒤의 명령은 VM에서 실행된다. 1-1의 장치 이름과 1-2의 장치 제목이 같은지 본다. inet 줄에서 슬래시 앞은 그 장치의 IPv4 주소이고 뒤는 네트워크 범위를 나타내는 접두사 길이다. 다음에는 VM이 어느 장치로 패킷을 내보낼지 경로 표에서 찾는다.'],
    ['route', '보낼 길을 정한 것과 그 길에서 답을 받은 것은 어떻게 다른가?', ['ip-route', 'route-get', 'traceroute', 'ping'], 'route-get',
      'VM이 이 목적지에 쓸 경로를 보여 주는 줄을 고른다. 경로를 찾지 못했다면 오류 줄을 고른다.',
      '경로 표의 default는 더 구체적인 경로가 없을 때 쓰는 길이다. ip route get의 dev 뒤는 선택한 장치이고, via가 있으면 그 뒤가 다음 장비다. traceroute의 홉은 검사에 답한 위치다. 별표는 기다리는 동안 답을 받지 못한 자리다. 목적지가 같은 ping 출력도 함께 보고 그곳에서 ICMP 답이 왔는지 확인한다.'],
    ['dns', '누구에게 물었고 무엇을 답으로 받았는가?', ['nslookup'], 'nslookup',
      '이름을 조회해 받은 주소나 조회 실패의 종류를 보여 주는 줄을 고른다.',
      '위쪽 Server와 바로 아래 Address는 질문을 보낸 DNS 서버를 가리킨다. Name 아래 Address는 이름으로 찾은 주소다. NXDOMAIN은 이름이 없다는 서버의 답이므로 철자를 살핀다. 시간 초과는 답을 받지 못한 경우다. to 뒤의 서버 주소와 그쪽 경로를 확인한다. 조회 성공 뒤에도 그 주소의 서비스에 연결되는지는 별도 검사한다.'],
    ['port', 'VM 안에서 기다리는 포트에 어디서 연결해 보았는가?', ['ss', 'nc', 'tnc'], 'tnc',
      'Windows에서 시도한 TCP 연결의 성공 여부가 기록된 줄을 고른다.',
      'ss의 Local Address:Port는 VM 내부의 수신 주소와 포트다. nc의 출발지는 VM이다. 명령에 쓴 대상이 VM 자신의 주소였는지 확인한다. Windows에서 시도한 결과는 Test-NetConnection의 RemoteAddress·RemotePort와 TcpTestSucceeded를 함께 읽는다. 거절이나 시간 초과만으로 실패 원인을 확정할 수 없다.'],
    ['ssh', 'SSH가 된다고 말할 근거는 어디까지인가?', ['ping', 'ss', 'tnc', 'setup-ssh']],
  ];
  const pages = activities.map(([id, title, sources, questionKey, question, explanation], i) => ({
    id: 'concept-' + id, title, menu: title, no: '2-' + (i + 1), group: '2단계 · 개념 이해',
    concept: true, cards: [], sources, questionKey, question, explanation,
  }));
  D.PAGES.push(...pages);

  const names = { ping: 'ping 응답', ss: '서버의 수신 대기', tnc: 'Windows의 TCP 연결', 'setup-ssh': 'SSH 로그인' };
  const next = {
    ping: 'CentOS VM에서 확인하려는 목적지로 ping을 보내고 목적지의 응답 줄과 통계를 확인한다. TCP나 SSH가 성공해도 그때의 ICMP 응답 횟수는 알 수 없다.',
    ss: 'CentOS VM 안에서 ss -lnt를 보고 Local Address:Port의 주소와 포트를 읽는다. 같은 대상으로 TCP나 SSH가 성공했다면 당시 연결을 받아들였다고 추론할 수 있다. 어느 주소에 바인딩했는지는 그 기록만으로 정해지지 않는다.',
    tnc: 'Windows PowerShell에서 같은 VM 주소와 TCP 22번을 Test-NetConnection으로 검사한다. 같은 주소·포트로 SSH 로그인한 근거가 있다면 그 당시 TCP 연결도 맺어졌다고 설명할 수 있다. 별도로 실행한 TCP 검사의 결과는 그 출력에서 확인한다.',
    'setup-ssh': 'Windows PowerShell에서 실제 VM 계정으로 SSH 로그인을 시도하고 인증 뒤 VM 프롬프트가 나오는지 확인한다. Windows에서 같은 VM의 TCP 22번에 연결했다면 그 포트까지의 연결은 확인한 것이다. 계정 인증 결과는 별도 근거가 필요하다.',
  };
  const fields = ['남은 출력에서 확인한 사실', '근거가 된 원문 줄', '아직 판단할 수 없는 점', '다음에 어느 장비에서 무엇을 할지'];
  function writingFields(labels, values, esc) {
    return labels.map((label,i) => '<label>'+esc(label)+'<textarea data-writing="'+i+'" rows="2">'+esc(values[i] || '')+'</textarea></label>').join('');
  }
  function sourceLabel(source, esc) { return '<p class="source">' + esc(source) + '</p>'; }
  function lineOptions(text, selected, esc) {
    const lines = [...new Set(text.split(/\r?\n/).map(l => l.trim()).filter(Boolean))];
    return lines.map(l => '<option value="'+esc(l)+'"'+(selected === l ? ' selected' : '')+'>'+esc(l)+'</option>').join('');
  }
  const variants = {
    nslookup: ['정상 조회', 'NXDOMAIN', '시간 초과'], 'route-get': ['외부 목적지', '같은 네트워크'],
    traceroute: ['게이트웨이', '외부 목적지', '목적지 도달'], ping: ['게이트웨이', '외부 목적지', 'Windows 주소'],
    nc: ['VM의 22번', 'VM의 443번', '다른 주소의 22번'], tnc: ['TCP 22번', 'TCP 443번'],
  };
  function example(key, index) {
    if (key === 'ip-br-addr') return D.CARDS['setup-ip'].example.output;
    // samples/samples-linux.txt의 장치·주소 줄을 발췌해 0-4 예시와 함께 읽는다.
    if (key === 'ip-addr-dev') return [
      'ip addr show dev ens160',
      '2: ens160: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc mq state UP group default qlen 1000',
      '    link/ether 00:0c:29:8f:fd:2d brd ff:ff:ff:ff:ff:ff',
      '    altname enp3s0',
      '    altname enx000c298ffd2d',
      '    inet 172.16.89.128/24 brd 172.16.89.255 scope global dynamic noprefixroute ens160',
      '       valid_lft 1528sec preferred_lft 1528sec',
      '    inet6 fe80::20c:29ff:fe8f:fd2d/64 scope link noprefixroute',
      '       valid_lft forever preferred_lft forever',
    ].join('\n');
    const ex = D.CARDS[key].example;
    const block = Array.isArray(ex.shown) && ex.shown[index];
    if (!block) return ex.output;
    const command = (block.label || '').match(/<code>([^<]+)<\/code>/);
    return (command ? command[1] + '\n' : '') + block.text;
  }
  function record(key, previous, choice, index) {
    const mode = choice.mode || 'previous';
    const text = mode === 'example' ? example(key, index) : mode === 'paste' ? choice.text || '' : previous.text || '';
    const source = mode === 'example' ? '예시 출력' : mode === 'paste' ? '이 활동에 붙여 넣은 실제 출력' : '앞 카드의 실제 출력';
    const manual = key === 'setup-ssh' && mode === 'previous' && !text && previous.answers?.['setup.ssh.result'];
    const result = text.trim() ? (mode === 'previous' && previous.result || A.analyze(text, { expect: D.CARDS[key].expect })) : null;
    return { key, text, result, source: manual ? '내가 기록한 접속 결과' : source, manual };
  }
  function direction(rec) {
    const k = rec.key, v = rec.result?.status !== 'other' && rec.result?.values || {};
    const dest = v.targetIp || v.destination || v.remoteAddress || v.host || v.target;
    if (k === 'ss') return 'CentOS VM 내부 / TCP 수신 대기 상태 확인';
    if (k === 'setup-ssh') return 'Windows PC → ' + (dest || 'CentOS VM') + ' / SSH 로그인';
    if (k === 'tnc' || k === 'nc') return (k === 'tnc' ? 'Windows PC' : 'CentOS VM') + ' → ' + (dest || '대상 주소 미확인') + ' / TCP ' + (v.remotePort || v.port || '번호 미확인') + '번 연결 시도';
    if (k === 'nslookup') return 'CentOS VM → ' + (v.serverAddress || v.failedServer || v.server || 'DNS 서버') + ' / 이름 조회';
    if (k === 'ping' || k === 'traceroute') return 'CentOS VM → ' + (dest || '목적지 미확인') + (k === 'ping' ? ' / ICMP 응답 확인' : ' / 홉 응답 관찰');
    if (k === 'route-get') return 'CentOS VM 내부 / ' + (dest || '목적지') + '에 쓸 경로 선택';
    return 'CentOS VM 내부 / ' + (k === 'ip-route' ? '경로 표 확인' : '장치와 주소 확인');
  }
  function answerLines(rec) {
    const r = rec.result;
    if (!r || !['ok', 'fail'].includes(r.status)) return [];
    const e = r.evidence;
    switch (rec.key) {
      case 'ip-addr-dev': {
        const iface = r.values.target || (r.values.usable?.length === 1 && r.values.usable[0]);
        return iface ? e['ipv4:' + iface.name] || [] : [];
      }
      case 'route-get': return e.destination || e.error || [];
      case 'nslookup': return r.outcome === 'answer' ? r.values.answers.map(a => a.line) : e.outcome || [];
      case 'tnc': return e.tcpTestSucceeded || [];
      default: return [];
    }
  }
  function judge(rec, line) {
    if (!line) return '미입력';
    const lines = answerLines(rec);
    if (!lines.length) return '판정 보류';
    return lines.some(l => l.trim() === line.trim()) ? '정답' : '다시 확인';
  }
  function summary(rec) {
    const r = rec.result;
    if (!r) return rec.manual ? '학습자가 직접 기록한 내용이다. ' + rec.manual : '원문이 없어 판단을 유보한다.';
    const evidence = r.evidence, v = r.values;
    let lines = [];
    if (r.status !== 'other') {
      switch (rec.key) {
        case 'setup-ssh': lines = evidence.login || evidence.error || evidence.hostKey || evidence.password || []; break;
        case 'ping': lines = [...(evidence.target || []), ...(evidence.destinationReplies || []).slice(0, 1), ...(evidence.stats || []), ...(evidence.error || [])]; break;
        case 'ss': lines = [ ...(evidence.header || []), ...(v.listeners || []).filter(l => l.state === 'LISTEN').map(l => l.line) ]; break;
        case 'tnc': lines = ['sourceAddress','remoteAddress','remotePort','tcpTestSucceeded'].flatMap(k => evidence[k] || []); break;
        case 'traceroute': lines = [v.hops?.[0]?.line, v.hops?.at(-1)?.line].filter(Boolean); break;
        case 'nc': lines = [rec.text.split(/\r?\n/).find(l => /\bnc\s+-/.test(l)), ...(evidence.outcome || [])].filter(Boolean); break;
        case 'nslookup': lines = [...(evidence.server || []), ...answerLines(rec)]; break;
        default: lines = answerLines(rec);
          if (!lines.length) lines = evidence.gateway || evidence.primary || Object.values(evidence).flat().slice(0, 2);
      }
    }
    return r.message + (lines.length ? '\n' + [...new Set(lines)].join('\n') : '');
  }
  const progress = new Map();
  function open(host, page, previous, esc) {
    if (!progress.has(page.id)) progress.set(page.id, { choices: {}, hidden: 'setup-ssh', writing: [], line: '' });
    const st = progress.get(page.id), final = !page.questionKey;
    function choice(k) { return st.choices[k] || (st.choices[k] = {}); }
    function index(k) { return choice(k).index ?? (page.id === 'concept-route' && ['traceroute','ping'].includes(k) ? 1 : 0); }
    function read(k) { return record(k, previous(k), choice(k), index(k)); }
    function reset() { st.line = ''; st.writing = []; st.verdict = ''; }
    function visible() { return page.sources.filter(k => !final || k !== st.hidden); }
    function panel(k) {
      const c = D.CARDS[k], data = read(k), ch = choice(k);
      const labels = variants[k] || ['기본 예시'];
      return '<section class="lab-step concept-source"><h3>' + esc(c.no + ' · ' + (names[k] || c.title)) + '</h3><p>' + esc(direction(data)) + '</p>' +
        '<label>자료 선택 <select data-source="' + k + '">' + [['previous','앞 카드 기록'],['paste','실제 출력 붙여넣기'],['example','예시 출력으로 연습']].map(([v,l]) => '<option value="' + v + '"' + ((ch.mode || 'previous') === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label> ' +
        (ch.mode === 'example' && labels.length > 1 ? '<label>비교할 예시 <select data-index="' + k + '">' + labels.map((l,i) => '<option value="' + i + '"' + (index(k) === i ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' : '') +
        (ch.mode === 'paste' ? '<label>터미널 출력 원문<textarea data-paste="' + k + '" rows="3">' + esc(ch.draft ?? ch.text ?? '') + '</textarea></label><button class="minor" data-apply="' + k + '">출력 반영</button>' : '') +
        sourceLabel(data.manual || data.text ? data.source : '원문 없음', esc) +
        (data.text ? '<pre>' + esc(data.text) + '</pre>' : '<p>' + esc(data.manual || '앞 카드의 원문이 없다. 자료 선택에서 실제 출력을 붙여 넣거나 예시를 고른다.') + '</p>') +
        (data.result && !['ok','fail'].includes(data.result.status) ? '<p>' + esc(data.result.statusLabel + ' · ' + (data.result.recopy || '원문과 대상 명령을 다시 확인한다.')) + '</p>' : '') + '</section>';
    }
    function feedback(records) {
      if (!st.verdict) return '';
      if (st.verdict === '미입력') return '<p role="status">미입력 · ' + (final ? '네 칸을 모두 작성한 뒤 비교한다.' : '근거 줄을 먼저 선택한다.') + '</p>';
      if (st.verdict === '자료 필요') return '<p role="status">보이는 각 자료에 실제 출력을 붙여 넣거나 예시 출력으로 연습한다.</p>';
      const result = records.map(r => '<h4>' + esc(direction(r) + ' · ' + r.source) + '</h4><pre>' + esc(summary(r)) + '</pre>').join('');
      const correct = final ? [] : answerLines(records.find(r => r.key === page.questionKey));
      let model = final ? next[st.hidden] : page.explanation;
      const tcp = records.find(r => r.key === 'tnc')?.result;
      if (final && tcp?.kind === 'tnc' && Number(tcp.values.remotePort) !== 22) model += ' 보이는 Windows 검사에서 TCP 22번 결과는 확인되지 않는다. 표의 RemotePort를 근거로 실제 검사한 포트만 기록한다.';
      if (page.id === 'concept-route') {
        const targets = records.filter(r => ['route-get','traceroute','ping'].includes(r.key)).map(r => r.result?.values).map(v => v?.destination || v?.targetIp || v?.target);
        if (!targets.every(t => t && t === targets[0])) model += ' 현재 자료의 목적지가 서로 다르거나 확인되지 않았다. 같은 목적지로 얻은 출력끼리 비교한다.';
      }
      if (page.id === 'concept-port') model += ' 비교용 예시에서 127.0.0.1:443은 VM 자기 자신에서, 0.0.0.0:443은 모든 IPv4 주소에서 기다린다. Windows에서 실제로 연결되는지는 별도 검사다.';
      if (final) model += ' 출발지·대상·시점이 일치할 때 추론할 수 있는 부분도 답에 포함한다. 내가 고른 줄이 그 설명을 뒷받침하는지 대조한다.';
      return '<section class="lab-step" aria-live="polite"><h3>' + esc(final ? '내 기록과 모범 기록 비교' : st.verdict + ' · 근거와 해설') + '</h3>' + result +
        (correct.length ? '<p><b>질문의 근거 줄</b></p><pre>' + esc(correct.join('\n')) + '</pre>' : '') +
        '<p>' + esc(model) + '</p>' +
        (final ? '<p>비교 예시에서 같은 Windows 검사에 PingSucceeded가 True이고 TcpTestSucceeded가 False이면 ICMP 답은 받았지만 해당 TCP 포트에는 연결하지 못했다. VM의 ss 목록에서 그 포트와 수신 주소를 살핀다.</p>' : '') + '</section>';
    }
    function render() {
      const keys = visible(), records = keys.map(read);
      const signature = JSON.stringify(records.map(r => [r.source, r.text, r.manual]));
      if (st.signature !== signature) reset();
      st.signature = signature;
      const primary = records.find(r => r.key === page.questionKey);
      const instruction = final ? '결과 하나를 가린다. 보이는 자료로 확인한 사실과 가린 결과를 확인할 다음 행동을 자기 말로 기록한다.' : page.question;
      host.innerHTML = '<div class="card"><p class="ask">' + esc(instruction) + '</p><p>실행 장비는 원래 카드의 실습 조건이다. 각 출력은 서로 다른 검사 기록이다.</p>' +
        (final ? '<label>가릴 결과 <select data-hidden>' + page.sources.map(k => '<option value="' + k + '"' + (k === st.hidden ? ' selected' : '') + '>' + names[k] + '</option>').join('') + '</select></label> ' : '') +
        (records.some(r => !r.text.trim() && !r.manual) ? '<button class="minor" data-examples>빈 자료를 예시 출력으로 채우기</button>' : '') + '<div class="concept-grid">' + keys.map(panel).join('') + '</div>' +
        '<form class="concept-answer">' + (final ? writingFields(fields, st.writing, esc) :
        '<label>' + esc(page.question) + '<select data-line><option value="">근거 줄 선택</option>' + lineOptions(primary.text, st.line, esc) + '<option value="근거 부족"' + (st.line === '근거 부족' ? ' selected' : '') + '>이 출력으로는 판단하기 어렵다</option></select></label>') +
        '<button class="primary">' + (final ? '내 기록과 비교' : '해설 확인') + '</button></form><div class="concept-feedback">' + feedback(records) + '</div></div>';
    }
    host.onchange = e => {
      const el = e.target, d = el.dataset;
      if (d.source) choice(d.source).mode = el.value;
      else if (d.index) choice(d.index).index = Number(el.value);
      else if ('hidden' in d) st.hidden = el.value;
      else if ('line' in d) { st.line = el.value; st.verdict = ''; host.querySelector('.concept-feedback').textContent = ''; return; }
      else return;
      reset(); render();
    };
    host.oninput = e => {
      const d = e.target.dataset;
      if (d.paste) choice(d.paste).draft = e.target.value;
      if ('writing' in d) { st.writing[Number(d.writing)] = e.target.value; st.verdict = ''; host.querySelector('.concept-feedback').textContent = ''; }
    };
    host.onclick = e => {
      const d = e.target.dataset;
      if ('examples' in d) visible().forEach(k => { const r = read(k); if (!r.text.trim() && !r.manual) choice(k).mode = 'example'; });
      else if (d.apply) choice(d.apply).text = choice(d.apply).draft || '';
      else return;
      reset(); render();
    };
    host.onsubmit = e => {
      e.preventDefault();
      if (visible().some(k => !read(k).text.trim() && !read(k).manual)) st.verdict = '자료 필요';
      else if (final) st.verdict = fields.every((_,i) => st.writing[i]?.trim()) ? '비교' : '미입력';
      else {
        const rec = read(page.questionKey);
        st.verdict = st.line === '근거 부족' && !answerLines(rec).length ? '판정 보류' : judge(rec, st.line);
      }
      render(); host.querySelector('.concept-feedback').scrollIntoView({block:'nearest'});
    };
    render();
  }
  root.LabConcepts = { pages, open, record, direction, answerLines, judge, summary, next, writingFields, sourceLabel, lineOptions };
})(typeof self !== 'undefined' ? self : this);
