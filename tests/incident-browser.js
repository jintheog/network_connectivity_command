// node tests/incident-browser.js [Chromium 실행 파일 경로]
'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const profile = fs.mkdtempSync(path.join(os.tmpdir(),'netlab-edge-'));
const exe = process.argv[2] || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = spawn(exe,['--headless','--disable-gpu','--no-first-run','--remote-debugging-pipe','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:['ignore','ignore','inherit','pipe','pipe']});
const pending = new Map();
let serial = 0, buffer = '';
function send(method,params={},sessionId) {
  const id = ++serial;
  return new Promise((resolve,reject)=>{
    pending.set(id,{resolve,reject});
    browser.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
  });
}
browser.stdio[4].setEncoding('utf8');
browser.stdio[4].on('data', chunk=>{
  buffer += chunk;
  let pos;
  while ((pos=buffer.indexOf('\0'))>=0) {
    const msg = JSON.parse(buffer.slice(0,pos)); buffer=buffer.slice(pos+1);
    const p = pending.get(msg.id);
    if (p) {
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result);
    }
  }
});
browser.on('exit',()=>{ for (const p of pending.values()) p.reject(new Error('브라우저 종료')); });
async function exercise() {
  const assert = (condition,message) => {if (!condition) throw Error(message);};
  const current = () => document.querySelector('.lab-page:not([hidden])');
  const find = selector => {
    const el = current().querySelector(selector);
    assert(el,'화면에 없음 '+selector+' '+current().innerText.slice(-350)); return el;
  };
  const click = action => find('[data-action="'+action+'"]').click();
  const field = (name,value) => {
    const el = find('[data-field="'+name+'"]');
    el.value=value;
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  };
  const choose = (key,place) => {
    field('place',place); field('test',key); field('why','이 장비에서 해당 응답을 확인한다.');
  };
  const saveLine = (pattern,wrong) => {
    click('read');
    const line = [...find('[data-field=line]').options].find(o=>pattern.test(o.value));
    if (wrong) {
      field('line',wrong); click('save');
      const feedback = find('[role=status]').innerText;
      assert(feedback.includes(line.value) && feedback.includes('포트 번호'),'오답 근거와 이유 '+feedback);
    }
    assert(line,'선택할 근거가 없다 '+pattern); field('line',line.value); click('save');
    assert(current().innerText.includes('이번에 수집한 근거'),'저장 실패 '+current().innerText);
  };
  const compare = pattern => {
    click('report');
    [...current().querySelectorAll('[data-writing]')].forEach((el,i)=>{
      el.value=['검사 결과를 확인했다.','선택한 근거 줄과 비교한다.','다른 시점의 결과는 미확인이다.','같은 장비에서 다음 검사를 한다.'][i];
      el.dispatchEvent(new Event('input',{bubbles:true}));
    });
    click('compare'); assert(pattern.test(find('.incident-model').innerText),'모범 기록 '+pattern);
  };
  const navigate = async link => {
    link.click(); await new Promise(resolve=>setTimeout(resolve,60));
  };
  assert(current().id==='concept-ssh','2-5 시작');
  await navigate(document.querySelector('#next'));
  const cases = [
    ['dns',[['dns','vm',/Address: 172.16.89.128/]],/주소/],
    ['ssh',[['ping','win',/Reply from/],['tcp','win',/TcpTestSucceeded/],['ss','vm',/LISTEN/],['ssh','win',/Permission denied/]],/인증 방식/],
    ['https',[['tcp','win',/TcpTestSucceeded/],['ss','vm',/LISTEN/]],/127.0.0.1:443/],
    ['trace',[['trace','vm',/^3\s/]],/목적지 응답/],
  ];
  for (const [id,checks,expected] of cases) {
    if(current().id!=='incident-'+id) await navigate(document.querySelector('.lab-link[href="#incident-'+id+'"]'));
    assert(!current().querySelector('textarea, [data-copy]'),'문의 화면에 명령 노출');
    click('begin'); field('mode','0');
    for(const [index,[key,place,line]] of checks.entries()) {
      if(index) click('back');
      choose(key,place); click('guide'); saveLine(line,key==='tcp' ? 'RemotePort : '+(id==='ssh'?22:443) : null);
    }
    compare(expected);
    if(id==='ssh') {
      field('mode','real'); choose('ssh','win'); field('user','tester'); field('target','10.0.0.18'); click('guide');
      field('text','ssh tester@10.0.0.18\nLast login: Monday\n[tester@vm ~]$'); saveLine(/tester@vm/); compare(/로그인에 성공/);
      assert(!find('.incident-model').innerText.includes('Permission denied'),'모의 인증 결과 혼입');
      find('details').open = true;
      find('[data-edit="0"]').click();
      field('text','ssh tester@10.0.0.18\ntester@10.0.0.18: Permission denied (publickey).');
      saveLine(/Permission denied/); click('report'); click('compare');
      assert(!current().querySelector('.incident-model'),'교체 뒤 이전 고객 답안 재사용');
      assert(find('[role=status]').innerText.includes('네 칸'),'미입력 안내');
      click('back'); click('journal'); compare(/인증 방식/);
      assert(!find('.incident-model').innerText.includes('로그인에 성공'),'교체 전 로그인 결과 혼입');
      click('back'); choose('ssh','win'); click('guide');
      field('text','ssh tester@10.0.0.18\nLast login: Monday\n[tester@vm ~]$'); saveLine(/tester@vm/);
      click('back'); choose('ssh','win'); click('guide');
      field('text',"ssh tester@10.0.0.18\ntester@10.0.0.18's password:"); saveLine(/^\?$/);
      compare(/최근 시도는 근거 부족/);
      const next = find('.incident-model h4').nextElementSibling.innerText;
      assert(/앞선 시도.*로그인에 성공/.test(next) && /최근 시도.*프롬프트 또는 마지막 오류/.test(next),'재검사 후 다음 점검 '+next);
    }
  }
  return '네 시나리오의 고객 기록 비교, TCP 오답 안내 뒤 재시도, SSH 출력 교체와 근거 부족 재검사 통과';
}
async function main() {
  const {targetId} = await send('Target.createTarget',{url:'about:blank'});
  const {sessionId} = await send('Target.attachToTarget',{targetId,flatten:true});
  const url = pathToFileURL(path.resolve(__dirname,'../index.html')).href+'#concept-ssh';
  await send('Page.navigate',{url},sessionId);
  let ready=false;
  for(let i=0;i<100 && !ready;i++) {
    const {result} = await send('Runtime.evaluate',{expression:'!!document.querySelector("#concept-ssh .concept-answer")'},sessionId);
    ready=result.value;
    if(!ready) await new Promise(resolve=>setTimeout(resolve,50));
  }
  if(!ready) throw Error('2-5 화면을 열 수 없다.');
  const out=await send('Runtime.evaluate',{expression:'('+exercise.toString()+')()',awaitPromise:true,returnByValue:true},sessionId);
  if(out.exceptionDetails) throw Error(out.exceptionDetails.exception?.description || out.exceptionDetails.text);
  console.log(out.result.value);
}
const timer=setTimeout(()=>browser.kill(),45000);
main().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{
  clearTimeout(timer);
  const closed = new Promise(resolve=> browser.exitCode!==null ? resolve() : browser.once('exit',resolve));
  if(browser.exitCode===null) await send('Browser.close').catch(()=>{});
  await closed;
  fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:200});
});
