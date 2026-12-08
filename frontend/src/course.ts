export type Mode = 'real' | 'example'
export type Place = 'win' | 'vm'
export type Test = 'addr' | 'ping' | 'tcp' | 'ss' | 'ssh'
export interface Params {
  target: string
  port: string
  user: string
}
export interface Reading {
  fact: string
  lines: string[]
  next: string
  uncertain?: boolean
  mismatch?: boolean
}
export interface Attempt extends Reading {
  place: Place
  test: Test
  target: string
  p: Params
  cmd: string
  text: string
  line: string
  whole: boolean
  why: string
}
export interface Progress {
  scenario: 'ssh'
  phase: number
  mode: Mode
  place: Place
  test: Test
  p: Params
  why: string
  text: string
  line: string
  whole: boolean
  records: Attempt[]
  answers: string[]
  editing: number | null
}
interface Course {
  allowed: (id: string, k: Test, p: Place) => boolean
  command: (k: Test, place: Place, p: Params) => string
  guide: (k: Test, place: Place) => string
  sample: (
    id: string,
    k: Test,
    place: Place,
    p: Params,
    variant: number,
  ) => string
  defaults: (id: string, mode: Mode, env: object) => Params
  interpret: (
    id: string,
    k: Test,
    place: Place,
    p: Params,
    text: string,
    whole: boolean,
  ) => Reading
  tests: Record<Test, [string, string]>
  scenarios: { ssh: { symptom: string; tests: Test[] } }
}
declare global {
  interface Window {
    Incidents: Course
    Troubleshooting: {
      evidenceFeedback: (draft: {
        analysis: Reading
        test: Test
        line: string
      }) => string
      conclusion: (id: string, records: Attempt[]) => string
    }
  }
}
export const course = window.Incidents
export const grading = window.Troubleshooting
export const places = {
  win: '내 Windows PC · PowerShell',
  vm: 'CentOS VM · VMware 콘솔',
}
export const sources = { real: '실제 출력', example: '모의 예시' }
export const steps = [
  '고객 문의 읽기',
  '점검 선택',
  '터미널 실행',
  '근거 찾기',
  '고객 답변 작성',
  '기록 저장',
]
export function validProgress(g: Progress) {
  const contextOK = (d: Progress | Attempt) =>
    d &&
    Object.hasOwn(places, d.place) &&
    course.scenarios.ssh.tests.includes(d.test) &&
    d.p &&
    [d.p.target, d.p.port, d.p.user, d.text, d.line, d.why].every(
      (v) => typeof v === 'string',
    ) &&
    typeof d.whole === 'boolean'
  return (
    g?.scenario === 'ssh' &&
    Object.hasOwn(sources, g.mode) &&
    Number.isInteger(g.phase) &&
    g.phase >= 0 &&
    g.phase < steps.length &&
    contextOK(g) &&
    Array.isArray(g.answers) &&
    g.answers.length === 4 &&
    g.answers.every((a) => typeof a === 'string') &&
    Array.isArray(g.records) &&
    g.records.every(
      (r) =>
        contextOK(r) &&
        [r.cmd, r.target, r.fact, r.next].every((v) => typeof v === 'string'),
    ) &&
    (g.editing === null ||
      (Number.isInteger(g.editing) &&
        g.editing >= 0 &&
        g.editing < g.records.length)) &&
    (g.phase < 4 || g.records.length > 0)
  )
}
export function fresh(mode: Mode = 'real'): Progress {
  return {
    scenario: 'ssh',
    phase: 0,
    mode,
    place: 'win',
    test: 'tcp',
    p: course.defaults('ssh', mode, {}),
    why: '',
    text: '',
    line: '',
    whole: false,
    records: [],
    answers: ['', '', '', ''],
    editing: null,
  }
}
