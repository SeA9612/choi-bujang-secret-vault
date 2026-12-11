// 9단계: 같은 사용자의 GET이 어느 10분 구간에서든 120건을 넘으면 회수를 제안합니다.
// 사건 모양은 docs/DETECT_EVENTS.md 그대로입니다. 사건 하나는 { at, method, identity: { sub } } 입니다.
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 120;

export function detect(events) {
  if (!Array.isArray(events)) throw new TypeError('invalid_detection_events');
  const bySub = new Map();
  for (const event of events) {
    if (!event || typeof event !== 'object' || String(event.method).toUpperCase() !== 'GET') continue;
    const sub = event.identity?.sub;
    const time = Date.parse(event.at);
    if (typeof sub !== 'string' || !sub || !Number.isFinite(time)) continue;
    if (!bySub.has(sub)) bySub.set(sub, []);
    bySub.get(sub).push(time);
  }
  for (const [sub, times] of bySub) {
    times.sort((a, b) => a - b);
    let start = 0;
    for (let end = 0; end < times.length; end++) {
      while (times[end] - times[start] >= WINDOW_MS) start++;
      if (end - start + 1 > LIMIT) return { action: 'propose_revocation', reasonCode: 'burst_read', subject: sub };
    }
  }
  return { action: 'observe' };
}
