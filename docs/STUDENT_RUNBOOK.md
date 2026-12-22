# 케셰브 실행 설명서와 구성도 (학생 작성)

이 문서는 13~20단계에서 만든 보안 Agent 앱 **케셰브**를 다른 사람이 새 폴더에서 켜고, 끄고, 문제를 찾을 수 있게 쓴 학생 문서입니다. 제공 문서(`on-client/docs/`)는 고치지 않았습니다.

- 확인한 날: 2026-12-22 (한국 시각)
- 확인한 코드: 커밋 `008ce1166f5e3e913046699c0b735750bca88cda`를 새 폴더에 내려받아 실행했습니다. 이후 커밋은 문서만 더했고 `on-client/`의 코드는 같습니다. 새 환경 재현 결과와 백업·복원은 [STUDENT_RELEASE.md](STUDENT_RELEASE.md)에 있습니다.
- 표기: **확인함**은 위 새 폴더에서 직접 실행해 본 것, **기다림(UNV)**은 아직 확인하지 못한 것입니다.

## 1. 목적과 기능

회사 직원이 자기 로그인 상태, 업무 앱 접속 판정, 접속 기록과 보안 경보를 한 화면에서 보는 앱입니다. 메뉴는 세 개입니다.

| 메뉴 | 보여 주는 것 |
|---|---|
| 보호 현황 | 로그인 사용자·기기·세션, 알림, 연결 점검, AI 연결, 설치 패키지 취약점 조회 |
| 업무 앱 | 앱별 접속 판정(허용·거부·추가 확인·확인 불가)과 이유 |
| 보안 기록 | 접속 기록과 XDR 경보, 걸러 보기와 상세, AI 설명, 조치 상태 |

앱은 판정·탐지를 스스로 하지 않습니다. 기존 서버가 준 결과를 보여 줍니다.

## 2. 지원 환경과 확인한 버전

| 항목 | 기준 | 이번에 확인한 값 |
|---|---|---|
| 운영체제 | Windows | Windows 10.0.26300 |
| Node.js | 실행 도구는 22~24를 허용, `on-client/package.json`의 `engines.node`는 `24.19.0` | v24.19.0 실행됨, v26.15.0은 실행 도구가 거절함 |
| Git | 저장소를 내려받을 때 필요 | 2.56.0.windows.2 |
| 앱 시작 틀 | `on-client/package.json`의 `version` | 0.2.22 |
| 앱의 npm 의존성 | 없음. `on-client`에는 `dependencies`도 lock 파일도 없음 | `npm install` 없이 실행됨 |

- 저장소 최상위의 `package.json`과 `package-lock.json`(lockfileVersion 3, `@supabase/supabase-js` 2.117.2, `jose` 6.2.12)은 1~12단계 자료실용입니다. 케셰브 실행에는 쓰지 않습니다.
- Node.js 22·23, macOS, Linux에서는 실행해 보지 않았습니다.

## 3. 폴더 구조

```text
choi-bujang-secret-vault/        Git 최상위 폴더
├─ README.md                     1~12단계 기록과 21단계 요약
├─ docs/STUDENT_RUNBOOK.md       이 문서
├─ api/ src/ sql/ xdr/ public/   1~12단계 자료실과 XDR
└─ on-client/                    케셰브 앱 폴더 (여기서 실행)
   ├─ package.json               앱 버전과 실행 명령
   ├─ .env.example               비밀 없는 설정 견본
   ├─ tools/start-alekov.ps1     실행 도구
   ├─ src/server.mjs             로컬 앱 서버
   ├─ public/index.html, app.js  제공 화면
   └─ student/extension.mjs      학생이 구현한 표시 함수
```

## 4. 설치와 실행

1. Node.js 24.19.0과 Git을 준비하고 PowerShell 창을 새로 엽니다.
2. 새 폴더에 내려받고 앱 폴더로 이동합니다.

```powershell
git clone https://github.com/SeA9612/choi-bujang-secret-vault
cd choi-bujang-secret-vault\on-client
node --version
```

`v24.19.0`이 나오면 다음으로 갑니다.

3. 학생 코드의 문법을 확인합니다. 오류 없이 끝나면 됩니다.

```powershell
npm run check
```

4. 앱을 켭니다. 반드시 `on-client` 폴더에서 실행합니다.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1
```

5. 창에 아래 문구가 나오면 서버가 켜진 것입니다.

```text
계정 연결 준비가 끝났습니다. 앱에서 확인 번호로 로그인·승인을 진행하세요.
케셰브가 켜졌습니다. 브라우저에서 http://127.0.0.1:5189/ 을 여세요.
서버가 응답한 것만 확인했습니다. AI 연결 상태는 화면에서 따로 확인해 주세요.
```

6. 브라우저에서 `http://127.0.0.1:5189/`를 엽니다. 위쪽에 「연결 없음」이 보이고 메뉴 세 개가 나오면 기본 실행의 정상 화면입니다. 기존 서버에 연결된 상태는 아닙니다.

기본 실행은 Windows 사용자 폴더에 `.aleph-keshev-`로 시작하는 계정 연결용 설정 폴더를 만듭니다. 프로젝트 밖에 있으며 커밋하거나 남에게 보내지 않습니다.

### 실행 방법별 차이

모두 `on-client` 폴더에서 실행합니다.

| 명령 끝에 붙이는 것 | 쓰임 | 확인 결과 |
|---|---|---|
| 없음 | 기본 실행 | 확인함. 「연결 없음」 |
| `-Demo` | 예제 자료로 화면 보기 | 확인함. 「예제 자료(demo) - 실제 연결이 아닙니다」 |
| `-NoNativeHost -Port 5190` | 계정 연결 준비 없이 다른 포트로 켜기 | 확인함. 주소는 `http://127.0.0.1:5190/` |
| `-Background` | 창 없이 켜기 | 권하지 않음. 출력을 파일로 돌려 실행했을 때 서버는 켜졌지만 명령이 끝나지 않았음 |

### 설정값

`on-client/.env.example`은 견본입니다. 실행 도구와 `src/server.mjs`는 `.env` 파일을 자동으로 읽지 않습니다. 포트는 `-Port`로 바꿉니다. AI 주소나 열쇠는 어떤 파일에도 적지 않습니다.

## 5. 종료와 재실행

1. 앱을 켠 PowerShell 창에서 `Ctrl+C`를 누릅니다. `Terminate batch job (Y/N)?`가 나오면 `Y`를 입력합니다.
2. 브라우저에서 「다시 불러오기」를 눌렀을 때 「로컬 서버에 연결할 수 없습니다.」가 나오면 꺼진 것입니다.
3. 다시 켤 때는 같은 폴더에서 4장의 실행 명령을 다시 쓰고 「다시 불러오기」를 누릅니다.

확인함: 중단 신호(Ctrl+C에 해당)를 보낸 뒤 포트가 닫혔고, 꺼진 동안 이전 사용자 정보가 남지 않았으며, `-Demo`로 다시 켠 뒤 같은 예제 자료가 다시 나왔습니다. 실행 뒤 `git status`에 바뀐 파일은 없었습니다.

## 6. 구성도

```mermaid
flowchart LR
  browser["브라우저<br/>on-client/public/index.html, app.js<br/>http://127.0.0.1:5189/"]
  student["학생 표시 함수<br/>on-client/student/extension.mjs"]
  server["로컬 앱 서버<br/>on-client/src/server.mjs"]
  engine["기존 접근 제어·XDR 서버<br/>연결 코드: on-client/src/engine/sdp-host.mjs"]
  gate["CLCO AI 게이트웨이<br/>ai-classroom-gateway-production.up.railway.app"]
  osv["OSV 취약점 정보<br/>api.osv.dev/v1/querybatch"]
  browser -->|"/api 요청"| server
  server -->|"JSON 응답"| browser
  browser -->|"받은 값 전달"| student
  student -->|"화면 요소 반환"| browser
  server -.->|"신원·앱·판정·기록"| engine
  server -.->|"모델 점검·사건 설명"| gate
  server -.->|"승인된 패키지 이름과 버전"| osv
```

실선은 새 폴더에서 동작을 확인한 흐름이고, 점선은 코드에는 있지만 실제 연결을 확인하지 못한 흐름입니다. 같은 내용을 표로 적습니다.

| 상자 | 실제 파일이나 주소 | 하는 일 | 확인 |
|---|---|---|---|
| 브라우저 | `on-client/public/index.html`, `on-client/public/app.js` | 앱 서버에 요청하고 결과를 학생 함수에 넘김 | 확인함 |
| 학생 표시 함수 | `on-client/student/extension.mjs` | 받은 값을 화면 요소로 바꿈. 서버에 직접 요청하지 않음 | 확인함 |
| 로컬 앱 서버 | `on-client/src/server.mjs`, `127.0.0.1:5189` | 내 PC에서만 접속되는 주소로 `/api/...` 응답 | 확인함 |
| 기존 접근 제어·XDR 서버 | `on-client/src/engine/sdp-host.mjs`, `on-client/student/engine-adapter.mjs` | 신원·판정·기록의 원천. 주소는 담당자의 개인 설정에 있어 적지 않음 | 기다림(UNV) |
| AI 게이트웨이 | `on-client/src/ai/connection.mjs`, `https://ai-classroom-gateway-production.up.railway.app` | 모델 점검과 사건 설명. 원본 열쇠는 게이트웨이에만 있음 | 기다림(UNV) |
| 취약점 정보 | `on-client/src/vulnerabilities/osv.mjs`, `https://api.osv.dev/v1/querybatch` | 승인된 공개 패키지의 알려진 취약점 조회 | 기다림(UNV) |

`-Demo`에서는 기존 서버 대신 `on-client/src/engine.mjs`의 `demoEngine()`이 예제 자료를 줍니다.

## 7. 제공 코드와 학생이 만든 부분

기준은 제공 목록 `on-client/.on-starter-manifest.json`입니다. 목록의 75개 파일을 SHA-256으로 대조한 결과, 바뀐 파일은 `on-client/student/extension.mjs` 하나였습니다. Windows의 Git은 내려받을 때 줄바꿈을 CRLF로 바꿀 수 있으므로, 새 폴더에서는 줄바꿈을 LF로 맞춘 뒤 대조해야 같은 결과가 나옵니다.

- **제공**: `on-client/src/`(서버·연결·AI·조치·취약점 조회), `on-client/public/`(화면 틀·버튼·요청), `on-client/tools/`, `on-client/vendor/`, `on-client/docs/`, `on-client/student/engine-adapter.mjs`(고치지 않음)
- **학생 작성**: `on-client/student/extension.mjs`의 표시 함수, 이 문서, `README.md`의 단계 기록

| 단계 | 함수 | 보여 주는 것 |
|---|---|---|
| 13 | `renderIdentity` | 로그인 사용자·현재 기기·세션과 내 기기·세션 목록. 실패하면 이전 값 대신 연결 실패를 표시 |
| 14 | `renderDecision` | 허용·거부·추가 확인·확인 불가 판정과 이유·시각. 요청 실패는 거부 판정과 구분하고 허용으로 보이지 않게 함 |
| 15 | `renderEvents` | 접속 기록과 XDR 경보의 최신순 목록, 세 가지 걸러 보기, 근거·규칙·상태 상세 |
| 16 | `renderStatus` | 알림·기기·세션·연결 점검과 도움정보 복사. 지원하지 않는 조치의 비활성 안내는 `renderEvents`의 상세에 표시 |
| 17 | `renderAiConnection` | AI 연결 점검 결과를 원인별로 구분. 점검 성공을 사건 설명 성공으로 표시하지 않음 |
| 18 | `renderExplanation` | AI 설명이 이 사건의 근거 ID와 맞을 때만 근거·규칙·상태와 함께 표시. 맞지 않으면 내용을 숨기고 이유를 표시 |
| 19 | `renderAction` | 제안·준비·전달·접수·효과 확인·실패를 구분. 효과 관측이 없으면 성공으로 표시하지 않음 |
| 20 | `renderVulnerabilities` | 정확한 설치 버전과 알려진 취약점, 출처·시각. 미조회와 조회 실패를 「없음」으로 표시하지 않음 |

화면과 함수의 연결은 `on-client/public/app.js`의 `STUDENT_SLOTS`에 있고, 학생 파일은 `createStudentView()`로 여덟 함수를 내보냅니다.

## 8. 문제가 생겼을 때

먼저 실행 창의 문구를 보고, 다음으로 화면의 오류 코드를 봅니다. 앱은 자동으로 다시 요청하지 않으므로 원인을 해결한 뒤 버튼을 직접 누릅니다. 작업 폴더를 지우고 새로 만들 필요는 없습니다.

| 화면이나 창의 문구 | 원인 | 확인과 복구 | 확인 |
|---|---|---|---|
| `지금 Node.js 는 v26.15.0 입니다. 앱은 Node.js 22~24 에서 실행합니다.` | 지원하지 않는 Node.js | 24.19.0을 설치하고 새 창에서 `node --version` 확인 | 직접 재현함 |
| `포트 5189 를 다른 프로그램이 쓰고 있습니다.` | 이미 켜 둔 앱이나 다른 프로그램 | 그 프로그램은 그대로 두고 `-Port 5190`으로 켠 뒤 같은 포트의 주소를 엶 | 직접 재현함 |
| `앱 폴더가 아닙니다.` 또는 `시작 틀 폴더가 아닙니다.` | 앱 폴더의 파일이 없거나 다른 폴더의 도구를 실행함 | 저장소의 `on-client` 폴더인지 확인 | 코드로만 확인 |
| `로컬 서버에 연결할 수 없습니다.` (`NETWORK_ERROR`) | 앱이 꺼짐 | 실행 창을 확인하고 다시 켠 뒤 「다시 불러오기」 | 직접 재현함 |
| `기존 서버·에이전트의 연결을 확인할 수 없습니다.` (`ENGINE_NOT_CONNECTED`) | 기존 서버에 연결하지 않은 실행 | 기본 실행에서는 정상. 화면만 보려면 `-Demo` 사용 | 직접 재현함 |
| `AI 연결 점검 실패 - 원인: 권한 준비 중·권한 확인 필요` (`ON_AI_PROVISIONING_PENDING`) | 이 PC에서 앱 전용 열쇠를 확인하지 못함 | 담당자에게 계정 연결과 앱 권한 확인을 요청 | 직접 재현함(`-Demo`) |
| `조회 준비 미완료(not_configured)` (`PROJECT_NOT_CONFIGURED`) | 조회할 프로젝트가 설정되지 않음 | 담당자의 설정을 기다림. 취약점이 없다는 뜻이 아님 | 직접 재현함 |
| `NATIVE_HOST_DISABLED` | 계정 연결 설정 없이 켬 | `npm start`나 `-NoNativeHost`가 아닌 4장의 기본 명령으로 다시 켬 | 제공 안내로만 확인 |
| `요청 실패: ...` (업무 앱) | 판정 요청 자체가 실패함 | 거부 판정도 허용도 아님. 연결 상태를 보고 다시 요청 | 함수에 가짜 입력을 넣어 확인 |
| `AI 설명 실패: ...` (`ON_AI_INVALID_INPUT`, `ON_AI_INVALID_OUTPUT`) | 기록의 근거가 부족하거나 AI 응답이 근거와 맞지 않음 | 설명을 쓰지 않고 보안 기록의 근거를 직접 봄 | 함수에 가짜 입력을 넣어 확인 |
| `결과 불명(unknown)` (조치) | 조치 결과를 확인할 수 없음 | 같은 조치를 다시 실행하지 말고 「원천 결과만 재조회」 사용 | 함수에 가짜 입력을 넣어 확인 |
| `조회 확인 불가(unverifiable)` 또는 `일부 조회 실패(partial)` | 취약점 조회를 끝내지 못함 | 취약점 없음으로 보지 않고 「설치 패키지 조회」를 다시 누름 | 함수에 가짜 입력을 넣어 확인 |

그래도 해결되지 않으면 보호 현황의 「도움정보 불러오기」로 내용을 확인한 뒤 복사해 담당자에게 전달합니다. 더 많은 오류 코드는 제공 문서 `on-client/docs/CONNECTION_TROUBLESHOOT.md`에 있습니다.

## 9. 확인한 범위와 기다림(UNV)

**확인함 (새 폴더, Node.js 24.19.0)**

- 기본 실행, `-Demo`, `-NoNativeHost -Port 5190` 실행과 종료
- 메뉴 세 개와 방향키·Home 키 이동
- 예제 자료의 신원·기기·세션, 허용·거부·추가 확인 판정, 기록 한 건의 상세
- 연결 없음과 앱이 꺼진 상태의 실패 표시, 다시 켠 뒤 회복

예제 자료로 확인한 것은 화면 표시이며 실제 연결 성공이 아닙니다.

**기다림(UNV)**

- 실제 계정 연결과 포털 승인
- 기존 접근 제어·XDR 서버에서 온 실제 신원·판정·기록
- AI 게이트웨이의 실제 모델 응답과 실제 사건 설명
- 실제 조치 준비·집행·효과 관측
- 실제 프로젝트를 대상으로 한 OSV 조회 결과
- Node.js 22·23과 Windows 이외의 환경
