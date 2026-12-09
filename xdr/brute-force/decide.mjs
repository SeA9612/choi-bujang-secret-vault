// 무차별 로그인 판단 모듈. 불러오는 파일 없음, 파일/네트워크 접근 없음, 혼자 계산.
// 아래 PATTERNS 는 patterns.json 을 그대로 옮겨 적은 상수입니다.
const PATTERNS = [
  {
    "name": "같은 주소 로그인 실패 연속",
    "condition": "같은 주소에서 짧은 시간에 로그인 실패가 15건 이상, 성공 없음",
    "evidence": "MITRE ATT&CK T1110 Brute Force: 비밀번호를 반복 대입해 계정 접근을 시도"
  },
  {
    "name": "여러 계정 같은 비밀번호 대입",
    "condition": "한 주소가 서로 다른 계정 5개 이상에 같은 비밀번호를 연속 시도",
    "evidence": "MITRE ATT&CK T1110.003 Password Spraying: 많은 계정에 같은 비밀번호 하나를 시도"
  },
  {
    "name": "비밀번호 변형 대입",
    "condition": "비밀번호를 한 글자씩 바꿔 넣는 실패가 반복",
    "evidence": "MITRE ATT&CK T1110.001 Password Guessing: 비밀번호를 바꿔 가며 추측"
  },
  {
    "name": "소량 실패 후 성공",
    "condition": "로그인 실패가 소수(15건 미만)이고 이후 성공 또는 일상적 오입력",
    "evidence": "MITRE ATT&CK T1110 의 약한 신호: 단독으로는 알림만, 차단 근거 아님"
  }
];

function num(v){const n=parseInt(String(v??'').replace(/[^0-9]/g,''),10);return Number.isFinite(n)?n:0;}
function clamp(x){return Math.max(0,Math.min(1,Math.round(x*100)/100));}
function out(action,confidence,reason){return {action,confidence:clamp(confidence),reason};}
function finish(c,reason){const confidence=clamp(c);return {action:confidence>=0.85?'block':confidence>=0.5?'alert':'record',confidence,reason};}

export function decide(alert) {
  try {
    const a = alert && typeof alert === 'object' ? alert : {};
    const rule = a.rule || {};
    const data = a.data || {};
    const desc = String(rule.description || '');
    const level = num(rule.level);
    const mitre = Array.isArray(rule.mitre) ? rule.mitre.map(String) : [];
    const related = mitre.some((m) => m.startsWith('T1110'));
    if (!related && level < 5) return out('record', 0.05, '정상 이벤트: 공격 패턴과 맞지 않음');

    let count = num(data.count);
    if (!count) { const m = desc.match(/(\d+)\s*(건|번)/); if (m) count = num(m[1]); }
    const listed = String(data.accounts || '').split(',').map((s) => s.trim()).filter(Boolean).length;
    const am = desc.match(/계정\s*(\d+)\s*개/);
    const accounts = Math.max(listed, am ? num(am[1]) : 0);
    const afterSuccess = /(뒤|후)에?\s*성공/.test(desc);
    const noSuccess = /성공(은)?\s*없/.test(desc);
    const spray = /(여러|서로 다른)\s*계정|계정\s*\d+\s*개/.test(desc) && /같은 비밀번호|같은 간격/.test(desc);
    const variant = /한 글자씩/.test(desc);

    if (spray && accounts >= 5) return finish(0.9 + Math.min(0.08, accounts / 400), PATTERNS[1].name);
    if (variant && count >= 15) return finish(0.88 + Math.min(0.08, count / 800), PATTERNS[2].name);
    if (count >= 15 && !(afterSuccess && count < 20)) {
      return finish(0.86 + Math.min(0.1, (count - 15) / 500) + (noSuccess ? 0.02 : 0) + (level >= 10 ? 0.01 : 0), PATTERNS[0].name);
    }
    let c = 0.5 + Math.min(0.15, count * 0.015) + (level >= 8 ? 0.05 : 0);
    if (!related && level < 6) c = 0.3;
    return finish(Math.min(c, 0.75), PATTERNS[3].name);
  } catch {
    return out('record', 0, '판단 오류: 기록만 남김');
  }
}
