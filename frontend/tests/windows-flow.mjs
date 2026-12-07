// 실행 중인 앱에서 prepare를 실행한 뒤 서버를 종료·재시작하고 restore를 실행한다.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const phase = process.argv[2],
  url = process.argv[3] || 'http://127.0.0.1:5173'
if (!['prepare', 'restore'].includes(phase))
  throw Error('prepare 또는 restore를 지정한다.')
const ticket = new URL('../../.runtime/browser-test-id', import.meta.url)
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const context = await browser.newContext({
    viewport: { width: 1366, height: 820 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  const page = await context.newPage()
  page.on('dialog', (dialog) => dialog.accept())
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const hit = (name) => btn(name).click()
  const noOverflow = async () =>
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
  const answers = [
    'PC가 TCP 연결을 맺었다.',
    'TcpTestSucceeded : True',
    '최근 SSH 로그인 결과는 미확인이다.',
    'Windows에서 VM 프롬프트 또는 마지막 오류까지 다시 수집한다.',
  ]
  async function setup(k) {
    await page.getByLabel('점검 명령').selectOption(k)
    await page.getByLabel('VM 주소', { exact: true }).fill('10.0.0.18')
    if (k === 'ssh') await page.getByLabel('VM 일반 사용자 계정').fill('tester')
    await page
      .getByLabel('이 검사로 무엇을 알아보려는가?')
      .fill('Windows에서 서버의 응답을 확인한다.')
    await hit('실행 안내 보기')
  }
  const paste = async (text) => {
    const input = page.getByLabel('실제 출력 · 터미널 출력')
    await page.evaluate((s) => navigator.clipboard.writeText(s), text)
    await input.focus()
    await input.press('Control+a')
    await input.press('Control+v')
    assert.equal(await input.inputValue(), text)
    await hit('출력에서 근거 찾기')
  }
  const pick = async (name) => {
    await page.getByRole('radio', { name, exact: true }).check()
    await hit('근거 확인')
  }
  const reopen = async (id) => {
    await hit('저장한 실습')
    await page
      .locator('[data-record="' + id + '"]')
      .getByText('이어서 열기')
      .click()
    await page.getByText(answers[2], { exact: true }).waitFor()
    assert.match(
      await page.locator('article').innerText(),
      /앞선 시도.*로그인에 성공.*최근 시도는 근거 부족/s,
    )
  }
  await page.goto(url)
  if (phase === 'prepare') {
    await page.getByLabel('실습 자료').selectOption('example')
    await hit('점검 선택으로')
    await page.getByLabel('점검 명령').selectOption('ssh')
    await page
      .getByLabel('이 검사로 무엇을 알아보려는가?')
      .fill('인증이 되는지 확인한다.')
    await hit('실행 안내 보기')
    await hit('출력에서 근거 찾기')
    await page.getByRole('radio', { name: /Permission denied/ }).check()
    await hit('근거 확인')
    assert.ok(await page.getByText(/이 인증 시도가 거절됐다/).isVisible())
    await page.reload()
    await hit('점검 선택으로')
    await setup('tcp')
    const tcp =
      'RemoteAddress : 10.0.0.18\nRemotePort : 22\nTcpTestSucceeded : True'
    const checkCommand = async () => {
      await hit('복사')
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        'Test-NetConnection 10.0.0.18 -Port 22',
      )
      await noOverflow()
    }
    await checkCommand()
    await paste(tcp)
    await pick('RemotePort : 22')
    assert.match(
      await page.getByRole('status').innerText(),
      /포트 번호.*TcpTestSucceeded : True/s,
    )
    await hit('출력 다시 보기')
    await page.setViewportSize({ width: 640, height: 800 })
    await checkCommand()
    await paste(tcp)
    await pick('RemotePort : 22')
    await noOverflow()
    await pick('TcpTestSucceeded : True')
    for (const [text, line] of [
      [
        'ssh tester@10.0.0.18\nLast login: Monday\n[tester@vm ~]$',
        '[tester@vm ~]$',
      ],
      ["ssh tester@10.0.0.18\ntester@10.0.0.18's password:", '근거 부족'],
    ]) {
      await hit('다른 점검 또는 재검사 추가')
      await setup('ssh')
      await paste(text)
      await pick(line)
    }
    const fields = page.locator('textarea')
    for (const [i, value] of answers.entries()) await fields.nth(i).fill(value)
    await hit('모범 기록과 비교')
    await noOverflow()
    await page.route('**/api/practices', (route) => route.abort())
    await hit('실습 기록 저장')
    await page.getByText(/요청에 실패했다/).waitFor()
    assert.ok(await page.getByText(answers[2], { exact: true }).isVisible())
    await page.unroute('**/api/practices')
    const created = page.waitForResponse((r) => r.request().method() === 'POST')
    await hit('실습 기록 저장')
    const response = await created
    assert.equal(response.status(), 201, await response.text())
    const { id, progress } = await response.json()
    assert.equal(progress.records.length, 3)
    assert.equal(progress.mode, 'real')
    await page.reload()
    await reopen(id)
    await page.setViewportSize({ width: 1366, height: 820 })
    await hit('답변 수정')
    await hit('모범 기록과 비교')
    const updated = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.status() === 200,
    )
    await hit('실습 기록 저장')
    const snapshot = await (await updated).json()
    assert.equal(snapshot.id, id)
    await fs.writeFile(ticket, JSON.stringify(snapshot))
    console.log(
      '실제 Edge 1366/640px · 복사/붙여넣기/오답/모의 인증 거절/SSH 재검사/저장 실패·재시도/새로고침 복원/갱신 통과',
    )
  } else {
    const expected = JSON.parse(await fs.readFile(ticket, 'utf8')),
      id = expected.id
    assert.deepEqual(
      await (await page.request.get(url + '/api/practices/' + id)).json(),
      expected,
    )
    await reopen(id)
    await hit('저장한 실습')
    const deleted = page.waitForResponse(
      (r) => r.request().method() === 'DELETE',
    )
    await page
      .locator('[data-record="' + id + '"]')
      .getByText('삭제', { exact: true })
      .click()
    assert.equal((await deleted).status(), 204)
    assert.equal(
      (await page.request.get(url + '/api/practices/' + id)).status(),
      404,
    )
    await fs.unlink(ticket)
    console.log('서버 재시작 뒤 같은 기록 복원 및 삭제 통과')
  }
} finally {
  await browser.close()
}
