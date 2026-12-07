# SSH 실습 기록 백엔드 설계안

**검토용 · feature/fullstack-learning-app 작업 트리 기준.** 저장 단위는 고객 문의 한 건이다. 추천안은 실습 UUID 한 개에 순서가 있는 JSON 스냅샷 한 개를 저장하고, 같은 UUID의 변경만 한 트랜잭션에서 직렬화하는 방식이다. 학습자가 터미널에서 얻은 원문과 작성 중인 답안을 그대로 이어 여는 것이 첫 버전의 목적이다. [프론트엔드 설계안](frontend-design.md)

## 현재 어디까지 구현됐는가

| 확인한 파일 | 작업 트리에 있는 내용 | 승인 후 남은 일 |
|---|---|---|
| 빌드와 진입점 | Java 21, Spring Boot 4.0.2, Gradle 9.3.0 Wrapper가 있다. Web MVC, Data JPA, Connector/J, 테스트용 MySQL Testcontainers 의존성을 선언했다. 이전 JDBC 스타터와 H2 런타임 의존성은 빠졌다. | Windows 한글 경로에서 현재 MySQL 수정본을 처음부터 빌드하고 테스트한다. [build.gradle](../backend/build.gradle) |
| Java 코드 | 이전에는 Controller가 JdbcClient로 SQL을 실행했다. 현재 소스는 learning.practice의 다섯 패키지로 나뉘었고 Controller가 Service를 호출한다. | 아래 계약을 실제 MySQL에서 입증한다. [Controller](../backend/src/main/java/learning/practice/controller/PracticeController.java) · [Service](../backend/src/main/java/learning/practice/service/PracticeService.java) |
| DB 설정과 스키마 | JDBC URL이 MySQL을 가리킨다. schema.sql은 InnoDB, utf8mb4, BINARY(16), BIGINT, DATETIME(6), LONGTEXT를 사용한다. SQL 초기화는 always, Hibernate DDL은 validate다. | 빈 DB에 최초 생성하고 이미 생성한 DB에 다시 연결한다. UUID 변환, 긴 원문과 UTC 시각을 왕복 검증한다. [설정](../backend/src/main/resources/application.properties) · [스키마](../backend/src/main/resources/schema.sql) |
| API 테스트 | 실제 HTTP를 호출하는 테스트가 있으나 데이터소스 재정의가 여전히 H2 메모리 URL이다. H2 단계에서 이 테스트가 통과한 적이 있다. | 격리한 MySQL 연결로 바꾸고 경쟁 요청, 실패, 재시작을 검증한다. 현재 MySQL 구현의 통과 실적은 없다. [PracticeApiTest](../backend/src/test/java/learning/PracticeApiTest.java) |
| React | 실습 UUID와 버전을 보관하고 fetch로 생성·목록·상세·수정·삭제를 호출한다. 저장 요청 중에는 입력을 잠그고 실패하면 작성 상태를 유지한다. | 버전 충돌과 응답 유실의 복구 화면을 구분한다. [React 호출부](../frontend/src/main.tsx) |
| Windows 실행 | 두 CMD는 파일 위치를 기준으로 PowerShell을 연다. 시작 스크립트는 Java·Node·npm 확인, Gradle 빌드, 잠금 파일 기반 npm 설치, API·화면 확인과 브라우저 열기를 수행한다. 종료는 기록해 둔 PID와 생성 시각을 확인한다. | 현재 설정 판독기는 포트 두 개만 허용한다. compose.yaml, DB 모드 선택, 최초 .env 생성, DB 준비 판정, 컨테이너 소유권 처리가 필요하다. [설정 판독기](../scripts/config.ps1) · [실행 스크립트](../scripts/learning.ps1) |

따라서 현재 상태는 **JPA/MySQL 전환 중**이다. 디스크에 남은 H2 파일이나 이전 빌드 산출물은 현재 소스의 DB 검증 결과가 아니다.

## 무엇을 저장하고 무엇을 계산하는가

예를 들어 한 학습자가 같은 Windows PC에서 같은 VM의 TCP 22번을 검사한 뒤 SSH 로그인을 두 번 시도한다. 아래는 계약을 설명하기 위한 가상 예시다.

| records 순서 | 저장하는 관찰 | 고객 기록에서 읽을 사실 |
|---|---|---|
| 0 · TCP | 목적지, 포트, PowerShell 명령과 출력 전체, 선택한 `TcpTestSucceeded : True` 줄 | 해당 PC에서 대상 TCP 포트에 연결했다. 계정 인증은 다음 검사의 질문이다. |
| 1 · SSH | 일반 사용자 계정, 대상, 명령부터 로그인 뒤 VM 프롬프트까지의 원문, 선택한 프롬프트 | 이 계정으로 이 시도에서 로그인했다. |
| 2 · SSH 재검사 | 같은 조건의 새 출력, 비밀번호 프롬프트까지만 붙인 원문, 근거 부족 선택값 `?` | 앞선 성공은 남는다. 최근 시도는 최종 프롬프트 또는 오류를 다시 수집해야 한다. |

- **사건과 초안**. 바깥의 id와 version은 DB 식별자와 저장 충돌 검사용이다. progress에는 scenario, phase(0~5), mode(real/example), 현재 place·test·p(target/port/user)·why·text·line·whole·editing, 순서가 있는 records, 네 고객 답변 answers가 들어간다. 명령 실행 직후 아직 근거를 선택하지 않은 상태도 저장할 수 있다. 실제와 예시는 서로 다른 사건으로 유지한다.
- **확정한 검사**. records에는 해당 시점의 실행 위치, 대상·계정·포트, 검사 종류·이유, 실제 제시한 명령, 원문, 선택한 줄, 전체 수신 표 확인 여부가 들어간다. 새 검사는 뒤에 추가하고 출력 교체는 같은 배열 위치를 갱신한다. 고객 답변을 수정해도 검사 순서를 바꾸지 않는다.
- **해설과 근거**. 현재 형식은 당시 계산한 fact·lines·next·uncertain도 담는다. 첫 버전은 이를 당시의 해설로 보존한다. 출력 교체 시 브라우저가 해당 시도의 해설을 다시 계산하고, 고객 기록의 다음 점검은 현재 검사 목록에서 계산한다. 오답 알림, 요청 진행 표시, 복사 성공 표시는 저장 대상에서 제외한다. Java의 검증 범위는 자료 형태와 저장 정책까지다.
- **형식의 진화**. 향후 progress에 선택적 schemaVersion을 도입하면 없는 값은 초기 형식으로 읽는다. DB의 version은 저장할 때 달라지는 값이므로 형식 버전과 분리한다. 기존 스냅샷에 필드가 없을 때의 기본값은 프론트와 함께 정한다. [현재 타입](../frontend/src/course.ts)

| 선택지 | 이어하기·현재 React 호환 | 다른 시나리오 추가 | 점검 한 건 검색 |
|---|---|---|---|
| 실습 한 행과 JSON 스냅샷 | 한 번에 쓰고 읽는다. 미완성 입력과 검사 순서가 현재 요청과 같은 형태다. | 시나리오별 progress 형식과 판독기를 추가한다. 테이블 변경 부담이 작다. | 현재 LONGTEXT 본문 검색에는 별도 색인이 없다. 목록은 본문 없이 요약 열만 읽는다. |
| practice와 practice_check 분리 | 부모·자식·순번을 한 트랜잭션으로 저장하고 API 응답을 재조립한다. 초안도 별도로 표현해야 한다. | 공통 검사 열을 재사용할 수 있지만 검사별 필드와 순서 변경 규칙이 필요하다. | 특정 포트·명령·출발지별 색인과 통계에 유리하다. |

**스냅샷 유지를 추천한다.** 현재 조회 단위는 실습 전체이고 개별 검사 검색 요구가 없다. DNS·HTTPS·경로 추적이 추가돼도 이 조건은 그대로 적용할 수 있다. 여러 사건에서 특정 포트의 검사만 찾는 기능이 실제 요구가 되면 그때 필요한 검색 열 또는 자식 테이블을 검토한다.

## 저장 요청 한 건의 경로

| 패키지 | 책임과 현재 파일 |
|---|---|
| learning.practice.controller | HTTP 메서드, 경로, 경로 변수, 상태 코드를 처리하고 서비스 결과를 응답한다. [PracticeController](../backend/src/main/java/learning/practice/controller/PracticeController.java) |
| learning.practice.dto | SaveRequest(id, version, progress), PracticeDetail(id, version, progress), PracticeSummary(id, version, modified)를 각각 독립 파일로 유지한다. 목록에는 개인 출력이 들어가지 않는다. [DTO 디렉터리](../backend/src/main/java/learning/practice/dto) |
| learning.practice.service | 요청 ID와 본문 일치, 최초 버전, 시나리오, 단계, records 배열, 직렬화 크기 한도를 확인한다. 생성·수정·삭제 트랜잭션과 충돌 정책을 소유한다. 현재 크기 한도는 직렬화한 Java 문자열 길이 2,000,000이다. 승인 후 mode·필수 입력의 타입·편집 인덱스 범위 등 복원 가능한지 확인하되 빈 초안은 허용한다. [PracticeService](../backend/src/main/java/learning/practice/service/PracticeService.java) |
| learning.practice.repository | JpaRepository로 조회·삭제하며, 본문 없는 목록 조회, 잠금 조회, 기본 키 중복을 처리하는 MySQL INSERT, 연결 확인용 SELECT 1을 제공한다. [PracticeRepository](../backend/src/main/java/learning/practice/repository/PracticeRepository.java) |
| learning.practice.entity | Practice는 DB 열을 매핑한다. Java UUID는 BINARY(16)에 대응하고 수정 시각은 Instant와 UTC DATETIME(6)로 다룬다. Service가 잠금 안에서 revise를 호출하면 본문·버전·시각을 함께 갱신한다. [Practice](../backend/src/main/java/learning/practice/entity/Practice.java) |

**예시**. React가 위 세 검사의 배열과 고객 답변을 같은 UUID, version 0으로 POST한다. Controller가 SaveRequest를 넘기면 Service는 JSON을 검증하고 쓰기 트랜잭션을 시작한 상태에서 Repository의 insertIfAbsent를 호출한다. 최초 삽입 시 버전은 1이다. 같은 기본 키가 있으면 기존 본문을 보존하고 해당 행을 잠가 JSON 값의 동등성을 검사한다. 커밋된 상세 응답을 받은 React는 같은 id를 유지하고 version을 1로 바꾼다. 그 뒤 답변 편집은 PUT이다. 같은 행에 대한 수정·삭제는 PESSIMISTIC_WRITE로 직렬화하고 잠금 안에서 클라이언트 버전을 검사한다. 별도 DAO나 단순 전달용 Service 인터페이스는 필요하지 않다.

## API 계약

아래 표는 **현재 소스가 정의한 계약**이며 MySQL을 사용한 실행 검증은 승인 후 진행한다. progress는 JSON 객체이고 modified는 UTC 시각 문자열이다. [호출부](../frontend/src/main.tsx) · [서버 응답](../backend/src/main/java/learning/practice/controller/PracticeController.java)

| 요청 | 요청 본문 또는 조건 | 성공 응답 | 주요 실패 |
|---|---|---|---|
| GET /api/health | 없음. Repository에서 SELECT 1 실행 | 200, `{"app":"network-learning-ssh"}` | DB 접근 예외는 현재 별도 매핑이 없어 서버 오류다. 기동 판정은 200과 앱 식별값을 모두 요구한다. |
| POST /api/practices | {id, version: 0, progress} | 201, {id, version: 1, progress}. 같은 ID·같은 본문의 재시도는 저장돼 있는 상세와 그 버전을 반환한다. | 400 잘못된 ID·형식·최초 버전, 409 같은 ID의 다른 내용, 413 크기 초과 |
| GET /api/practices | 없음 | 200, [{id, version, modified}]. 최근 수정순, 동률은 ID순. 빈 목록은 []다. | DB 접근 실패 |
| GET /api/practices/{id} | 경로의 UUID | 200, {id, version, progress} | 400 UUID 형식, 404 기록 없음 |
| PUT /api/practices/{id} | {id, version, progress}. ID는 경로와 일치 | 200, 갱신한 상세. 버전 일치 시 1 증가. 이미 같은 내용이 저장된 오래된 요청은 현재 버전 반환 | 400 형식·ID, 404 없음, 409 오래된 버전과 다른 내용, 413 크기 초과 |
| DELETE /api/practices/{id}?version=N | 삭제할 때 목록에서 본 버전 | 204, 본문 없음 | 400 버전 누락·형식, 404 없음, 409 이미 수정된 기록 |

| 저장 상황 | 서버가 보장할 결과 | React의 동작 |
|---|---|---|
| 버튼을 연속으로 두 번 누름 | 첫 저장의 UUID는 한 건만 식별한다. | 진행 중 ref 잠금과 버튼 비활성화를 유지한다. 성공 후 변경하지 않은 상태에서 재클릭하면 저장 완료를 표시하고 추가 PUT을 생략하는 개선을 제안한다. |
| DB 커밋 직후 응답 유실 | 같은 ID·같은 본문으로 POST 또는 PUT을 다시 받으면 현재 상세를 반환하고 중복 행·버전 증가를 막는다. | 타임아웃만으로 UUID를 새로 만들지 않는다. **제안**은 보낸 요청 사본을 유지해 같은 본문으로 먼저 재시도하고, 그 사이 작성한 새 내용은 반환 버전을 기초로 별도 저장하는 것이다. |
| 두 창이 같은 버전에서 서로 다른 답변 저장 | 먼저 커밋한 수정만 성공한다. 뒤의 수정 또는 이전 버전의 삭제는 409다. | 초안·출력·선택 줄을 유지한다. 최신 저장본 확인 후 명시적으로 열거나 현재 초안을 새 실습으로 저장하는 선택을 제안한다. |
| 서버 중지·DB 접속 실패 | 성공 응답을 돌려줄 수 없다. | 같은 창에 초안을 유지하고 재시도를 제공한다. 저장하지 않은 초안의 브라우저 종료 후 복구는 별도 기능이다. |

## MySQL과 Windows 실행 설계

| 구성 | 승인 후 담당할 일 |
|---|---|
| .env.example / .env | 예제에는 DB_MODE, DB_HOST, DB_PORT, DB_NAME, DB_USERNAME, DB_PASSWORD 및 두 앱 포트를 설명한다. 시작 파일은 실제 .env가 없을 때만 템플릿에서 생성한다. Compose 첫 실행용 앱 비밀번호와 관리자 비밀번호는 서로 다르게 로컬에서 생성한다. 기존 .env, 사용자 값과 기존 볼륨의 계정은 보존한다. |
| application.properties | 시작기가 Java 자식 프로세스에 전달한 DB 환경 변수로 URL·전용 사용자·비밀번호를 만든다. Spring Boot가 루트 .env를 자동으로 읽는다는 전제는 두지 않는다. |
| compose.yaml | 기본 모드는 Docker Desktop의 MySQL 8.4 계열이다. 검증한 이미지 버전을 고정하고 호스트의 127.0.0.1:DB_PORT만 컨테이너 3306에 매핑한다. 이름 있는 볼륨에 DB를 둔다. 준비 여부는 전용 계정이 대상 DB에서 실제 쿼리를 실행할 수 있는지로 확인한다. |
| 실습 시작.cmd | Java 21 JDK, Node 22.12 이상, npm 9 이상 및 포트를 확인한다. compose면 Docker 엔진·Compose 확인 → 해당 DB 준비 → API/health 확인 → Vite와 프록시 확인 → 브라우저 순이다. external이면 지정된 DB에 연결한다. 실행 실패 시 이번에 시작한 구성만 정리한다. |
| 실습 종료.cmd | 앱 PID·생성 시각을 확인하고 해당 자식 트리만 종료한다. Compose 프로젝트명·컨테이너 ID·실행 전 상태를 기록해 이 앱이 기동한 컨테이너만 정지한다. 기존 실행 컨테이너, 외부 MySQL 서비스, 이름 있는 볼륨은 유지한다. |
| Vite·Git·로그 | Vite에는 프론트 포트와 API 프록시용 포트만 전달한다. DB 접속값은 React 번들, npm/Vite 자식 환경, 콘솔 메시지에 넣지 않는다. .env, .runtime, 로그, DB 파일, 개인 출력과 빌드 결과는 Git 제외 대상이다. |

**external 모드**는 DB 관리자가 먼저 utf8mb4 데이터베이스와 해당 DB 전용 사용자를 만든 뒤 사용한다. 앱 계정은 root를 쓰지 않는다. 현재 schema.sql 자동 초기화에는 테이블 생성 권한이 필요하다. 외부 관리자가 같은 DDL을 먼저 적용하는 구성을 제공한다면 자동 초기화를 끄고 앱 계정에는 조회·생성·수정·삭제 권한만 준다. 초기 생성 SQL과 엔티티 검증을 기준선으로 삼고, 기존 열을 바꿀 첫 변경부터 번호가 있는 마이그레이션을 백업 사본에서 검증한다. CREATE TABLE IF NOT EXISTS는 기존 열을 변경하지 않는다.

**H2 기록**은 사용자 홈의 `network-learning/records.mv.db` 파일 존재까지 확인했다. 개인 기록의 내용이나 건수는 조사하지 않았다. 연결 설정 변경으로 데이터 이전은 일어나지 않는다. 이전을 원할 때만 기존 앱을 정지해 파일을 백업하고, 사본을 이전 버전의 H2 드라이버로 열어 id·version·modified·progress를 내보낸다. 별도 MySQL DB로 가져와 건수, UUID, 버전, 수정 시각, 한글·줄바꿈과 배열 순서를 대조하고 React에서 열어 본다. 일반 POST는 버전을 1로 시작하므로 버전 보존용 가져오기는 별도 경로로 설계한다. 같은 UUID에 다른 기록이 있으면 충돌을 보고하고 원본을 유지한다.

## 승인 후 구현 순서와 통과 기준

1. **계약 고정**. 위 HTTP 표를 통합 테스트 기대값으로 둔다. 기존 정적 교재 테스트 109개 및 React 빌드를 재실행한다. 루트 index.html은 더블클릭으로 계속 열려야 한다.
2. **JPA/MySQL 검증**. 테스트마다 독립된 MySQL Testcontainers DB를 사용한다. 임시 인스턴스의 동적 URL과 계정을 주입해 학습자의 .env·볼륨에 접속할 경로를 차단한다. 생성 버전 1, 목록, 상세, 수정 버전 2, 삭제 204, 후속 404를 확인한다. 같은 UUID로 동시에 POST하면 한 행이어야 한다. 같은 버전으로 서로 다른 PUT 두 건을 동시에 보내면 200 한 건·409 한 건이고 최종 내용은 성공한 요청과 같아야 한다. 오래된 DELETE 뒤에도 행이 남아야 한다.
3. **자료 보존과 화면**. 한글, 빈 줄, 긴 터미널 한 줄, 실제·예시, 순서가 다른 여러 검사와 작성 중인 초안을 저장한다. 상세 응답과 원래 progress를 값 단위로 비교하고 목록에는 원문이 없는지 확인한다. React에서 DB 중지·응답 유실·409를 각각 재현해 미저장 답안이 살아 있는지 검사한다.
4. **Windows 종단 검증**. 전용 검증용 Compose 프로젝트와 볼륨에서 시작.cmd로 SSH 실습 저장 → 새로고침 후 열기 → 종료.cmd → 앱과 MySQL이 실제 정지했는지 확인 → 재시작 → 같은 UUID·버전·내용 복원 → 삭제를 진행한다. 중복 실행, 포트 충돌, 인증 실패, 외부 DB와 기존 프로세스 보존도 확인한다. 브라우저에 넣은 샘플과 실제 VM 명령 실행 결과는 따로 보고한다.

## 검토할 결정 세 가지

1. **저장 단위**는 UUID 한 건과 순서 있는 JSON 스냅샷을 추천한다. 현재 화면의 초안과 재검사 이력을 한 번에 복원할 수 있다.
2. **충돌 처리**는 현재 행 잠금과 버전 비교를 유지하고, 409에서는 초안을 보존한 채 최신본 열기 또는 별도 저장을 제공하는 안을 추천한다. 두 창에서 쓴 서로 다른 고객 답변을 살릴 수 있다.
3. **기존 H2**는 기본 실행에서 보존하고, 이전은 별도 요청 시 사본으로 검증하는 안을 추천한다. 발견된 파일의 실제 사용 여부와 기록 가치를 사용자가 판단할 수 있다.
