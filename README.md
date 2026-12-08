# 통신 확인 명령어 실습

**기존 교재는 `index.html`, 새 SSH 앱은 `실습 시작.cmd`, 종료는 `실습 종료.cmd`를 더블클릭한다.** 새 앱의 기본 모드에는 **Docker Desktop(Linux 컨테이너), Java 21 JDK, Node.js 22.12 이상과 npm 9 이상**이 필요하다. Gradle은 포함된 Wrapper가 준비한다. 기존 교재의 0~3단계는 브라우저만 있으면 열린다.

## Windows에서 시작하기

1. Docker Desktop을 실행하고 엔진이 준비될 때까지 기다린다. JDK 21을 설치하고 `JAVA_HOME`을 JDK 폴더로 지정한다.
2. 탐색기에서 **실습 시작.cmd**를 연다. 첫 실행에 프로젝트 루트의 예제 설정으로 개인 `.env`와 임의의 DB 암호를 만든다. 최초 다운로드에는 인터넷 연결이 필요하다. MySQL, 기록 API, 학습 화면이 모두 준비되면 기본 브라우저가 열린다. 기본 주소는 `http://127.0.0.1:5173`이다.
3. **SSH 실습**에서 실제 출력 또는 모의 예시를 선택한다. 내 PC에서는 PowerShell을 사용하고, 서버 내부 상태는 VMware의 CentOS 콘솔에서 본다. 출력과 근거 줄을 고르고 고객 답변을 작성한다. **실습 기록 저장**은 작성 중에도 사용할 수 있다.
4. **저장한 실습 → 이어서 열기**로 복원한다. 다른 창이 같은 기록을 먼저 수정하면 이 창의 초안을 유지한다. **최신본 열기** 또는 **별도 실습으로 저장**을 선택한다.
5. **실습 종료.cmd**를 연다. 서버를 종료해도 MySQL의 이름 있는 볼륨은 남는다. 기존에 실행 중이던 DB와 다른 앱은 유지한다.

실패 메시지가 나오면 창에 표시된 포트와 실행 위치를 확인한다. 포트 충돌 시 다른 프로그램의 포트를 확인하거나 앱을 종료하고 `.env`에서 해당 포트를 변경한다. MySQL 인증이 실패하면 기존 DB를 처음 생성할 때 사용한 계정·비밀번호를 확인한다. 볼륨이 이미 만들어졌다면 .env의 비밀번호 변경만으로 DB 계정 암호가 바뀌지는 않는다. 앱 서버의 시작 로그는 `.runtime`에 있다.

## MySQL 선택과 설정

| 설정 | 기본값 또는 역할 |
|---|---|
| DB_MODE | `compose`는 프로젝트 MySQL 8.4.8을 사용한다. `external`은 사용자가 준비한 MySQL 8을 사용한다. |
| DB_HOST / DB_PORT | Compose는 `127.0.0.1` / `3307`. 컨테이너의 3306을 로컬 PC에만 공개한다. |
| DB_NAME / DB_USERNAME | 기본값은 `network_learning` / `learning_app`이다. |
| DB_PASSWORD / MYSQL_ROOT_PASSWORD | 앱 계정 암호 / Compose 초기 관리자 암호. 앱은 전용 계정으로 연결한다. external에서는 관리자 암호가 필요 없다. |
| BACKEND_PORT / FRONTEND_PORT | 기본값은 8080 / 5173이다. |

기존 MySQL을 쓰려면 루트에 `.env`를 준비한다. 예를 들어 `DB_MODE=external`, `DB_HOST=127.0.0.1`, `DB_PORT=3306`으로 설정하고 두 앱 포트와 DB 이름·계정·암호도 지정한다. 한 줄에 하나씩 `이름=값`으로 쓰고 값에 셸 따옴표를 덧붙이지 않는다. external 모드에서 시작기는 해당 서비스를 시작하거나 종료하지 않는다.

DB 관리자가 먼저 아래처럼 **이 DB에만** 권한을 부여한다. 계정의 호스트는 실제 백엔드 접속 위치에 맞추고 예시 암호를 교체한다.

```sql
CREATE DATABASE network_learning CHARACTER SET utf8mb4;
CREATE USER 'learning_app'@'localhost' IDENTIFIED BY 'replace-with-your-own-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE ON network_learning.* TO 'learning_app'@'localhost';
```

`scripts/config.ps1`이 .env를 읽는다. 시작기는 Java 프로세스에 DB 접속 설정을 전달하고, Vite에는 화면과 API 포트를 전달한다. Compose는 루트 .env로 초기화 설정을 읽는다. Spring은 application.properties의 환경 변수 참조로 MySQL에 연결한다. 실제 .env·DB·출력·로그는 Git에 올리지 않는다. 출력 샘플을 직접 기록할 때는 `local-output/`을 사용한다.

## 개발 실행

프로젝트 루트의 PowerShell에서 설정을 읽은 다음 DB를 준비한다. 개발자가 직접 기동한 DB는 개발자가 관리한다.

```powershell
. .\scripts\config.ps1
docker compose up -d --wait mysql  # compose 모드
Set-DatabaseEnvironment
Set-Location backend
.\gradlew.bat bootRun
```

별도 PowerShell에서 프론트엔드를 실행한다.

```powershell
. .\scripts\config.ps1
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

React → PracticeController → PracticeService → PracticeRepository → MySQL 순으로 저장한다. 서버는 UUID·버전·수정 시각과 순서가 있는 JSON 스냅샷을 보관한다. 첫 저장은 버전 1이다. 같은 UUID를 수정할 때 행 잠금 안에서 버전을 확인한다. 출력 해석·근거 채점·재검사 결론은 두 앱이 공유하는 기존 브라우저 코드를 사용한다. 설계 시점의 조사와 승인 사항은 [프론트 설계](docs/frontend-design.md)와 [백엔드 설계](docs/backend-design.md)에 있다.

### 테스트

- 루트에서 `node test.js`와 `node --test tests/incidents.test.js`로 기존 교재를 검증한다.
- Docker Desktop을 실행하고 backend에서 `.\gradlew.bat test`를 실행한다. 테스트는 Testcontainers가 새로 만든 MySQL에 연결한다.
- frontend에서 `npm.cmd run build`로 타입과 빌드를 확인한다. 앱을 시작한 뒤 `node tests/conflict.mjs`로 두 창의 충돌을 검사한다.
- frontend에서 `node tests/windows-flow.mjs prepare`를 실행하고 앱을 종료·재시작한 뒤 `node tests/windows-flow.mjs restore`를 실행한다. Edge에서 별도의 샘플 기록을 만들고 복원 후 해당 기록을 삭제한다.

### GHCR 이미지

`main`에 push하면 두 이미지가 GitHub Container Registry에 게시된다. `<전체-SHA>`는 워크플로가 체크아웃해 빌드한 커밋의 40자리 SHA다.

- 프론트엔드 `ghcr.io/jintheog/network-learning-frontend:<전체-SHA>`
- 백엔드 `ghcr.io/jintheog/network-learning-backend:<전체-SHA>`

GitHub의 **Actions → Publish GHCR images**에서 해당 `main` 커밋의 실행을 열어 두 게시 작업이 성공했는지 확인한다. 저장소 사이드바의 **Packages**에서 두 패키지를 열어 버전 목록에 같은 전체 SHA 태그가 있는지 확인한다.

### 기존 H2 기록

기존 `%USERPROFILE%\network-learning\records.mv.db` 파일을 보존한다. MySQL 앱은 이 파일을 읽거나 자동 이전하지 않는다. 이전이 필요하면 이전 앱을 종료한 뒤 파일을 복사해 백업하고 사본에서 id·version·modified·progress를 내보낸다. 별도 MySQL DB에 가져온 뒤 건수, UUID, 버전, 수정 시각, 한글·줄바꿈·검사 순서를 대조하고 화면에서 열어 본다. 일반 신규 저장 API는 버전 1로 시작하므로 과거 버전을 보존하는 이전에는 별도 가져오기 절차가 필요하다.
