// 같은 기록을 두 탭에서 열어 충돌을 만든 뒤 두 복구 버튼을 각각 사용한다.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const url = process.argv[2] || 'http://127.0.0.1:5173'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const context = await browser.newContext()
  const a = await context.newPage(),
    b = await context.newPage()
  const button = (p, name) => p.getByRole('button', { name, exact: true })
  const why = (p) => p.getByLabel('이 검사로 무엇을 알아보려는가?')
  const click = (p, name) => button(p, name).click()
  const ids = new Set()
  const saved = async (p, name, method, status) => {
    const wait = p.waitForResponse(
      (r) => r.request().method() === method && r.status() === status,
    )
    await click(p, name)
    return (await wait).json()
  }
  try {
    for (const p of [a, b]) {
      p.on('dialog', (d) => d.accept())
      await p.goto(url)
    }
    await click(a, '점검 선택으로')
    await why(a).fill('동시 편집의 첫 기록')
    const base = await saved(a, '실습 기록 저장', 'POST', 201)
    ids.add(base.id)
    const reopen = async (p) => {
      await click(p, '저장한 실습')
      await p
        .locator('[data-record="' + base.id + '"]')
        .getByText('이어서 열기')
        .click()
      await why(p).waitFor()
    }
    await reopen(b)
    for (const choice of ['최신본 열기', '별도 실습으로 저장']) {
      await why(a).fill('먼저 저장 · ' + choice)
      await saved(a, '실습 기록 저장', 'PUT', 200)
      const draft = '이 창의 초안 · ' + choice
      await why(b).fill(draft)
      await saved(b, '실습 기록 저장', 'PUT', 409)
      assert.equal(await why(b).inputValue(), draft)
      if (choice === '최신본 열기') {
        await click(b, choice)
        await b.waitForFunction(
          () =>
            document.querySelector('textarea')?.value ===
            '먼저 저장 · 최신본 열기',
        )
      } else {
        const copy = await saved(b, choice, 'POST', 201)
        ids.add(copy.id)
        assert.notEqual(copy.id, base.id)
        assert.equal(copy.progress.why, draft)
        const original = await (
          await a.request.get(url + '/api/practices/' + base.id)
        ).json()
        assert.equal(original.progress.why, '먼저 저장 · ' + choice)
      }
    }
    console.log(
      'Edge 두 탭의 409, 초안 유지, 최신본 열기, 별도 UUID로 저장 통과',
    )
  } finally {
    for (const id of ids) {
      const record = await (
        await a.request.get(url + '/api/practices/' + id)
      ).json()
      await a.request.delete(
        url + '/api/practices/' + id + '?version=' + record.version,
      )
    }
  }
} finally {
  await browser.close()
}
