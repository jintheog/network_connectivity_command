'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const app = vm.createContext({NetAnalyzer:require('../analyzer.js')});
for (const name of ['lab-lessons','concepts','incidents','troubleshooting']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name+'.js'),'utf8'),app);
}
const I = app.Incidents, T = app.Troubleshooting;
function reading(id,k,place,variant=0,raw,extra={}) {
  const p = {...I.defaults(id,'example',{}),...extra};
  if (id==='dns' && ['route','ping'].includes(k)) p.target = p.auxiliary;
  const text = raw ?? I.sample(id,k,place,p,variant);
  return I.interpret(id,k,place,p,text,false);
}
test('2-5 다음의 네 시나리오와 첫 화면',()=>{
  const pages = app.LabData.PAGES;
  assert.equal(pages.at(-5).no,'2-5');
  for (const page of pages.slice(-4)) {
    const host = {};
    T.open(host,page.incident,{},String);
    assert.match(host.innerHTML,/고객 문의/);
    assert.doesNotMatch(host.innerHTML,/textarea|data-copy|예시 출력/);
  }
});
for (const [n,pattern] of [/반환 주소/,/철자/,/DNS 서버 주소/].entries()) test('DNS 조회 분기 '+n,()=>{
  const r = reading('dns','dns','vm',n);
  assert.match(r.next,pattern);
  assert.ok(r.lines.length && !r.uncertain);
});
test('SSH 문의에서 Windows ping을 먼저 선택',()=>{
  const r = reading('ssh','ping','win');
  assert.match(r.fact,/정상 응답/);
  assert.match(r.next,/TCP 연결과 SSH/);
  assert.ok(r.lines.some(l=>l.includes('Reply from')));
});
test('SSH 모의 사건의 독립적인 세 근거',()=>{
  const records = ['tcp','ss','ssh'].map(k=>({...reading('ssh',k,k==='ss'?'vm':'win'),test:k}));
  assert.match(records[0].lines[0],/True/);
  assert.match(records[1].lines[0],/0\.0\.0\.0:22/);
  assert.match(records[2].lines[0],/Permission denied/);
  assert.match(T.conclusion('ssh',records),/인증 방식/);
  assert.doesNotMatch(records[2].fact,/비밀번호가 틀/);
});
const listen22 = [
  ['127.0.0.1:22', '이 VM 내부의 루프백 주소'],
  ['[::1]:22', '이 VM 내부의 루프백 주소'],
  ['192.168.10.130:22', '지정된 로컬 주소'],
  ['[2001:db8::10]:22', '지정된 로컬 주소'],
  ['0.0.0.0:22', '모든 IPv4 주소'],
  ['[::]:22', '모든 IPv6 주소'],
  ['*:22', '특정 로컬 주소 하나로 제한하지 않고'],
];
function readListeners(addresses) {
  const rows = addresses.map(address => 'LISTEN 0 128 ' + address + ' 0.0.0.0:*');
  const text = ['State Recv-Q Send-Q Local Address:Port Peer Address:Port', ...rows].join('\n');
  return { rows, text, result: reading('ssh','ss','vm',0,text) };
}
for (const [address, meaning] of listen22) test('SSH 수신 주소별 해설 ' + address,()=>{
  const { rows, text, result } = readListeners([address]);
  assert.deepEqual([...result.lines], rows);
  assert.ok(result.fact.includes(address) && result.fact.includes(meaning), result.fact);
  assert.match(result.fact,/서버의 수신 대기 상태.*클라이언트에서 실제 접속 대상 IP와 포트로 따로 검사/);
  if (address !== '0.0.0.0:22') assert.doesNotMatch(result.fact,/모든 IPv4 주소|0\.0\.0\.0/);
  if (address === '[::]:22') assert.match(result.fact,/이 줄만으로 IPv4 연결.*알 수 없다/);
  const legacy = app.LabData.RULES['ss.scope22'](app.NetAnalyzer.analyze(text));
  assert.ok(legacy.explain.startsWith(result.fact));
});
test('같은 포트의 혼합 수신 주소를 각각 설명하고 다른 포트는 제외한다',()=>{
  const addresses = listen22.slice(0, 6).map(([address]) => address);
  const { rows, text, result } = readListeners([...addresses, '127.0.0.1:631']);
  assert.deepEqual([...result.lines], rows.slice(0, -1));
  assert.doesNotMatch(result.fact, /:631/);
  for (const [address, meaning] of listen22.slice(0, 6)) {
    const sentence = result.fact.split('. ').find(part => part.startsWith(address + ' '));
    assert.ok(sentence?.includes(meaning), result.fact);
  }
  const analyzed = app.NetAnalyzer.analyze(text);
  assert.ok(app.LabData.RULES['ss.scope22'](analyzed).explain.startsWith(result.fact));
  assert.equal(app.LabData.RULES['ss.loop'](analyzed).show, '631');
  const tcp = reading('ssh','tcp','win',0,'RemoteAddress : 192.168.10.130\nRemotePort : 22\nTcpTestSucceeded : False',{target:'192.168.10.130'});
  assert.match(tcp.fact,/연결하지 못/);
  assert.doesNotMatch(tcp.fact,/수신 대기/);
});
test('SSH 실제 입력과 출력 교체 후 모범 기록 갱신',()=>{
  const st = T.newCase('ssh','real',{});
  T.saveRecord(st,{test:'ssh',...reading('ssh','ssh','win')});
  st.writing = ['이전 답']; st.compared = true; st.edit = 0;
  T.saveRecord(st,{test:'ssh',...reading('ssh','ssh','win',0,'ssh tester@10.0.0.18\nLast login: Monday\n[tester@vm ~]$',{target:'10.0.0.18',user:'tester'})});
  assert.equal(st.records.length,1); assert.equal(st.writing.length,0); assert.equal(st.compared,false);
  assert.match(T.conclusion('ssh',st.records),/로그인에 성공/);
});
test('HTTPS 모의 TCP 실패와 루프백 수신, 실제 HTTP 응답',()=>{
  assert.match(reading('https','tcp','win').fact,/연결하지 못/);
  assert.match(reading('https','ss','vm').lines[0],/127\.0\.0\.1:443/);
  assert.match(reading('https','web','win').fact,/curl 오류/);
  assert.match(reading('https','web','win',0,'HTTP/2 404').fact,/404/);
  assert.match(reading('https','tcp','win',0,'ComputerName : web.example.test\nRemoteAddress : 10.0.0.2\nRemotePort : 443\nTcpTestSucceeded : True').next,/HTTPS 주소를 요청/);
});
test('Windows 한국어 조회에서 DNS 서버와 응답 근거의 원문 보존',()=>{
  const raw = '서버:  resolver\nAddress: 10.0.0.1\n\n권한 없는 응답:\n이름: web.example.test\n주소: 10.0.0.2';
  const r = reading('https','dns','win',0,raw);
  assert.match(r.fact,/10.0.0.1.*10.0.0.2/);
  assert.equal(r.lines[0],'주소: 10.0.0.2');
});
for (const [n,pattern] of [/목적지 응답을 확인/,/도달 불가/,/명령이 끝났는지 알 수 없다/].entries()) test('경로 추적 분기 '+n,()=>{
  assert.match(reading('trace','trace','vm',n).fact,pattern);
});
test('다른 대상, 다른 명령, 빈 입력, 수신 표 일부',()=>{
  assert.ok(reading('https','tcp','win',0,'RemotePort : 22\nRemoteAddress : 10.1.2.3\nTcpTestSucceeded : True').uncertain);
  for (const text of ['','xyz','State Recv-Q Send-Q Local Address:Port Peer Address:Port\nLISTEN 0 128 127.0.0.1:631 0.0.0.0:*'])
    assert.ok(reading('ssh','ss','vm',0,text).uncertain);
});
test('모든 모의 검사는 해당 장비에서 나온 원문 줄을 근거로 제시한다',()=>{
  for (const [id,s] of Object.entries(I.scenarios)) for (const k of s.tests) for (const place of Object.keys(I.places)) {
    if (!I.allowed(id,k,place)) continue;
    const r = reading(id,k,place);
    assert.ok(!r.uncertain && r.lines.length && r.next,id+' '+k+' '+place+': '+JSON.stringify(r));
  }
});
test('같은 시나리오의 실제·모의 사건 간 입력과 판정 격리',()=>{
  const host = {};
  T.open(host,'ssh',{},String);
  const click = action => host.onclick({target:{closest:()=>({dataset:{action}})}});
  const select = (field,value) => host.onchange({target:{dataset:{field},value}});
  const write = (field,value) => host.oninput({target:{dataset:{field},value}});
  click('begin'); select('test','ssh'); write('why','내 계정을 확인한다');
  select('mode','0'); assert.doesNotMatch(host.innerHTML,/내 계정을 확인한다/);
  select('test','ssh'); write('why','모의 인증'); click('guide'); click('read');
  select('line','jin@172.16.89.128: Permission denied (publickey,password).'); click('save');
  assert.match(host.innerHTML,/인증 시도가 거절/);
  select('mode','real'); assert.match(host.innerHTML,/내 계정을 확인한다/);
  assert.doesNotMatch(host.innerHTML,/Permission denied|모의 인증/);
  select('mode','0'); assert.match(host.innerHTML,/인증 시도가 거절/);
});

function screen(id) {
  const context = vm.createContext({NetAnalyzer:require('../analyzer.js')});
  for (const name of ['lab-lessons','concepts','incidents','troubleshooting']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name+'.js'),'utf8'),context);
  }
  const status = {textContent:''};
  const host = {querySelector:selector => selector==='[role=status]' ? status : null};
  context.Troubleshooting.open(host,id,{},String);
  const click = action => host.onclick({target:{closest:()=>({dataset:{action}})}});
  const select = (field,value) => host.onchange({target:{dataset:{field},value}});
  const write = (field,value) => host.oninput({target:{dataset:{field},value}});
  click('begin');
  return {
    host,status,click,select,write,
    inspect(k,place,params,text) {
      select('place',place); select('test',k); write('why','이번 결과를 확인한다.');
      for (const [name,value] of Object.entries(params)) write(name,value);
      click('guide'); write('text',text); click('read');
    },
    submit(line) { select('line',line); click('save'); },
    compare() {
      click('report');
      for (let i=0;i<4;i++) host.oninput({target:{dataset:{writing:String(i)},value:'내 기록'}});
      click('compare');
      return host.innerHTML.split('<h4>남은 질문과 다음 행동</h4><p>')[1].split('</p>')[0];
    },
  };
}
for (const [id,k,place,wrong,correct,why] of [
  ['ssh','tcp','win','RemotePort : 22','TcpTestSucceeded : True',/포트 번호/],
  ['https','tcp','win','RemotePort : 443','TcpTestSucceeded : False',/포트 번호/],
  ['dns','dns','vm','Server: 172.16.89.2','Address: 172.16.89.128',/조회/],
  ['trace','trace','vm','2  * * *','3  203.0.113.8  5 ms  5 ms  6 ms',/마지막 홉/],
]) test(id+' 오답 안내에 이번 출력의 근거와 이유를 표시하고 재시도를 받는다',()=>{
  const ui = screen(id), p = I.defaults(id,'example',{});
  ui.inspect(k,place,p,I.sample(id,k,place,p,0));
  ui.submit(wrong);
  assert.ok(ui.status.textContent.includes(correct),ui.status.textContent);
  assert.match(ui.status.textContent,why);
  ui.submit(correct);
  assert.match(ui.host.innerHTML,/이번에 수집한 근거/);
});

const sshParams = {target:'10.0.0.18',port:'22',user:'tester'};
const success = 'ssh tester@10.0.0.18\nLast login: Monday\n[tester@vm ~]$';
const partial = "ssh tester@10.0.0.18\ntester@10.0.0.18's password:";
const webParams = {target:'web.example.test',port:'443',path:'/status?full=1'};
const webStatus = 'HTTP/2 200';
test('SSH URI의 계정·호스트·포트로 점검 조건을 대조한다',()=>{
  const output = 'PS> ssh ssh://tester@vm.example.test:2222\nLast login: Monday';
  const params = {...sshParams,target:'vm.example.test',port:'2222'};
  const inspect = text => reading('ssh','ssh','win',0,text,params);
  assert.deepEqual([...inspect(output).lines], ['Last login: Monday']);
  for (const [from,to,label] of [['tester','other','계정'],['vm.example.test','other.test','호스트'],['2222','2223','포트']]) {
    const result = inspect(output.replace(from,to));
    assert.equal(result.mismatch,true);
    assert.ok(result.fact.includes(label));
    assert.equal(result.lines.length,0);
  }
});
test('명령 줄의 SSH 및 HTTPS 조건이 일치하면 근거를 기록한다',()=>{
  const ssh = 'PS C:\\Users\\tester> ssh.exe -p2222 -l tester "vm.example.test"\nLast login: Monday';
  const sshResult = reading('ssh','ssh','win',0,ssh,{...sshParams,target:'VM.Example.Test',port:'2222'});
  assert.match(sshResult.fact,/로그인에 성공/);
  assert.doesNotMatch(sshResult.fact,/대조할 수 없다/);
  assert.equal(T.evidenceFeedback({analysis:sshResult,test:'ssh',line:'Last login: Monday'}),'');

  const ui = screen('https');
  const command = 'PS> curl.exe -sS -D - -o NUL "https://WEB.example.test/status?full=1"';
  ui.inspect('web','win',webParams,command+'\nHTTP/1.1 200 Connection established\n\n'+webStatus);
  ui.submit(webStatus);
  assert.match(ui.host.innerHTML,/이번에 수집한 근거/);
  assert.doesNotMatch(ui.host.innerHTML,/대조할 수 없다/);
});
test('SSH 명령의 계정·호스트·포트가 각각 다르면 근거 부족으로도 저장할 수 없다',()=>{
  const ui = screen('ssh');
  const output = 'ssh -p 2222 other@10.0.0.19\nLast login: Monday';
  ui.inspect('ssh','win',sshParams,output);
  assert.match(ui.status.textContent,/계정.*tester.*other.*호스트.*10\.0\.0\.18.*10\.0\.0\.19.*포트.*22.*2222/);
  assert.doesNotMatch(ui.host.innerHTML,/data-action="save"/);
  ui.submit('?');
  assert.match(ui.status.textContent,/계정/);
  assert.doesNotMatch(ui.host.innerHTML,/이번에 수집한 근거/);
  ui.inspect('ssh','win',sshParams,success.replace('ssh tester@', 'ssh Tester@'));
  assert.match(ui.status.textContent,/계정.*tester.*Tester/);
});
test('HTTPS 명령의 도메인·포트·경로가 다르면 기록을 막는다',()=>{
  const ui = screen('https');
  const output = I.command('web','win',webParams)+'\nHTTP/2 404\nPS> curl.exe https://other.example.test:8443/Status?full=0\n'+webStatus;
  ui.inspect('web','win',webParams,output);
  assert.match(ui.status.textContent,/호스트.*web\.example\.test.*other\.example\.test.*포트.*443.*8443.*경로.*\/status\?full=1.*\/Status\?full=0/);
  ui.submit('?');
  assert.doesNotMatch(ui.host.innerHTML,/이번에 수집한 근거/);
});
test('명령 줄 없는 SSH와 HTTPS 결과는 대조할 수 없는 항목을 표시하고 기록한다',()=>{
  for (const [id,k,params,line,missing] of [
    ['ssh','ssh',sshParams,'Last login: Monday',/계정·호스트·포트/],
    ['ssh','ssh',sshParams,'tester@10.0.0.18: Permission denied (publickey).',/포트 값을/],
    ['https','web',webParams,webStatus,/호스트·포트·경로/],
    ['https','web',webParams,'curl: (7) Failed to connect to web.example.test port 443 after 100 ms',/경로 값을/],
  ]) {
    const ui = screen(id);
    ui.inspect(k,'win',params,line);
    ui.submit(line);
    assert.match(ui.host.innerHTML,/이번에 수집한 근거/);
    assert.match(ui.host.innerHTML,/명령 줄 없이 붙인 출력.*대조할 수 없다/);
    assert.match(ui.host.innerHTML,missing);
  }
});
test('고객 기록에 같은 SSH 재검사의 이전 성공과 최근 근거 부족을 함께 표시한다',()=>{
  const ui = screen('ssh');
  ui.inspect('ssh','win',sshParams,success); ui.submit('[tester@vm ~]$'); ui.click('back');
  ui.inspect('ssh','win',sshParams,partial); ui.submit("tester@10.0.0.18's password:");
  assert.doesNotMatch(ui.status.textContent,/Last login: Monday|\[tester@vm/);
  ui.submit('?');
  const next = ui.compare();
  assert.match(next,/앞선 시도.*성공/); assert.match(next,/최근 시도.*근거 부족/);
  assert.match(next,/PowerShell/); assert.match(next,/프롬프트.*오류/);
});
test('다른 SSH 포트의 미확인 결과를 이전 성공의 재검사로 묶지 않는다',()=>{
  const ui = screen('ssh');
  ui.inspect('ssh','win',sshParams,success); ui.submit('Last login: Monday'); ui.click('back');
  ui.inspect('ssh','win',{...sshParams,port:'2222'},partial.replace('ssh tester','ssh -p 2222 tester')); ui.submit('?');
  const next = ui.compare();
  assert.match(next,/2222/); assert.match(next,/근거 부족/); assert.doesNotMatch(next,/앞선 시도/);
});
test('주소가 여러 개면 실제 조회 응답 어느 줄로도 기록할 수 있다',()=>{
  const text = 'Server:  10.0.0.1\nAddress: 10.0.0.1#53\nName: example.test\nAddress:    10.0.0.8\nAddress:    10.0.0.9';
  for (const answer of ['Address:    10.0.0.8','Address:    10.0.0.9']) {
    const ui = screen('dns');
    ui.inspect('dns','vm',{target:'example.test'},text); ui.submit('Address: 10.0.0.1#53');
    assert.ok(ui.status.textContent.includes(answer)); ui.submit(answer);
    assert.match(ui.host.innerHTML,/이번에 수집한 근거/);
  }
});
test('같은 대상의 VM ping과 Windows ping은 서로 다른 시도다',()=>{
  const ui = screen('https'), p = I.defaults('https','example',{});
  const text = I.sample('https','ping','vm',p,0);
  ui.inspect('ping','vm',p,text); ui.submit(text.split('\n')[1]); ui.click('back');
  ui.inspect('ping','win',p,'Pinging web.example.test [172.16.89.128] with 32 bytes of data:');
  ui.submit('?'); const next = ui.compare();
  assert.match(next,/Windows PC.*근거 부족/); assert.doesNotMatch(next,/앞선 시도/);
});
