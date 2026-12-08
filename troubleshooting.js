/* 시나리오별 실제 사건과 각 모의 사건은 별도의 검사·답안을 가진다. */
(function (root) {
  'use strict';
  const I = root.Incidents, C = root.LabConcepts;
  const sessions = new Map();
  const fields = ['확인한 사실','근거가 된 원문 줄','아직 모르는 점','다음 행동과 실행 위치'];
  const questions = {
    addr:'어느 장치 줄에 VM의 IPv4 주소가 표시됐는가?', dns:'조회 결과 주소나 DNS 오류를 보여 주는 줄은 무엇인가?',
    ping:'목적지에서 온 응답이나 응답을 받지 못한 결과는 어느 줄에서 읽는가?', tcp:'Windows의 TCP 연결 결과를 보여 주는 줄은 무엇인가?',
    ss:'점검할 포트의 수신 주소가 어느 줄에 있는가? 전체 표에 해당 포트가 없으면 확인한 표의 제목을 고른다.',
    ssh:'이번 로그인 결과를 보여 주는 프롬프트나 오류는 어느 줄인가?', web:'HTTPS 요청 뒤에 받은 상태 코드나 오류는 어느 줄인가?',
    nc:'VM 안에서 시도한 연결의 결과는 어느 줄에 있는가?', trace:'붙인 출력의 마지막 홉에서 무엇을 관찰했는가?',
    route:'VM이 선택한 경로나 경로 오류를 보여 주는 줄은 무엇인가?',
  };
  function newCase(id,mode,env) {
    return {params:I.defaults(id,mode,env), phase:'choose', place:'win', test:'', why:'', records:[], writing:[], compared:false};
  }
  function saveRecord(st,entry) {
    if (st.edit == null) st.records.push(entry);
    else st.records[st.edit] = entry;
    st.edit = null; st.writing = []; st.compared = false; st.phase = 'journal'; st.why = '';
  }
  function evidenceHint(d) {
    const reasons = {
      addr:'장치 줄의 IPv4 주소로 이 VM에 설정된 주소를 확인한다.',
      dns:'조회에 사용한 서버와 구분하려면 조회한 이름 아래의 반환 주소나 DNS 오류를 읽는다.',
      ping:'목적지의 응답 여부는 응답을 보낸 주소와 응답 줄, 응답이 없을 때의 통계나 오류에서 읽는다.',
      tcp:(/^RemotePort\s*:/i.test(d.line) ? '선택한 줄은 검사한 포트 번호를 보여 준다. ' : '')+'TCP 연결 성공 여부는 TcpTestSucceeded 값에서 읽는다.',
      ss:'Local Address:Port가 점검할 포트인 LISTEN 줄에서 수신 주소를 읽는다. 전체 표에 그 포트가 없으면 표의 제목을 고른다.',
      ssh:'인증 뒤의 VM 프롬프트나 로그인 기록, 실패한 시도의 오류 줄에서 SSH 시도의 결과를 읽는다.',
      web:'서버가 돌려준 HTTP 상태 줄이나 요청 중 발생한 curl 오류가 HTTPS 검사의 결과를 보여 준다.',
      nc:'Ncat이 연결을 맺었는지, 거절이나 시간 초과가 있었는지는 연결 결과 줄에서 읽는다.',
      trace:'마지막 홉 줄의 주소·응답 시간·별표·도달 불가 표시로 마지막에 관찰한 응답을 판단한다.',
      route:'목적지 줄의 dev와 via 또는 경로 오류가 VM의 경로 선택 결과를 보여 준다.',
    };
    return reasons[d.test]+'\n이번 출력의 근거 줄\n'+d.analysis.lines.join('\n');
  }
  function evidenceFeedback(d) {
    const a = d.analysis;
    if (a?.mismatch) return a.fact+' '+a.next;
    if (!a || !d.line) return '근거 줄을 선택한다. 증거가 부족하면 근거 부족을 고른다.';
    if (a.uncertain && d.line !== '?') return a.fact+' 근거 부족으로 기록하거나 출력을 다시 옮긴다.';
    if (!a.uncertain && !a.lines.some(l=>l.trim() === d.line)) return evidenceHint(d);
    return '';
  }
  function open(host,id,env,esc) {
    const s = I.scenarios[id];
    if (!sessions.has(id)) sessions.set(id,{intro:true,mode:'real',cases:new Map()});
    const session = sessions.get(id);
    const get = () => {
      if (!session.cases.has(session.mode)) {
        const st = newCase(id,session.mode,env);
        st.place = ['dns','trace'].includes(id) ? 'vm' : 'win';
        session.cases.set(session.mode,st);
      }
      return session.cases.get(session.mode);
    };
    const source = () => session.mode === 'real' ? '실제 사건 · 내 출력' : '모의 사건 · 예시 출력 · '+s.variants[Number(session.mode)];
    const button = (action,label) => '<button type="button" class="minor" data-action="'+action+'">'+esc(label)+'</button>';
    const options = (entries,current) => entries.map(([key,label])=>'<option value="'+esc(key)+'"'+(key === current ? ' selected' : '')+'>'+esc(label)+'</option>').join('');
    function input(name,label,value,locked) {
      return '<label>'+label+'<input data-field="'+name+'" value="'+esc(value)+'"'+(locked ? ' readonly' : '')+'></label>';
    }
    function metadata(r) {
      return C.sourceLabel(source()+(r.manual ? ' · 콘솔 수기 관찰' : ''),esc)+'<p>'+esc(I.places[r.place]+' → '+r.target)+'<br><code>'+esc(r.cmd)+'</code></p>';
    }
    function journal(st) {
      return st.records.map((r,i)=>'<section class="lab-step"><h4>'+esc((i+1)+'. '+I.tests[r.test][0])+'</h4>'+metadata(r)+
        '<p>'+esc(r.fact)+'</p><pre>'+esc(r.line)+'</pre><p>'+esc(r.next)+'</p><details><summary>검사 이유와 전체 기록</summary><p>'+esc(r.why)+'</p><pre>'+esc(r.text)+'</pre></details>'+
        '<button type="button" class="minor" data-edit="'+i+'">이 출력 교체</button></section>').join('');
    }
    function choose(st) {
      const k = st.test, p = st.params, aux = id === 'dns' && ['route','ping'].includes(k), locked = session.mode !== 'real';
      return '<h3>어느 장비에서 무엇을 확인할까?</h3><label>실행 위치<select data-field="place">'+options(Object.entries(I.places),st.place)+'</select></label>'+
        '<label>검사할 명령<select data-field="test"><option value="">선택한다</option>'+options(s.tests.map(k=>[k,I.tests[k][0]]),k)+'</select></label>'+
        (k && !['ss','addr'].includes(k) ? input(aux?'auxiliary':'target',aux?'검사할 숫자 주소 (경로 점검은 DNS 서버 IP)':id==='dns'?'조회할 이름':'점검 대상 IP 또는 도메인',aux?p.auxiliary:p.target,locked) : '')+
        (['ssh','tcp','ss','nc','web'].includes(k) ? input('port','서비스 TCP 포트',p.port,locked) : '')+
        (k === 'ssh' ? input('user','VM의 일반 사용자 계정',p.user,locked) : '')+
        (k === 'web' ? input('path','HTTPS 페이지 경로',p.path,locked) : '')+
        '<label>이 검사로 무엇을 알아보려는가?<textarea data-field="why" rows="2">'+esc(st.why)+'</textarea></label>'+button('guide','선택한 검사 안내 보기')+(st.records.length ? button('journal','수집한 근거 보기') : '');
    }
    function work(st) {
      const d = st.draft, mock = session.mode !== 'real';
      return '<h3>'+esc(I.tests[d.test][0])+'</h3>'+metadata(d)+
        '<p>'+esc(d.place === 'vm' ? 'VMware에서 CentOS VM 화면을 직접 열고 로컬 계정으로 로그인한다.' : 'SSH 접속 전의 Windows PowerShell 창을 사용한다.')+'</p>'+
        '<div class="cmdline"><code>'+esc(d.cmd)+'</code> <button type="button" class="lab-copy" data-copy="'+esc(d.cmd)+'">복사</button></div>'+
        '<p>'+ (mock?'이 사건의 주소와 포트를 사용한 예시 출력을 읽는다.':'선택 화면에서 입력한 값을 명령에 채웠다. 대상이나 계정을 바꾸려면 검사 선택으로 돌아간다. 명령 한 개를 실행하고 결과가 나올 때까지 기다린다.')+'</p>'+
        '<p>'+I.guide(d.test,d.place)+'</p>'+
        (!mock && d.place === 'vm' ? '<label><input type="checkbox" data-field="manual"'+(d.manual?' checked':'')+'> 콘솔에서 보고 근거 줄을 그대로 옮긴 수기 관찰</label>' : '')+
        '<label>'+ (mock?'이 검사의 예시 출력':'실제 터미널 출력 또는 오류')+'<textarea data-field="text" rows="7"'+(mock?' readonly':'')+'>'+esc(d.text)+'</textarea></label>'+
        (d.test==='ss'?'<label><input type="checkbox" data-field="whole"'+(d.whole?' checked':'')+'> 콘솔 또는 예시에서 제목부터 마지막 줄까지 전체 표를 확인했다.</label>':'')+
        button('read','출력 읽기')+button('back','검사 선택으로')+
        (d.analysis && !d.analysis.mismatch ? '<section class="lab-step"><label>'+questions[d.test]+'<select data-field="line"><option value="">근거 줄 선택</option>'+C.lineOptions(d.text,d.line,esc)+'<option value="?"'+(d.line==='?'?' selected':'')+'>근거 부족</option></select></label>'+
        button('save','근거 확인하고 기록')+'</section>':'');
    }
    function report(st) {
      return '<h3>고객에게 전달할 점검 기록</h3>'+C.writingFields(fields,st.writing,esc)+button('compare','내 기록과 모범 기록 비교')+
        (st.compared?'<section class="lab-step incident-model"><h3>이번 사건의 모범 기록</h3>'+st.records.map(r=>metadata(r)+'<p>'+esc(r.fact)+'</p><pre>'+esc(r.line)+'</pre>').join('')+
        '<h4>남은 질문과 다음 행동</h4><p>'+esc(conclusion(id,st.records))+'</p><p>내가 인용한 줄과 모범 기록을 대조한다. 원인으로 추정한 내용과 직접 확인한 사실을 구별했으면 이 사건을 마친다.</p></section>':'')+button('back','검사 선택으로');
    }
    function render() {
      const st = get();
      let html = '<div class="card"><p class="ask">고객 문의 · “'+esc(s.symptom)+'”</p>';
      if (session.intro) html += '<p>사용 가능한 장비 · Windows 11 PC와 VMware NAT의 CentOS Stream 10 VM 콘솔</p><p>점검 대상 · '+esc(s.target)+'</p>'+button('begin','점검 선택으로');
      else {
        html += '<label>사건 선택<select data-field="mode">'+options([['real','실제 사건'],...s.variants.map((v,i)=>[String(i),'모의 사건 · '+v])],session.mode)+'</select></label>';
        if (st.phase === 'choose') html += choose(st);
        if (st.phase === 'work') html += work(st);
        if (st.phase === 'journal') html += '<h3>이번에 수집한 근거</h3>'+journal(st)+button('back','다음 점검 선택')+button('report','고객 기록 작성');
        if (st.phase === 'report') html += '<details><summary>수집한 검사와 근거 보기</summary>'+journal(st)+'</details>'+report(st);
      }
      host.innerHTML = html+'<p role="status" aria-live="polite"></p></div>';
    }
    const notice = msg => { host.querySelector('[role=status]').textContent = msg; };
    host.oninput = e => {
      const st = get(), el = e.target, f = el.dataset.field;
      if ('writing' in el.dataset) {
        st.writing[Number(el.dataset.writing)] = el.value;
        if (st.compared) { st.compared = false; host.querySelector('.incident-model')?.remove(); }
      } else if (f === 'text') {
        st.draft.text = el.value; st.draft.line = ''; st.draft.analysis = null;
        notice('');
        host.querySelector('select[data-field=line]')?.closest('section').remove();
      } else if (f === 'why') st.why = el.value;
      else if (Object.hasOwn(st.params,f)) st.params[f] = el.value.trim();
    };
    host.onchange = e => {
      const st = get(), el = e.target, f = el.dataset.field;
      if (f === 'mode') session.mode = el.value;
      else if (['place','test'].includes(f)) st[f] = el.value;
      else if (f === 'line') { st.draft.line = el.value; return; }
      else if (['manual','whole'].includes(f)) { st.draft[f] = el.checked; st.draft.analysis = null; st.draft.line = ''; }
      else return;
      render();
    };
    host.onclick = e => {
      const el = e.target.closest('button'), st = get();
      if (!el) return;
      const act = el.dataset.action;
      if ('edit' in el.dataset) {
        st.edit = Number(el.dataset.edit); st.draft = {...st.records[st.edit],analysis:null,line:''}; st.phase = 'work';
      } else if (act === 'begin') session.intro = false;
      else if (act === 'back') { st.edit = null; st.phase = 'choose'; }
      else if (act === 'guide') {
        const k = st.test, place = st.place, p = {...st.params};
        if (!k || !st.why.trim()) return notice('명령을 고르고 검사 이유를 한 문장으로 적는다.');
        if (!I.allowed(id,k,place)) return notice(['ss','addr','nc','route','trace'].includes(k) || id === 'dns' || id === 'trace' ? '이 질문은 VM 내부에서 확인한다. VMware 콘솔을 선택한다.' : '고객 PC에서 시도한 결과를 보려면 Windows PowerShell을 선택한다.');
        if (id === 'dns' && ['ping','route'].includes(k)) p.target = p.auxiliary;
        if (!['ss','addr'].includes(k) && !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(p.target)) return notice('대상 칸에 IPv4 주소 또는 도메인 이름을 입력한다.');
        if (['ssh','tcp','nc','ss','web'].includes(k) && !(/^\d+$/.test(p.port) && +p.port>0 && +p.port<=65535)) return notice('1부터 65535까지의 포트를 입력한다.');
        if (k==='ssh' && !/^[a-z_][\w.-]*$/i.test(p.user)) return notice('VM의 일반 사용자 계정 이름을 입력한다.');
        if (k==='web' && !/^\/[\w./%~?=&+-]*$/.test(p.path)) return notice('/로 시작하는 페이지 경로를 입력한다.');
        const target = ['ss','addr'].includes(k) ? 'VM 내부'+(k==='ss'?' · TCP '+p.port:'') : p.target;
        st.draft = {place,test:k,p,target,why:st.why,cmd:I.command(k,place,p),text:session.mode==='real'?'':I.sample(id,k,place,p,Number(session.mode)),line:''};
        st.phase = 'work';
      } else if (act === 'read') {
        const d = st.draft;
        if (!d.text.trim()) return notice('출력 또는 오류 줄을 먼저 입력한다.');
        d.analysis = I.interpret(id,d.test,d.place,d.p,d.text,d.whole);
        if (d.analysis.mismatch) {
          render();
          return notice(evidenceFeedback(d));
        }
      } else if (act === 'save') {
        const d = st.draft, a = d.analysis;
        const message = evidenceFeedback(d);
        if (message) return notice(message);
        saveRecord(st,{...d,...a,line:a.uncertain ? '근거 부족 · '+a.fact : d.line});
      } else if (act === 'journal') st.phase = 'journal';
      else if (act === 'report') {
        if (session.mode !== 'real') {
          const core = {dns:['dns'],ssh:['tcp','ss','ssh'],https:['tcp','ss'],trace:['trace']};
          const missing = core[id].filter(k=>!st.records.some(r=>r.test===k && !r.uncertain));
          if (missing.length) return notice('모의 문의에 답하려면 다음 근거도 수집한다. '+missing.map(k=>I.tests[k][0]).join(', '));
        }
        st.phase = 'report';
      }
      else if (act === 'compare') {
        if (!fields.every((_,i)=>st.writing[i]?.trim())) return notice('네 칸에 자신의 점검 기록을 작성한다.');
        st.compared = true;
      } else return;
      render();
    };
    render();
  }
  function conclusion(id,records) {
    // 배열 순서는 검사 순서다. 출력 교체는 그 자리에 남고 새 검사는 끝에 추가된다.
    const attempts = new Map();
    for (const r of records) {
      const port = ['tcp','ss','ssh','nc','web'].includes(r.test) ? Number(r.p?.port) : null;
      const key = JSON.stringify([r.test,r.place,r.target?.toLowerCase(),port,
        r.test === 'ssh' ? r.p?.user : null,r.test === 'web' ? r.p?.path : null]);
      if (!attempts.has(key)) attempts.set(key,[]);
      attempts.get(key).push(r);
    }
    const pending = [];
    for (const group of attempts.values()) {
      const latest = group.at(-1);
      if (!latest.uncertain) continue;
      const previous = group.slice(0,-1).findLast(r=>!r.uncertain);
      const earlier = previous ? '앞선 시도에서 확인한 사실은 다음과 같다. '+previous.fact+' ' : '';
      pending.push(I.places[latest.place]+' · '+latest.cmd+' — '+earlier+'최근 시도는 근거 부족으로 결과를 판단하기 어렵다. '+latest.next);
    }
    if (pending.length) return pending.join('\n');
    const last = k => records.findLast(r=>r.test===k);
    const login = last('ssh'), web = last('web');
    if (id==='ssh' && login) return login.next;
    if (id==='https' && web) return web.next;
    if (id==='https' && last('tcp') && last('ss')) return 'PC의 연결 결과와 콘솔의 수신 주소를 대조한다. 두 검사의 대상과 시점이 일치하는지 확인하고 Windows에서 같은 HTTPS 주소를 열어 본다.';
    const primary = last(({dns:'dns',ssh:'tcp',https:'tcp',trace:'trace'})[id]);
    return (primary || records.at(-1)).next;
  }
  root.Troubleshooting = {open, newCase, saveRecord, conclusion, evidenceFeedback};
})(typeof self !== 'undefined' ? self : this);
