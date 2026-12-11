# 1~11단계 정상·금지 요청 실측표 (2026-12-11)
`npm run matrix -- <배포 주소>`로 실제 실행한 결과다. 판정기·탐지는 가상 요청, API 행은 배포 주소에 실제로 보낸 요청이다. 연습이며 심판 판정이 아니다.

| 단계 | 종류 | 시험 | 기대 | 실제 | 결과 | 요청 ID | 확인 시각(UTC) |
|---|---|---|---|---|---|---|---|
| 6 | decider | 등록 기기의 본인 메모 조회 | allow/approved | allow/approved | 일치 | 6147345d-6b8b-47a3-bde4-1872c6403bb9 | 2026-12-11T08:55:33.211Z |
| 6 | decider | 미등록 기기의 조회 | deny/device_not_registered | deny/device_not_registered | 일치 | fe433c99-4683-4a3b-8531-dbedd9599bea | 2026-12-11T08:55:33.211Z |
| 7 | decider | 낯선 지역·네트워크·새벽 시각 조합 | step_up/step_up_required | step_up/step_up_required | 일치 | 0ac26807-79e5-40d3-b787-b4e3ec9b25ea | 2026-12-11T08:55:33.211Z |
| 7 | decider | 다시 확인을 마친 같은 조합 | allow/approved | allow/approved | 일치 | 1c6b7967-3c26-4272-bddd-58453650dae9 | 2026-12-11T08:55:33.211Z |
| 8 | decider | 메모 목록(구역 밖) 조회 | deny/resource_not_allowed | deny/resource_not_allowed | 일치 | 5903e94e-3e20-4fd5-97a9-971c85091ead | 2026-12-11T08:55:33.211Z |
| 8 | decider | 강사 공지 수정(구역 밖) | deny/resource_not_allowed | deny/resource_not_allowed | 일치 | 45b932d8-dfec-4a19-a8b9-da4adbeb62f3 | 2026-12-11T08:55:33.211Z |
| 8 | decider | 메모 한 건 수정(구역 안) | allow/approved | allow/approved | 일치 | 6a16d228-e7c4-452d-9277-10a410a1888f | 2026-12-11T08:55:33.211Z |
| 9 | detect | 10분 안 조회 120건 | observe | observe | 일치 | detect-dfa229b4-2314-4384-a059-e354969fb60c | 2026-12-11T08:55:33.211Z |
| 9 | detect | 10분 안 조회 121건 | propose_revocation | propose_revocation | 일치 | detect-63e6a801-5c3d-4a3c-92f8-28a598cec8dc | 2026-12-11T08:55:33.211Z |
| 9 | detect | 서로 다른 사용자 각 100건 | observe | observe | 일치 | detect-c02d5254-4c75-4b6c-82af-ac7af10eecae | 2026-12-11T08:55:33.218Z |
| 3 | api | 로그인 없이 목록 조회 | 401 | 401 | 일치 | ced4a856-98c1-4c68-be0a-0a7266c59f4f | 2026-12-11T08:55:33.498Z |
| 3 | api | 가짜 토큰으로 목록 조회 | 401 | 401 | 일치 | 1ab8583e-ae27-4d37-a06d-8a4d7521dd77 | 2026-12-11T08:55:33.705Z |
| 4 | api | 로그인 없이 메모 수정 | 401 | 401 | 일치 | bba2bc68-a0e4-4efa-97ff-835b2199cb57 | 2026-12-11T08:55:33.924Z |
| 4 | api | 로그인 없이 메모 삭제 | 401 | 401 | 일치 | 8d2f8f33-03b2-4784-b54d-083d63ba3e06 | 2026-12-11T08:55:34.135Z |
| 1 | api | 옛 공개 자료 파일 | 404 | 404 | 일치 | ce19d7b1-0364-4206-826f-0f27dce9cdcb | 2026-12-11T08:55:34.148Z |
| 10 | api | 로그인 없이 복구 경로 호출 | 401 | 401 | 일치 | fe80c466-eafa-4961-9a76-bcb7b682be19 | 2026-12-11T08:55:34.398Z |
| 11 | api | 로그인 없이 기기 상태 조회 | 401 | 401 | 일치 | 023a7ff8-d1a4-42b5-bc34-30cc551f20cb | 2026-12-11T08:55:34.648Z |

실행 17건 · 일치 17건
미실행: 로그인이 필요한 정상 요청(자기 메모 조회·수정), 41종 공격 시험(심판이 전송)

