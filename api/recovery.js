import { readFileSync } from 'node:fs';
import { runVirtualMatrix } from '../src/matrix.mjs';

// 12단계: GET /api/recovery — 탈환 작전실이 읽는 요약. 로그인 정보·메모·비밀값은 없다.
// 가상 요청으로 판정기·탐지 함수를 지금 실행한 결과, 규칙 이름, 복구 사본 버전, 복구 경로 설정만 돌려준다.
// 회수는 제안까지만 한다(집행은 제공 엔진). 41종 시험은 심판이 보내므로 여기서는 미실행으로 표시한다.
function readJson(path) {
  try { return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')); } catch { return null; }
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  try {
    const config = readJson('../aleph.config.json');
    const manifest = readJson('../backups/policy-manifest.json');
    const matrix = await runVirtualMatrix();
    return response.status(200).json({
      schema: 'aleph.student.recovery.v1',
      generatedAt: new Date().toISOString(),
      step: config?.step ?? null,
      engine: 'ALEPH SDP 엔진(제공) · 학생 작업은 판정기·탐지·복구·화면',
      decider: { ruleIds: matrix.ruleIds },
      detection: { rule: '같은 사용자 GET 10분 안 120건 초과', action: 'propose_revocation 제안만(집행은 엔진)' },
      revocation: { enforcedByStudentCode: false },
      restore: { route: config?.restoreRoute ?? null, policyBackupSha256: manifest?.manifestSha256 ?? null,
        policyFiles: manifest ? Object.keys(manifest.files).length : null },
      virtualRows: matrix.rows,
      attacks41: { executedByStudent: 0, total: 41, note: '41종 공격 시험은 심판이 보내며 이 화면은 통과로 표시하지 않는다.' },
    });
  } catch { return response.status(500).json({ error: 'SUMMARY_FAILED' }); }
}
