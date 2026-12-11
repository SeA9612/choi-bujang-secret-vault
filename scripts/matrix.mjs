import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runVirtualMatrix } from '../src/matrix.mjs';

// 12단계: 1~11단계 정상·금지 요청 표. 실제로 보낸 결과만 적는다.
//   npm run matrix                       → 판정기·탐지 가상 요청(로컬 실행)
//   npm run matrix -- https://배포주소    → 위에 더해 배포 주소에 로그인 없이 보내는 금지 요청(1~5·10단계)을 실제로 전송
// 로그인이 필요한 정상 요청(자기 메모 조회·수정)과 41종 시험은 여기서 보내지 않으므로 '미실행'으로 표시한다.
const UUID = '00000000-0000-4000-8000-000000000001';
const probes = [
  { step: 3, name: '로그인 없이 목록 조회', method: 'GET', path: '/api/notes', expect: 401 },
  { step: 3, name: '가짜 토큰으로 목록 조회', method: 'GET', path: '/api/notes', expect: 401, headers: { Authorization: 'Bearer aaaa.bbbb.cccc' } },
  { step: 4, name: '로그인 없이 메모 수정', method: 'PUT', path: `/api/notes/${UUID}`, expect: 401, body: { title: 'x', body: 'x' } },
  { step: 4, name: '로그인 없이 메모 삭제', method: 'DELETE', path: `/api/notes/${UUID}`, expect: 401 },
  { step: 1, name: '옛 공개 자료 파일', method: 'GET', path: '/data.json', expect: 404 },
  { step: 10, name: '로그인 없이 복구 경로 호출', method: 'POST', path: '/api/restore', expect: 401, body: { id: UUID } },
  { step: 11, name: '로그인 없이 기기 상태 조회', method: 'GET', path: '/api/device', expect: 401 },
];

export async function runProbes(app) {
  const rows = [];
  for (const p of probes) {
    const requestId = randomUUID();
    let actual;
    try {
      const init = { method: p.method, headers: { 'X-Request-Id': requestId, ...(p.headers ?? {}) }, redirect: 'manual', signal: AbortSignal.timeout(10000) };
      if (p.body) { init.body = JSON.stringify(p.body); init.headers['Content-Type'] = 'application/json'; }
      actual = (await fetch(new URL(p.path, app), init)).status;
    } catch { actual = '전송 실패'; }
    rows.push({ step: p.step, kind: 'api', name: p.name, expected: String(p.expect), actual: String(actual), passed: actual === p.expect, requestId, at: new Date().toISOString() });
  }
  return rows;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = process.argv[2];
  const { rows } = await runVirtualMatrix();
  const all = [...rows];
  if (app) all.push(...await runProbes(app));
  process.stdout.write('| 단계 | 종류 | 시험 | 기대 | 실제 | 결과 | 요청 ID | 확인 시각(UTC) |\n|---|---|---|---|---|---|---|---|\n');
  for (const r of all) process.stdout.write(`| ${r.step} | ${r.kind} | ${r.name} | ${r.expected} | ${r.actual} | ${r.passed ? '일치' : '불일치'} | ${r.requestId} | ${r.at} |\n`);
  process.stdout.write(`\n실행 ${all.length}건 · 일치 ${all.filter(r => r.passed).length}건\n`);
  process.stdout.write('미실행: 로그인이 필요한 정상 요청(자기 메모 조회·수정), 41종 공격 시험(심판이 전송)\n');
  if (!app) process.stdout.write('미실행: 배포 주소 금지 요청(주소를 인자로 주면 실행)\n');
  if (all.some(r => !r.passed)) process.exitCode = 1;
}
