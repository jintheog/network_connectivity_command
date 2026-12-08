import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  course,
  grading,
  fresh,
  validProgress,
  steps,
  type Progress,
  type Attempt,
} from './course'
import './style.css'
import { request, persist, ApiError, type Saved, type Entry } from './api'
import { ui } from './ui'
import { Intro, ChooseTest, Terminal, Evidence, Report } from './screens'
import { sshExample } from './examples'

function App() {
  const [g, setG] = useState(fresh),
    [id, setId] = useState(() => crypto.randomUUID() as string),
    [version, setVersion] = useState(0)
  const [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [archive, setArchive] = useState(false)
  const [entries, setEntries] = useState<Entry[]>([]),
    [note, setNote] = useState(''),
    [feedback, setFeedback] = useState('')
  const lock = useRef(false)
  const pending = useRef<Saved | null>(null)
  const [conflict, setConflict] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [g.phase, archive])
  const change = (patch: Partial<Progress>) => {
    setG({ ...g, ...patch })
    setDirty(true)
    setFeedback('')
    setNote('')
  }
  const discard = () => !dirty || confirm(ui.discard)
  async function run(action: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setNote('')
    try {
      await action()
    } catch (err) {
      setNote(ui.failed + ' ' + (err instanceof Error ? err.message : ''))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  function newPractice() {
    if (!discard()) return
    pending.current = null
    setConflict(false)
    setId(crypto.randomUUID())
    setVersion(0)
    setG(fresh())
    setDirty(false)
    setArchive(false)
    setNote('')
    setFeedback('')
  }
  function save(copy = false) {
    return run(async () => {
      if (copy && !pending.current)
        pending.current = { id: crypto.randomUUID(), version: 0, progress: g }
      const sent = pending.current ?? { id, version, progress: g }
      pending.current = sent
      try {
        const saved = await persist(sent)
        pending.current = null
        setConflict(false)
        setId(saved.id)
        setVersion(saved.version)
        setDirty(sent.progress !== g)
        setNote(
          sent.progress === g
            ? ui.saved
            : '앞서 보낸 내용을 저장했다. 현재 초안의 변경 사항도 저장한다.',
        )
      } catch (error) {
        if (error instanceof ApiError && error.status < 500) {
          pending.current = null
          if (error.status === 409) {
            setConflict(true)
            setNote('')
            return
          }
        }
        throw error
      }
    })
  }
  function list() {
    setArchive(true)
    return run(async () => {
      setEntries(await request<Entry[]>(''))
    })
  }
  function load(key: string) {
    if (!discard()) return
    return run(async () => {
      const item = await request<Saved>('/' + key)
      if (!validProgress(item.progress))
        throw Error('이 버전에서 열 수 없는 실습 형식이다.')
      pending.current = null
      setConflict(false)
      setG(item.progress)
      setId(item.id)
      setVersion(item.version)
      setDirty(false)
      setArchive(false)
      setFeedback('')
      setNote(ui.opened)
    })
  }
  function remove(e: Entry) {
    if (!confirm('선택한 저장 기록을 삭제할까?')) return
    return run(async () => {
      await request('/' + e.id + '?version=' + e.version, { method: 'DELETE' })
      setEntries(entries.filter((x) => x.id !== e.id))
      if (e.id === id) {
        pending.current = null
        setConflict(false)
        setVersion(0)
        setId(crypto.randomUUID())
        setDirty(true)
      }
      setNote('저장 기록을 삭제했다.')
    })
  }
  const cmd = course.command(g.test, g.place, g.p)
  const mock = g.mode === 'example'
  const start = () => {
    if (!course.allowed('ssh', g.test, g.place))
      return setFeedback(
        '이 명령의 실행 위치를 확인한다. 서버의 수신 상태와 VM 주소는 VMware 콘솔에서, PC의 TCP 연결과 SSH 로그인은 Windows PowerShell에서 검사한다.',
      )
    if (!g.why.trim())
      return setFeedback('이 검사에서 알고 싶은 점을 한 문장으로 적는다.')
    if (
      !['ss', 'addr'].includes(g.test) &&
      !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(g.p.target)
    )
      return setFeedback('VM의 IPv4 주소 또는 도메인 이름을 입력한다.')
    if (
      ['tcp', 'ssh', 'ss'].includes(g.test) &&
      !(/^\d+$/.test(g.p.port) && +g.p.port > 0 && +g.p.port <= 65535)
    )
      return setFeedback('TCP 포트는 1부터 65535까지의 숫자로 입력한다.')
    if (g.test === 'ssh' && !/^[a-z_][\w.-]*$/i.test(g.p.user))
      return setFeedback('CentOS의 일반 사용자 계정 이름을 입력한다.')
    change({
      phase: 2,
      text: mock ? sshExample(g.test, g.place, g.p) : '',
      line: '',
      whole: false,
    })
  }
  function read() {
    if (!g.text.trim())
      return setFeedback('출력 또는 오류 줄을 먼저 붙여 넣는다.')
    const analysis = inspectOutput()
    if (analysis.mismatch)
      return setFeedback(grading.evidenceFeedback({ test: g.test, line: '', analysis }))
    change({ phase: 3 })
  }
  function inspectOutput() {
    return course.interpret(
      'ssh',
      g.test,
      g.place,
      g.p,
      g.text,
      g.whole,
    )
  }
  function accept() {
    const analysis = inspectOutput()
    const message = grading.evidenceFeedback({
      test: g.test,
      line: g.line,
      analysis,
    })
    if (message) return setFeedback(message)
    const attempt: Attempt = {
      ...analysis,
      place: g.place,
      test: g.test,
      target: ['ss', 'addr'].includes(g.test) ? 'VM 내부' : g.p.target,
      p: g.p,
      cmd,
      text: g.text,
      line: g.line,
      whole: g.whole,
      why: g.why,
    }
    const records = g.records.slice()
    if (g.editing === null) records.push(attempt)
    else records[g.editing] = attempt
    change({ phase: 4, records, editing: null })
    if (g.answers.some(Boolean))
      setNote('점검 결과가 바뀌었다. 작성한 고객 답변을 다시 확인한다.')
  }
  const edit = (r: Attempt, i: number) =>
    change({
      phase: 2,
      place: r.place,
      test: r.test,
      p: r.p,
      text: r.text,
      line: r.line,
      whole: r.whole,
      why: r.why,
      editing: i,
    })
  const noteBox = note && (
    <p role="status" className="notice">
      {note}
    </p>
  )
  const newCheck = () =>
    change({
      phase: 1,
      editing: null,
      why: '',
      line: '',
      text: '',
      whole: false,
    })
  return (
    <>
      <header>
        <div className="brand">
          <span aria-hidden="true">⌁</span> 통신 확인 명령어 실습
        </div>
        <nav>
          <button
            disabled={busy}
            onClick={() => {
              setArchive(false)
              setNote('')
            }}
            aria-current={!archive ? 'page' : undefined}
          >
            SSH 실습
          </button>
          <button
            disabled={busy}
            onClick={list}
            aria-current={archive ? 'page' : undefined}
          >
            저장한 실습
          </button>
        </nav>
      </header>
      <main>
        <aside>
          <p className="eyebrow">통신 트러블슈팅</p>
          <h2>SSH 접속 점검</h2>
          <ol>
            {steps.map((s, i) => (
              <li
                key={s}
                aria-current={!archive && i === g.phase ? 'step' : undefined}
              >
                <span>{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </aside>
        <article>
          <fieldset disabled={busy}>
            {archive ? (
              <>
                <h1>저장한 실습</h1>
                <p>이 PC에 저장한 SSH 점검 기록을 열어 이어 쓴다.</p>
                {entries.map((e) => (
                  <section className="entry" key={e.id} data-record={e.id}>
                    <h3>SSH 접속 점검</h3>
                    <p>{new Date(e.modified).toLocaleString('ko-KR')} 수정</p>
                    <button onClick={() => load(e.id)}>이어서 열기</button>{' '}
                    <button onClick={() => remove(e)}>삭제</button>
                  </section>
                ))}
                {!busy && !entries.length && !note && (
                  <p>저장한 실습이 없다.</p>
                )}
                <button onClick={newPractice}>새 실습 시작</button>
                {noteBox}
              </>
            ) : (
              <>
                <div className="meta">
                  <span>SSH 접속 점검</span>
                  <span>
                    {g.phase + 1} / {steps.length}
                  </span>
                </div>
                <h1 ref={heading} tabIndex={-1}>
                  {steps[g.phase]}
                </h1>
                {g.phase === 0 && <Intro g={g} change={change} />}
                {g.phase === 1 && (
                  <ChooseTest g={g} change={change} mock={mock} start={start} />
                )}
                {g.phase === 2 && (
                  <Terminal
                    g={g}
                    change={change}
                    cmd={cmd}
                    mock={mock}
                    setNote={setNote}
                    read={read}
                  />
                )}
                {g.phase === 3 && (
                  <Evidence g={g} change={change} cmd={cmd} accept={accept} />
                )}
                {g.phase >= 4 && (
                  <Report
                    g={g}
                    change={change}
                    edit={edit}
                    newCheck={newCheck}
                    setFeedback={setFeedback}
                  />
                )}
                {feedback && (
                  <section role="status" className="notice">
                    <strong>앱의 해설</strong>
                    <pre>{feedback}</pre>
                  </section>
                )}
                <footer>
                  <button
                    className={g.phase === 5 ? 'primary' : ''}
                    disabled={conflict || (!dirty && version > 0)}
                    onClick={() => save()}
                  >
                    실습 기록 저장
                  </button>
                  <small>
                    {dirty ? '저장 전' : version ? '저장한 실습' : '새 실습'}
                  </small>
                </footer>
                {conflict && (
                  <section className="notice">
                    <p>{ui.conflict}</p>
                    <button onClick={() => load(id)}>최신본 열기</button>{' '}
                    <button onClick={() => save(true)}>
                      별도 실습으로 저장
                    </button>
                  </section>
                )}
                {noteBox}
              </>
            )}
          </fieldset>
        </article>
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
