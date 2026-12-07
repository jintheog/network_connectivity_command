import { course, type Params, type Place, type Test } from './course'
// 기존 교재가 제공하는 같은 사건의 예시만 사용한다.
export function sshExample(test: Test, place: Place, params: Params) {
  return course.sample('ssh', test, place, params, 0)
}
