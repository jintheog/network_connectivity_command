import {
  course,
  fresh,
  places,
  sources,
  grading,
  type Progress,
  type Attempt,
  type Place,
  type Test,
  type Mode,
} from './course'
import { lesson } from './ssh-lesson'
import { ui } from './ui'
type Base = { g: Progress; change: (patch: Partial<Progress>) => void }
export function Intro({ g, change }: Base) {
  return (
    <>
      <blockquote>“{course.scenarios.ssh.symptom}”</blockquote>
      <h3>사용할 장비</h3>
      <p>{lesson.equipment}</p>
      <label>
        실습 자료
        <select
          value={g.mode}
          onChange={(e) => change(fresh(e.target.value as Mode))}
        >
          <option value="real">내 터미널에서 얻은 실제 출력</option>
          <option value="example">모의 장애 예시 출력</option>
        </select>
      </label>
      <button className="primary" onClick={() => change({ phase: 1 })}>
        점검 선택으로
      </button>
    </>
  )
}

export function ChooseTest({
  g,
  change,
  mock,
  start,
}: Base & { mock: boolean; start: () => void }) {
  return (
    <>
      <p>{lesson.choose}</p>
      <div className="pair">
        <label>
          실행 위치
          <select
            value={g.place}
            onChange={(e) => change({ place: e.target.value as Place })}
          >
            {Object.entries(places).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          점검 명령
          <select
            value={g.test}
            onChange={(e) => change({ test: e.target.value as Test })}
          >
            {course.scenarios.ssh.tests.map((k) => (
              <option key={k} value={k}>
                {course.tests[k][0]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {(
        [
          ['target', 'VM 주소'],
          ['port', 'TCP 포트'],
          ['user', 'VM 일반 사용자 계정'],
        ] as const
      )
        .filter(([k]) =>
          k === 'target'
            ? !['addr', 'ss'].includes(g.test)
            : k === 'user'
              ? g.test === 'ssh'
              : ['ssh', 'ss', 'tcp'].includes(g.test),
        )
        .map(([k, l]) => (
          <label key={k}>
            {l}
            <input
              readOnly={mock}
              value={g.p[k]}
              onChange={(e) =>
                change({ p: { ...g.p, [k]: e.target.value.trim() } })
              }
            />
          </label>
        ))}
      <label>
        이 검사로 무엇을 알아보려는가?
        <textarea
          value={g.why}
          onChange={(e) => change({ why: e.target.value })}
        />
      </label>
      <button className="primary" onClick={start}>
        실행 안내 보기
      </button>
    </>
  )
}

export function Terminal({
  g,
  change,
  cmd,
  mock,
  setNote,
  read,
}: Base & {
  cmd: string
  mock: boolean
  setNote: (s: string) => void
  read: () => void
}) {
  return (
    <>
      <h3>입력할 명령</h3>
      <p className="location">{places[g.place]}</p>
      <div className="command">
        <code>{cmd}</code>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(cmd)
              setNote(ui.copy)
            } catch {
              setNote(ui.copyManually)
            }
          }}
        >
          복사
        </button>
      </div>
      <p>
        {lesson.openWindow[g.place]}{' '}
        {mock
          ? '모의 사건에서는 아래에 제공한 출력을 읽는다.'
          : '위 명령을 입력하고 Enter를 누른다.'}
      </p>
      <p>{lesson.commandHelp[g.test]}</p>
      <h3>복사할 범위</h3>
      <p dangerouslySetInnerHTML={{ __html: lesson.guide(g.test, g.place) }} />
      <p>오류가 나오면 오류 메시지도 포함해 바로 아래 칸에 붙여 넣는다.</p>
      <label>
        {sources[g.mode]} · 터미널 출력
        <textarea
          className="terminal"
          wrap="off"
          rows={7}
          readOnly={mock}
          value={g.text}
          onChange={(e) => change({ text: e.target.value, line: '' })}
        />
      </label>
      {g.test === 'ss' && (
        <label>
          <input
            type="checkbox"
            checked={g.whole}
            onChange={(e) => change({ whole: e.target.checked })}
          />{' '}
          제목부터 마지막 줄까지 확인했다.
        </label>
      )}
      <button className="primary" onClick={read}>
        출력에서 근거 찾기
      </button>{' '}
      <button onClick={() => change({ phase: 1, editing: null })}>
        점검 선택으로
      </button>
    </>
  )
}

export function Evidence({
  g,
  change,
  cmd,
  accept,
}: Base & { cmd: string; accept: () => void }) {
  return (
    <>
      <p>
        {places[g.place]}에서 실행한 <code>{cmd}</code>의 결과를 읽는다.{' '}
        {lesson.evidence}
      </p>
      <h3>{sources[g.mode]} · 붙여 넣은 출력</h3>
      <div className="lines" role="radiogroup" aria-label="근거 줄">
        {[...new Set(g.text.split(/\r?\n/).filter((l) => l.trim())), '?'].map(
          (l) => (
            <label key={l}>
              <input
                type="radio"
                name="line"
                checked={g.line === l.trim()}
                onChange={() => change({ line: l.trim() })}
              />
              <code>{l === '?' ? '근거 부족' : l}</code>
            </label>
          ),
        )}
      </div>
      <button className="primary" onClick={accept}>
        근거 확인
      </button>{' '}
      <button onClick={() => change({ phase: 2 })}>출력 다시 보기</button>
    </>
  )
}

export function Report({
  g,
  change,
  edit,
  newCheck,
  setFeedback,
}: Base & {
  edit: (r: Attempt, i: number) => void
  newCheck: () => void
  setFeedback: (s: string) => void
}) {
  function downloadReport() {
    const sections = [
      'SSH 접속 점검 기록 · ' + sources[g.mode],
      ...g.records.map((r, i) => [
        (i + 1) + '. ' + places[r.place],
        '안내된 명령  ' + r.cmd,
        '선택한 근거  ' + (r.line === '?' ? '근거 부족' : r.line),
        r.fact,
      ].join('\n')),
      '내 고객 답변',
      ...lesson.questions.map((question, i) => question + '\n' + g.answers[i]),
      '앱의 해설 · 다음 점검\n' + grading.conclusion('ssh', g.records),
    ]
    const file = new Blob(['\uFEFF', sections.join('\n\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = 'SSH-점검-기록-' + sources[g.mode] + '.txt'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <>
      <h3>수집한 근거 · {sources[g.mode]}</h3>
      {g.records.map((r, i) => (
        <section className="attempt" key={i}>
          <strong>
            {i + 1}. {places[r.place]}
          </strong>
          <pre>{r.cmd}</pre>
          <p>{r.fact}</p>
          <pre>{r.line === '?' ? '근거 부족' : r.line}</pre>
          <button onClick={() => edit(r, i)}>이 출력 교체</button>
        </section>
      ))}
      <button onClick={newCheck}>다른 점검 또는 재검사 추가</button>
      {g.phase === 4 ? (
        <>
          <h3>고객에게 전달할 내용</h3>
          <p>{lesson.report}</p>
          {lesson.questions.map((q, i) => (
            <label key={q}>
              {q}
              <textarea
                value={g.answers[i]}
                onChange={(e) =>
                  change({
                    answers: g.answers.map((a, j) =>
                      j === i ? e.target.value : a,
                    ),
                  })
                }
              />
            </label>
          ))}
          <button
            className="primary"
            onClick={() =>
              g.answers.every((a) => a.trim())
                ? change({ phase: 5 })
                : setFeedback('네 항목을 모두 작성한 뒤 비교한다.')
            }
          >
            모범 기록과 비교
          </button>
        </>
      ) : (
        <>
          <h3>내 고객 답변</h3>
          {g.answers.map((a, i) => (
            <p key={i}>{a}</p>
          ))}
          <h3>앱의 해설 · 다음 점검</h3>
          <p>{grading.conclusion('ssh', g.records)}</p>
          <button onClick={() => change({ phase: 4 })}>답변 수정</button>
          <button onClick={downloadReport}>점검 기록 다운로드 (.txt)</button>
        </>
      )}
    </>
  )
}
