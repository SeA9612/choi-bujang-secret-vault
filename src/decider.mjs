// ALEPH SDP 엔진이 확인한 요청만 받는 학생 판정기입니다.
// 계약(docs/DECIDER_REQUEST.md)에 있는 이름만 읽습니다. 브라우저가 말한 사용자·역할·기기 값은 읽지 않습니다.
// 6단계 device_registered
export const RULE_IDS = Object.freeze(['device_registered']);

const reply = (request, decision, reasonCode, ruleIds) => ({
  schema: 'aleph.decision.v1', requestId: request?.requestId, decision, reasonCode, ruleIds,
});

export async function decide(request) {
  try {
    if (!request || typeof request !== 'object') throw new TypeError('bad_request');
    // 6단계: 등록된 기기만. 값이 없거나 true가 아니면 거부
    if (request.deviceRegistered !== true) {
      return reply(request, 'deny', 'device_not_registered', ['device_registered']);
    }
    return reply(request, 'allow', 'approved', ['device_registered']);
  } catch {
    return reply(request, 'deny', 'device_not_registered', ['device_registered']);
  }
}

