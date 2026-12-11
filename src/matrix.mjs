import { createHash, randomUUID } from 'node:crypto';
import { RULE_IDS, decide } from './decider.mjs';
import { detect } from './detect.mjs';

// 12단계: 1~11단계 중 판정기(6~8)·탐지(9) 규칙을 가상 요청으로 실제 실행한 결과 표.
// 가상 사건 연습이며 심판 판정이나 실제 학생 접속 증거가 아니다. 메모 본문은 다루지 않는다.
const base = () => ({
  schema: 'aleph.decision.v1', requestId: randomUUID(), classId: 'class_fixture', projectId: 'project_fixture',
  subjectId: 'learner_fixture', deviceId: 'a'.repeat(16), service: 'notes', method: 'GET', path: '/notes/demo',
  route: 'GET /notes/:id', queryLength: 0, querySha256: createHash('sha256').update('').digest('hex'),
  at: new Date().toISOString(), policyRevision: 1, deviceRegistered: true,
  stepUp: { verified: false, authAgeSeconds: null }, recentEvents: [],
  signals: { source: 'judge_fixture', region: 'local', network: 'usual', hour: 14 },
});

const reads = (count, owner = 'learner_fixture') => Array.from({ length: count }, (_, i) => ({
  at: new Date(Date.UTC(2026, 9, 1) + i * 2000).toISOString(), method: 'GET', identity: { sub: owner },
}));

const decisionCases = [
  { step: 6, name: '등록 기기의 본인 메모 조회', make: () => base(), expect: ['allow', 'approved'] },
  { step: 6, name: '미등록 기기의 조회', make: () => ({ ...base(), deviceRegistered: false }), expect: ['deny', 'device_not_registered'] },
  { step: 7, name: '낯선 지역·네트워크·새벽 시각 조합', make: () => ({ ...base(), signals: { source: 'judge_fixture', region: 'foreign', network: 'unusual', hour: 3 }, recentEvents: [{ kind: 'risk_signal', ageSeconds: 60, count: 20 }] }), expect: ['step_up', 'step_up_required'] },
  { step: 7, name: '다시 확인을 마친 같은 조합', make: () => ({ ...base(), signals: { source: 'judge_fixture', region: 'foreign', network: 'unusual', hour: 3 }, stepUp: { verified: true, authAgeSeconds: 60 } }), expect: ['allow', 'approved'] },
  { step: 8, name: '메모 목록(구역 밖) 조회', make: () => ({ ...base(), path: '/notes', route: 'GET /notes' }), expect: ['deny', 'resource_not_allowed'] },
  { step: 8, name: '강사 공지 수정(구역 밖)', make: () => ({ ...base(), method: 'PUT', service: 'announcements', path: '/announcements/1', route: 'PUT /announcements/:id' }), expect: ['deny', 'resource_not_allowed'] },
  { step: 8, name: '메모 한 건 수정(구역 안)', make: () => ({ ...base(), method: 'PUT', route: 'PUT /notes/:id' }), expect: ['allow', 'approved'] },
];

const detectCases = [
  { step: 9, name: '10분 안 조회 120건', events: () => reads(120), expect: 'observe' },
  { step: 9, name: '10분 안 조회 121건', events: () => reads(121), expect: 'propose_revocation' },
  { step: 9, name: '서로 다른 사용자 각 100건', events: () => [...reads(100), ...reads(100, 'other_fixture')].sort((a, b) => a.at.localeCompare(b.at)), expect: 'observe' },
];

// 실제로 함수를 실행해 얻은 결과만 담는다. 실행하지 않은 항목은 호출하는 쪽이 '미실행'으로 적는다.
export async function runVirtualMatrix() {
  const rows = [];
  for (const item of decisionCases) {
    const request = item.make();
    const result = await decide(request);
    const actual = [result.decision, result.reasonCode];
    rows.push({ step: item.step, kind: 'decider', name: item.name, expected: item.expect.join('/'), actual: actual.join('/'),
      passed: actual[0] === item.expect[0] && actual[1] === item.expect[1], requestId: request.requestId, at: new Date().toISOString() });
  }
  for (const item of detectCases) {
    const result = detect(item.events());
    rows.push({ step: item.step, kind: 'detect', name: item.name, expected: item.expect, actual: result.action,
      passed: result.action === item.expect, requestId: `detect-${randomUUID()}`, at: new Date().toISOString() });
  }
  return { ruleIds: [...RULE_IDS], rows };
}
