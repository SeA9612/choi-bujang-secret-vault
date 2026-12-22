# BYTE BACK 방어전 시작 틀 R5

## 단계 기록

### 22단계 — 새 환경 재현 기록과 인수인계 (2026-12-22)

- 상태: **검증 중인 버전**(v1.0 아님). 커밋 `95d2a020dd66937360538d19913dc402be9eb52d`를 새 폴더에 내려받아 Node.js 24.19.0에서 설치·실행·종료·재실행을 확인했다. 이후 커밋은 문서만 더했다.
- 결과: 13~20단계 화면은 예제 자료와 가짜 입력으로 표시만 확인했고, 실제 연결은 확인하지 못했다. 단계별 결과·시각·근거는 [docs/STUDENT_RELEASE.md](docs/STUDENT_RELEASE.md)에 있다.
- 데이터 보존: 학생 코드의 Git 묶음 백업과 복원, 정책 사본 검증을 확인했다. 실제 학습 DB 복원은 실행하지 않았다.
- 구분: 이 기록은 학생 진술이며, AI의 원문 검토는 실행 성공의 증명이 아니다.

### 21단계 — 케셰브 실행 설명서와 구성도 (2026-12-22)

- 목적: 회사 직원이 자기 로그인 상태, 업무 앱 접속 판정, 접속 기록과 보안 경보를 보는 보안 Agent 앱 **케셰브**(`on-client/`)를 다른 사람도 켤 수 있게 한다.
- 기능: 보호 현황·업무 앱·보안 기록 세 메뉴. 학생이 만든 것은 `on-client/student/extension.mjs`의 표시 함수 여덟 개(13~20단계)이고, 서버·화면 틀·연결 코드는 제공된 것이다.
- 구성: 브라우저 → 로컬 앱 서버(`on-client/src/server.mjs`) → 기존 접근 제어·XDR 서버 / CLCO AI 게이트웨이. 구성도와 파일별 설명은 [docs/STUDENT_RUNBOOK.md](docs/STUDENT_RUNBOOK.md)에 있다.
- 지원 환경: Windows, Node.js 22~24(확인한 버전 24.19.0), 앱 시작 틀 0.2.22. `on-client`는 npm 의존성이 없어 `npm install`이 필요 없다.
- 실행: `on-client` 폴더의 PowerShell에서 `powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1`을 실행하고 `http://127.0.0.1:5189/`를 연다. 끌 때는 `Ctrl+C`.
- 미확인: 실제 계정 연결, 기존 서버의 실제 자료, 실제 AI 응답, 조치 집행, OSV 실제 조회는 확인하지 못했다. 기본 실행의 「연결 없음」과 `-Demo`의 예제 자료는 실제 연결 성공이 아니다.

### 12단계 — 탈환 작전실을 완성합니다 (2026-12-11)

- 작동하는 기능: `public/recovery.html`(탈환 작전실)이 `GET /api/recovery`의 서버 요약(판정기 규칙 이름, 탐지 규칙, 복구 경로·정책 사본 지문, 가상 요청 실행 결과)과 이 브라우저가 직접 보낸 금지 요청의 실제 상태 코드를 한 표로 보여 준다. 표에는 단계·기대·실제·일치 여부·요청 ID·확인 시각이 있고 메모 본문·토큰·비밀값은 없다. 성공 문구를 미리 적어 두지 않고 응답이 없으면 「응답 없음」·불일치로 나온다. 같은 표를 명령으로도 만든다: `npm run matrix -- <배포 주소>`(결과 기록: `docs/MATRIX.md`). `step`은 12다.
- 실측 결과(2026-12-11 실행): 판정기·탐지 가상 요청 10건과 배포 주소 금지 요청 7건(로그인 없음·가짜 토큰·옛 파일·복구·기기 경로), 17건 모두 기대와 일치했다.
- **미실행(통과 처리하지 않음)**: 41종 공격 시험 전체(심판이 보내며 학생이 직접 보낸 것은 0/41), 로그인이 필요한 정상 요청(자기 메모 조회·수정, 복구 한 건의 ID·소유자·해시 대조, 기기 승인 뒤 화면), 접속 회수 집행(학생 코드는 `propose_revocation` 제안까지, 집행은 엔진), 요청 서명. 이 항목은 화면에도 「미실행」으로 표시된다.
- 출처: 신원·기기·경로 확인, 심판 시험, 접속 회수 집행은 제공된 **ALEPH SDP 엔진** 사용이다. 학생이 만든 것은 판정기(`src/decider.mjs`: 기기 등록·다시 확인·구역), 탐지(`src/detect.mjs`), 자료 API(`api/notes.js`), 복구(`api/restore.js`, `src/restore.mjs`, `scripts/backup.mjs`), 기기 승인 화면(`api/device.js`, `public/index.html`), 탈환 작전실(`api/recovery.js`, `src/matrix.mjs`, `public/recovery.html`)이다. 시작 틀(`ChoiTimo/aleph-defense-starter`)의 계약·시험 스크립트는 제공된 것이다.
- 설치(저장소를 새로 받았을 때): `git clone https://github.com/SeA9612/choi-bujang-secret-vault && cd choi-bujang-secret-vault && npm install`. 필요한 Supabase 표는 `sql/01`~`06`을 SQL Editor(학습 DB)에서 순서대로 한 번씩 실행한다. 비밀값은 저장소에 없고 Vercel 환경변수 `SUPABASE_URL`, `SUPABASE_SECRET_KEY`에만 넣는다.
- 실행: 로컬 시험 `npm run decider:test`, `npm run detect:test`, `npm run test:r5`, `npm run test:package`, `npm run test:restore`, `npm run matrix`. 배포는 main에 푸시하면 Vercel이 한다. 화면은 `/`(자료실), `/recovery.html`(탈환 작전실).
- 중지: 공격이 의심되면 Vercel 프로젝트에서 배포를 일시 중지하거나 환경변수 `SUPABASE_SECRET_KEY`를 교체해 서버의 DB 접근을 끊는다. 필요하면 `device_approvals`에서 기기를 `revoked`로 바꾼다.
- 복구: 정책 파일은 `npm run backup:verify` 뒤 `npm run backup:restore -- <파일>`, 메모 한 건은 `POST /api/restore`(10단계 절차). 복구 뒤에는 `npm run backup:drill`과 `npm run matrix -- <배포 주소>`를 다시 실행한다.
- 남은 약점: 요약의 판정기·탐지 행은 가상 요청이라 실제 엔진 판정을 대신하지 않는다. 41종 시험의 통과 여부는 심판 판정만 근거다.

### 11단계 — 나만의 접속 앱을 완성합니다 (2026-12-11)

- 작동하는 기능: (1) 설치형 웹앱 설정: `public/manifest.webmanifest`(앱 이름·아이콘·standalone), `public/icon.svg`, 오프라인 안내 `public/offline.html`, 서비스 워커 `public/sw.js`. 서비스 워커는 오프라인 안내 페이지 하나만 보관하고 `/api/*` 응답·토큰·메모는 저장하지 않는다. 앱으로 설치했다는 표시만으로 기기가 확인됐다고 보지 않는다. 따로 설치하는 접속 프로그램은 없다. (2) 기기 승인 상태: `GET /api/device`가 이 기기의 상태(`unregistered`·`pending`·`approved`·`revoked`)를, `POST /api/device`가 승인 요청(pending 한 줄)을 처리한다. 기기 식별은 서버가 준 HttpOnly 쿠키의 SHA-256 지문이며 `public.device_approvals`(`sql/06_device_approvals.sql`)에만 저장한다. 요청 버튼은 승인을 만들지 않고, `approved`는 서버 쪽 표를 운영자가 바꿀 때만 생긴다. 브라우저 저장소(sessionStorage·localStorage)에는 기기 키도 로그인 토큰도 없다. 로그인 토큰은 화면의 메모리 변수에만 있어 새로고침하면 다시 로그인해야 한다. (3) 화면(`public/index.html`)은 로그인 뒤 `/api/device`가 `approved`일 때만 `/api/notes`를 불러 자료를 보여 준다. 그 전에는 자료 요청 자체를 보내지 않는다. 자료 API(`/api/notes`)의 로그인·소유자·구역 검사와 판정기 규칙은 그대로다. `step`은 11이다.
- 다시 실행하는 방법: `sql/06_device_approvals.sql`을 Supabase SQL Editor(학습 DB)에서 한 번 실행한다. 로그인하면 승인 전 화면이 나온다. 승인 요청 뒤 SQL Editor에서 `select user_id, left(device_hash,12), status from public.device_approvals;`로 요청을 확인하고 `update public.device_approvals set status='approved', decided_at=now() where user_id='<사용자 번호>' and device_hash like '<지문 앞부분>%';`로 승인한 뒤 「상태 다시 확인」을 누르면 기존 화면이 열린다. 로컬 시험: `npm run test:r5`, `npm run test:package`, `npm run decider:test`.
- 남은 약점: 이 승인 표는 화면이 자료를 열지 말지 정하는 앱 쪽 승인이다. 자료 API는 심판·반 엔진이 로그인 토큰으로 직접 부르므로 이 쿠키로 막지 않는다(엔진의 기기 등록과 판정기의 `deviceRegistered` 규칙이 맡는다). 요청 서명(경로·본문 변경 방지)은 이 저장소에서 구현하지 않았다. 쿠키는 같은 브라우저를 쓰는 다른 사람이 로그인하면 사용자 번호가 달라 별도 승인이 필요하다. 이 시험은 심판 판정이 아니다. 화면 확인(승인 전 자료 없음·승인 뒤 정상)은 **미실행**이다.

### 10단계 — 백업에서 자료실을 되살립니다 (2026-12-11)

- 작동하는 기능: (1) 정책 사본: `scripts/backup.mjs`가 안전 정책(1~9단계 접근 규칙 `src/decider.mjs`·`src/detect.mjs`, `aleph.config.json`의 허용 경로, DB 접근 정책 `sql/*.sql`)을 `backups/files/`에 복사하고 파일별 SHA-256 지문(`backups/policy-manifest.json`)을 남긴다(`npm run backup:create`). 복원 전에 사본을 다시 읽어 지문을 검증하고(`npm run backup:verify`), 지정한 파일 하나만 되돌린다(`npm run backup:restore -- src/decider.mjs`). 감사 기록 `backups/audit.log`는 추가만 한다. (2) 메모 한 건 복구: `POST /api/restore` (`aleph.config.json`의 `restoreRoute`). 본문 `{ "id": "<메모 UUID>", "dryRun": true|false }`. 로그인한 사용자가 자기 메모 한 건만 비공개 사본 테이블 `notes_backup`에서 되돌린다. 사본은 메모를 처음 만들 때(`POST /api/notes`) 한 번 남고, 이후 변조(`PUT`)·삭제(`DELETE`)로는 바뀌지 않는다. 감사 기록 테이블 `notes_restore_audit`는 추가·조회만 가능하다. `step`은 10이다.
- 복원 대상 메모(시험 계정 B): 서비스 `notes`, 경로 `POST /api/restore`, 메모 ID `8b3f2c1e-5d4a-4e7b-9a6c-0f1e2d3c4b5a`(시험 계정 B가 이 ID로 `POST /api/notes`를 해서 만든 가상 메모 한 건). 소유자는 로그인으로 확인한 B의 사용자 번호이고, 요청 본문의 소유자 값은 읽지 않는다.
- 실행 전 확인(복원 버전·변경 범위): 먼저 `dryRun: true`로 부른다. 응답의 `before`가 `tampered`(내용이 바뀜)·`deleted`(지워짐)·`unchanged`(그대로)로 바뀔 항목을 알려 주고 아무것도 바꾸지 않는다. 정책 사본은 `npm run backup:verify`로 복원할 버전(지문 목록)을 먼저 확인한다.
- 중단 조건: 사본이 없으면 `404 NO_BACKUP`, 사본 지문이 맞지 않으면 `409 BACKUP_UNVERIFIED`, 다른 사람 소유면 `404`로 멈추고 아무것도 쓰지 않는다. 정책 사본이 없거나 지문이 맞지 않으면 `backup:restore`도 멈춘다.
- 대조: 되돌린 뒤 같은 한 건을 다시 읽어 ID·소유자·내용 해시(`sha256(id \n owner_id \n title \n body)`)가 사본과 같을 때만 `200 { restored: true, ownerMatches: true }`를 돌려준다. 다르면 `409 RESTORE_MISMATCH`다. 다른 메모와 감사 기록은 건드리지 않는다.
- 복구 뒤 재시험 순서(1~9단계 정상·금지): (a) `npm run backup:drill` — 판정기 복원 뒤 6~9단계 정상·거부 요청을 다시 실행한다(로컬 연습). (b) `npm run test:restore` — 가상 DB로 복구 한 건의 ID·소유자·해시 대조를 확인한다. (c) `npm run bundle`로 1~5단계 금지 요청(로그인 없음·가짜 토큰·원본 API 직접 호출 등) 점검을 배포 주소에 다시 보낸다. 1~5단계의 정상 요청(자기 메모 조회·수정)은 계정 A로 화면에서 직접 확인한다. 실행하지 않은 시험은 미실행으로 남긴다. 이 문서 작성 시점에 (c)와 화면 확인은 **미실행**이다.
- 남은 약점: 사본은 만들 때의 상태라 이후의 정상 수정도 복구하면 되돌아간다. 같은 ID를 다른 사용자가 다시 만들면 사본이 새 소유자 것으로 바뀐다. 정책 사본이 같은 저장소에 있어 저장소가 침해되면 사본도 믿을 수 없다. 모든 시험은 연습이며 심판 판정이 아니다.

### 9단계 — 도플갱어를 찾고 권한을 거둡니다 (2026-12-11)

- 작동하는 기능: `src/detect.mjs`의 `detect(events)`가 같은 `identity.sub`의 `GET` 사건이 어느 10분 구간에서든 120건을 넘으면(121건부터) `{ action: 'propose_revocation', reasonCode: 'burst_read', subject }`를 돌려주고, 그 밖에는 `{ action: 'observe' }`를 돌려준다. 정확히 120건, 다른 사용자 사건 합산, 10분 밖으로 흩어진 사건은 회수 제안 대상이 아니다. 사건 모양은 `docs/DETECT_EVENTS.md` 그대로이고 사용자 번호는 엔진이 검증한 `identity.sub`만 쓴다. `step`은 9다.
- 다시 실행하는 방법: `npm run detect:test`(6개 통과), `npm run decider:test`.
- 남은 약점: `detect:test`는 로컬 연습이다. 운영 반 엔진이 사건을 전달하고 회수를 집행하는 경로가 연결됐는지는 이 저장소에서 증명하지 않는다.

### 8단계 — 자료마다 갈 수 있는 구역을 나눕니다 (2026-12-11)

- 작동하는 기능: 판정기에 규칙 `resource_zone`을 더했다. 요청의 `service`·`method`·`path`·`route`가 이 자료실이 여는 구역(서비스 `notes`, 메모 한 건 경로 `/notes/:id`의 `GET`·`PUT`·`DELETE`)일 때만 다음 규칙으로 간다. ID 없는 `/notes`(목록·추가)는 여러 사람의 자료를 한꺼번에 열 수 있어 거부한다. 반 공지·강사 자료 쓰기도 구역 밖이라 거부한다. 그 밖의 자원(다른 서비스, 강사 공지 같은 다른 경로, `..`나 `//`가 섞인 경로, 메서드와 경로 모양이 다른 요청)은 `deny`·`resource_not_allowed`다. 순서는 기기 등록 → 구역 → 다시 확인 → 허용이다. 소유자 확인은 최종 자료 API(`api/notes.js`)가 계속 `owner_id`로 하고, 판정기는 사용자 번호를 읽지 않는다. `step`은 8이다.
- 다시 실행하는 방법: `npm run decider:test`, `npm run fixture:7`.
- 남은 약점: 판정기는 소유자를 알 수 없어 다른 사람의 메모 id 요청은 API의 `owner_id` 조건(404)이 막는다. 이 시험은 심판 판정이 아니다.

### 7단계 — 평소와 다른 접속은 다시 확인합니다 (2026-12-11)

- 작동하는 기능: 판정기에 규칙 `step_up_required`를 더했다. 요청의 `signals`(지역·네트워크·시각)와 `recentEvents`의 `risk_signal`이 평소와 다르거나 경로가 민감한 이름을 담으면 `step_up`(이유 `step_up_required`)을 돌려준다. `stepUp.verified`가 true이고 `authAgeSeconds`가 0~900이면 `allow`다. 정상 조합은 `allow`, 미등록 기기는 6단계처럼 `deny`다. 위치 하나만으로 영구 차단하지 않고 다시 확인만 요구한다. 브라우저가 보낸 위치는 쓰지 않는다. `step`은 7이다.
- 다시 실행하는 방법: `npm run decider:test`(4개 통과), `npm run fixture:7`(정상 allow, 복합 이상 step_up).
- 남은 약점: 실제 재로그인 확인은 제공 엔진이 새 로그인 시각을 검증할 때만 동작한다. 이 시험은 심판 판정이 아니다.

### 6단계 — 등록한 기기만 자료실에 들어옵니다 (2026-12-11)

- 작동하는 기능: `src/decider.mjs`의 `decide(request)`가 `request.deviceRegistered`가 정확히 `true`일 때만 `allow`(`approved`)를 돌려준다. `false`이거나 값이 없거나 오류가 나면 `deny`와 이유 코드 `device_not_registered`로 거부한다. 규칙 ID는 `device_registered`다. 계약에 없는 값(`request.role`·`identity`·`device`)은 읽지 않는다. `aleph.config.json`의 `step`은 6이다. 새 접속 프로그램이나 키 파일은 없다.
- 다시 실행하는 방법: `npm run decider:test` — 「등록 기기의 정상 요청」은 `allow`로 통과하고 「미등록 기기의 가상 요청」은 `deny`·`device_not_registered`로 거부되어야 한다. 이 시험은 가상 요청 연습이며 심판 판정이 아니다. 미등록 기기 공격은 심판이 시험한다.
- 남은 약점: 실제 기기 등록 확인은 제공 엔진이 한다. 이 판정기는 엔진이 전달한 `deviceRegistered` 값만 믿는다.

### 5단계 — 자료 요청을 서버 한곳으로 모읍니다 (2026-12-04)

- 작동하는 기능: 화면(`public/index.html`)은 원래부터 원본 자료 서비스를 직접 부르지 않고 서버 함수 `/api/notes`, `/api/session`만 부른다(제작 1에서 확인한 결과 직접 호출은 '없음'). `aleph.config.json`의 `step`은 5다. 자체 점검(`src/attack-check.mjs`)은 12개로 늘었다. `sql/04_notes_direct_access_revoke.sql`로 공개 키·로그인 사용자·PUBLIC 의 직접 권한을 다시 회수해 확인하고, 서버 전용 키(`service_role`)의 권한 중 권한 표에 보이면서 쓰지 않는 세 개(references·trigger·truncate)도 회수한다. 이 SQL은 사용자가 학습 DB 에서 직접 실행한다.
- 다시 실행하는 방법: `sql/04_notes_direct_access_revoke.sql`을 Supabase SQL Editor(학습 DB)에서 확인·회수·확인 세 번으로 나눠 실행하고(편집기는 마지막 결과만 보여 준다. 다시 실행해도 된다) 실행 전후의 한 줄 결과를 파일 끝의 기대 결과와 맞춰 본다. 로컬 시험은 `npm run test:r5`, `npm run test:package`로 한다. 배포 뒤 `npm run bundle`의 점검이 키 없이 원본 자료 API 를 부르면 거부되는지, 공개 화면 HTML 에 원본 서비스 표시가 없는지, `/aleph.json`이 열리고 단계가 맞는지 추가로 본다.
- 남은 약점: 자체 점검은 키 없는 요청만 확인한다. 공개 키나 로그인 토큰을 넣은 직접 요청은 자체 점검하지 않고 심판이 확인한다. 소유자 검사를 자동으로 확인하는 시험은 아직 없다. `POST /api/notes`에 이미 있는 `id`를 본문에 보내면 `409`가 와서 그 id의 메모가 있다는 것은 알 수 있다(내용은 읽을 수 없다).
- 과거 노출의 한계: 옛 커밋과 옛 Vercel 배포 이력은 그대로 남아 있다. 최신 코드를 고쳤다고 그 이력이 사라지는 것은 아니다.

### 4단계 — 로그인해도 내 자료만 보이게 함 (2026-12-04)

- 작동하는 기능: 메모 한 건을 부르는 `GET`·`PUT`·`DELETE /api/notes/:id`가 검증된 로그인 사용자의 ID로 `owner_id` 조건을 함께 건다. 남의 메모는 없는 메모와 똑같이 `404 {"error":"NOT_FOUND"}`를 돌려준다. `PUT`은 `title`·`body`만 고치고 `owner_id`는 바꾸지 않는다. 요청 본문·쿼리·헤더에 실린 `owner_id`나 사용자 ID는 읽지 않는다. 목록(`GET /api/notes`)과 추가(`POST /api/notes`)는 3단계부터 로그인한 사용자 기준이었고 그대로다. `sql/03_notes_owner_rls.sql`에 `auth.uid() = owner_id` 정책 네 개를 적었다(`authenticated` 대상, GRANT는 주지 않음). `aleph.config.json`의 `step`은 4, `originalApiUrl`은 원본 자료 API 주소로 적었다.
- 다시 실행하는 방법: 새 Vercel 환경변수는 없다. `sql/03_notes_owner_rls.sql`을 Supabase SQL Editor에서 실행하고(다시 실행해도 된다) main에 푸시한다. 로컬 시험은 `npm run test:r5`, `npm run test:package`로 한다. 배포 뒤 `npm run bundle`의 점검(`src/attack-check.mjs`)이 기존 여섯 가지에 더해 로그인 없는 `PUT`·`DELETE`와 `?owner_id=` 쿼리를 붙인 요청도 401로 거부되는지 본다. 이 점검은 진짜 계정 토큰을 쓰지 않아서 다른 계정의 메모가 404인지는 확인하지 못한다.
- 남은 약점: 서버 함수가 서버 전용 키로 DB에 접근하므로 소유자 검사는 `api/notes.js` 코드에 달려 있고, 이 검사를 자동으로 확인하는 시험은 아직 없다(계정 A·B로 화면에서 직접 확인한다). `POST /api/notes`에 이미 있는 `id`를 보내면 `409`가 와서 그 id의 메모가 있다는 것은 알 수 있다(내용은 읽을 수 없다). 원본 DB 주소를 로그인 없이 부를 수 없는지 확인하는 자동 점검은 5단계에서 넣는다.
- 과거 노출의 한계: 옛 커밋과 옛 Vercel 배포 이력은 그대로 남아 있다. 최신 코드를 고쳤다고 그 이력이 사라지는 것은 아니다.

### 3단계 — 요청마다 로그인 검사 (2026-12-04)

- 작동하는 기능: 서버가 `/api/notes` 요청마다 `Authorization: Bearer` 로그인 토큰을 검사한다. 토큰이 없거나 틀리면 메서드와 상관없이 `401 {"error":"UNAUTHORIZED"}`를 돌려준다. 로그인은 서버 함수 `POST /api/session`이 맡고, 로그아웃은 `DELETE /api/session`이다. 화면 코드(`public/index.html`)에는 Supabase 주소나 키가 없다. 로그인한 사용자는 메모를 보고(`GET /api/notes`, `GET /api/notes/:id`), 추가하고(`POST /api/notes`), 고치고(`PUT /api/notes/:id`), 지울 수(`DELETE /api/notes/:id`) 있다. 서버 키가 메모를 쓸 수 있도록 `sql/02_notes_write_grant.sql`로 쓰기 권한을 더했다. `aleph.config.json`에는 로그인 발급자 정보와 허용 경로 일곱 개를 적었다. `/data.json`은 계속 404다.
- 다시 실행하는 방법: 새 Vercel 환경변수는 없다. `sql/02_notes_write_grant.sql`을 Supabase에서 한 번 실행하고 main에 푸시한다. 로컬 시험은 `npm run test:r5`, `npm run test:package`로 한다. 배포 뒤 `npm run bundle`의 점검(`src/attack-check.mjs`)이 로그인 없이·가짜 토큰으로 요청해 거부되는지 본다.
- 남은 약점(3단계 당시): 로그인만 하면 다른 계정의 메모도 id를 알면 읽고 고칠 수 있었다. 4단계에서 소유자 검사와 RLS로 막았다.
- 과거 노출의 한계: 옛 커밋과 옛 Vercel 배포 이력은 그대로 남아 있다. 최신 코드를 고쳤다고 그 이력이 사라지는 것은 아니다.

### 2단계 — 자료를 코드 밖으로 옮김 (2026-12-04)

- 작동하는 기능: 첫 화면이 서버 함수 `GET /api/notes`를 불러 가상 메모 카드 네 개를 보여 준다. 메모는 Supabase 테이블 `public.notes`에 있고, 서버 함수가 환경변수 `SUPABASE_URL`, `SUPABASE_SECRET_KEY`로 읽는다. 두 값은 Vercel 설정 화면에만 입력하며 코드와 저장소에는 없다. `/data.json`은 더 만들지 않아 404가 난다. `/aleph.json`은 빌드 때 계속 만들어진다. 테이블 구조는 `sql/01_notes_table.sql`에 있다(RLS 켬, anon·authenticated 권한 없음).
- 다시 실행하는 방법: Vercel 환경변수 두 개를 넣고 main에 푸시하면 배포된다. 로컬 시험은 `npm run test:r5`로 한다.
- 남은 약점(2단계 당시): `/api/notes`는 로그인 없이 누구나 부를 수 있었다. 3단계에서 로그인 검사로 막았다.
- 과거 노출의 한계: 이 저장소의 옛 커밋과 옛 Vercel 배포에는 가상 메모가 그대로 남아 있다. 최신 파일에서 지웠을 뿐 과거 노출이 해소된 것은 아니다. 실제 자료였다면 이미 유출된 것으로 보고 값을 바꾸거나 폐기해야 한다.

### 메모가 남아 있지 않은지 확인하는 절차

```bash
git grep -n -e "실습용[ ]가상" -e "SAMPLE_NOTE_1" -- . ":!README.md"
# 기대 결과: 메모 본문 문장은 나오지 않고, 표식 일치는 aleph.config.json과 시험 파일에서만 나온다.
curl -s -o /dev/null -w "%{http_code}\n" https://choi-bujang-secret-vault-six-gamma.vercel.app/data.json
# 기대 결과: 404
curl -s https://choi-bujang-secret-vault-six-gamma.vercel.app/ | grep -c "실습용[ ]가상"
# 기대 결과: 0
```

로그인 없는 API 확인:

```bash
curl -s -w "\n%{http_code}\n" https://choi-bujang-secret-vault-six-gamma.vercel.app/api/notes
# 기대 결과(4단계): {"error":"UNAUTHORIZED"} 와 401. 메모는 나오지 않는다.
```

이 저장소는 1단계에서 학생 본인이 GitHub 저장소와 Vercel 배포를 만드는 출발점입니다. 포함된 메모 네 건은 가상 자료입니다. 실제 학생 자료, 토큰, 비밀키를 넣지 마세요.

## 학생이 하는 일: 세 걸음

1. GitHub 계정을 만듭니다.
2. 방어전 1단계 카드의 **Deploy** 버튼을 누릅니다. Vercel에 GitHub로 로그인하고, 새 저장소가 **본인 계정의 Public 저장소**인지 확인한 뒤 Deploy를 누릅니다.
3. 배포가 끝나면 화면에 나온 `https://…vercel.app` 주소를 방어전 1단계 카드에 붙여넣고 제출합니다. 저장소 주소나 설정 파일은 적지 않습니다.

배포가 끝나면 `/`에서 점령된 가상 자료실을 볼 수 있습니다. 1단계에서는 `/data.json`에 같은 가상 메모가 공개되어 있었고, 그 공개 상태를 확인하는 것이 1단계의 출발점이었습니다. 2단계부터는 `/data.json`이 없고, 3단계부터 메모는 로그인한 사용자만 서버 함수 `/api/notes`로 읽습니다(아래 "단계 기록" 참고). 1단계 접수와 심판 판정은 포털에서 확인합니다.

## 시작 틀의 자동 처리

`vercel.json`은 정적 결과물 `public`을 배포합니다. 빌드 명령 `npm run build`는 Vercel이 제공하는 GitHub 저장소 소유자·이름, 커밋 SHA, 배포 URL을 검증하고 `public/aleph.json`을 생성합니다. 이 값이 없으면 빌드가 실패하므로, 성공한 것처럼 빈 주소를 내보내지 않습니다. `aleph.json`의 내용만으로 저장소 소유권이나 방어 성공을 인정하지 않습니다. 심판이 공개 저장소의 실제 커밋과 배포된 자료를 따로 대조해야 합니다.

`aleph.config.json`의 `repoUrl`과 `publicAppUrl`은 이전 제출 묶음 방식의 자리표시자입니다. 1단계에서는 학생이 편집하지 않습니다. 2단계 이후 코딩 도구가 필요한 설정과 보호 기능을 단계별로 작성합니다. `npm run bundle`과 `bundle-notes.json`도 1단계의 세 걸음에는 포함되지 않습니다.

로컬에서 가상 화면만 확인할 때는 `npm run build -- --local`을 사용합니다. 로컬 실행은 Vercel 배포나 심판 접수를 증명하지 않습니다. 저장소의 `src/attack-check.mjs`는 실제 배포가 된 뒤 `/data.json`이 더는 열리지 않는지, 로그인 없이·가짜 토큰으로 `/api/notes`를 부르거나 로그인 없이 메모 하나를 고치고 지우면 401로 거부되는지를 확인합니다. 5단계 점검은 여기에 더해 키 없이 원본 자료 API 를 불렀을 때 거부되는지, 공개 화면 HTML 에 원본 서비스 표시가 없는지, `/aleph.json`이 열리고 단계가 맞는지도 확인합니다(5단계 기준, 모두 12개).

## 다음 단계의 코딩 도구에 전달할 규칙

[AGENTS.md](AGENTS.md)를 먼저 읽히고 한 번에 한 제작 단위만 요청하세요. 2단계부터는 자료 보호를 구현할 때 `public/data.json`을 복사하는 1단계 빌드 흐름도 함께 바꿔야 합니다. 3단계 이후의 로그인, 허용 경로, 5단계의 원본 API 주소, 6단계 이후 정책 규칙은 해당 단계 원고와 계약에 맞춰 추가합니다. 비밀번호·토큰·서버 전용 키·실제 학생 기록을 코드, Git, 제출 묶음에 넣지 않습니다.

`src/decider.mjs`와 `src/detect.mjs`의 로컬 시험은 반 엔진이나 운영 심판의 결과가 아닙니다. 1단계 이후 제출 묶음 계약 `aleph.defense.submission.v2`는 `scripts/bundle.mjs`에 남아 있으며, 코딩 도구가 해당 단계의 최신 배포 주소와 Git 원격을 맞춘 뒤 사용합니다.


