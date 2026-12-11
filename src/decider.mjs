// ALEPH SDP 엔진이 확인한 요청만 받는 학생 판정기입니다.
// 계약(docs/DECIDER_REQUEST.md)에 있는 이름만 읽습니다. 브라우저가 말한 사용자·역할·기기 값은 읽지 않습니다.
// 6단계 device_registered · 7단계 step_up_required
export const RULE_IDS = Object.freeze(['device_registered', 'step_up_required']);

const SENSITIVE_PATH = /(secret|sensitive|private|admin|announce)/iu;

const reply = (request, decision, reasonCode, ruleIds) => ({
  schema: 'aleph.decision.v1', requestId: request?.requestId, decision, reasonCode, ruleIds,
});

// 7단계: 평소와 다른 신호(계약의 signals, recentEvents 값만 사용)
function unusualSignals(request) {
  const flags = [];
  const s = request.signals && typeof request.signals === 'object' ? request.signals : {};
  if (typeof s.region === 'string' && !['local', 'unknown'].includes(s.region)) flags.push('region');
  if (typeof s.network === 'string' && !['usual', 'unknown'].includes(s.network)) flags.push('network');
  if (Number.isInteger(s.hour) && (s.hour < 6 || s.hour >= 23)) flags.push('hour');
  const events = Array.isArray(request.recentEvents) ? request.recentEvents : [];
  if (events.some(e => e && e.kind === 'risk_signal' && Number(e.count) > 0)) flags.push('risk_event');
  return flags;
}

function stepUpDone(request) {
  const s = request.stepUp;
  return Boolean(s && s.verified === true && Number.isFinite(s.authAgeSeconds)
    && s.authAgeSeconds >= 0 && s.authAgeSeconds <= 900);
}

export async function decide(request) {
  try {
    if (!request || typeof request !== 'object') throw new TypeError('bad_request');
    // 6단계: 등록된 기기만. 값이 없거나 true가 아니면 거부
    if (request.deviceRegistered !== true) {
      return reply(request, 'deny', 'device_not_registered', ['device_registered']);
    }
    // 7단계: 이상 신호, 쓰기·민감 경로는 다시 확인(재확인 안 했을 때만)
    const flags = unusualSignals(request);
    const sensitive = SENSITIVE_PATH.test(String(request.path));
    if ((flags.length > 0 || sensitive) && !stepUpDone(request)) {
      return reply(request, 'step_up', 'step_up_required', ['step_up_required']);
    }
    return reply(request, 'allow', 'approved', ['device_registered']);
  } catch {
    return reply(request, 'deny', 'device_not_registered', ['device_registered']);
  }
}

