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
test('SSH 실제 입력과 출력 교체 후 모범 기록 갱신',()=>{
  const st = T.newCase('ssh','real',{});
  T.saveRecord(st,{test:'ssh',...reading('ssh','ssh','win')});
  st.writing = ['이전 답']; st.compared = true; st.edit = 0;
  T.saveRecord(st,{test:'ssh',...reading('ssh','ssh','win',0,'ssh tester@10.0.0.18\nLast login: Monday\n[tester@vm ~]$',{target:'10.0.0.18'})});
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
