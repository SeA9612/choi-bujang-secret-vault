// 자료 빼돌리기 판단 모듈. 불러오는 파일 없음, 파일/네트워크 접근 없음, 혼자 계산.
// 아래 PATTERNS 는 patterns.json 을 그대로 옮겨 적은 상수입니다.
const PATTERNS = [
  {
    "name": "처음 보는 목적지로 대용량 전송",
    "condition": "평소 목적지가 아닌 곳으로 수십 MB 이상 또는 수십 건 이상의 자료가 한꺼번에 나감",
    "evidence": "MITRE ATT&CK T1048 Exfiltration Over Alternative Protocol: 비정상 목적지로의 대량 반출"
  },
  {
    "name": "같은 목적지 반복 전송",
    "condition": "같은 목적지로 대용량 전송이 5회 이상 반복되거나 업무 시간 밖에 이어짐",
    "evidence": "MITRE ATT&CK T1041 Exfiltration Over C2 Channel: 명령 통로로 반복 반출"
  },
  {
    "name": "압축 파일 외부 반출",
    "condition": "압축 파일이 처음 보는 주소로 올라가거나 연속·중복 전송됨",
    "evidence": "MITRE ATT&CK T1048: 압축한 자료의 외부 반출"
  },
  {
    "name": "단발 의심 표기",
    "condition": "작은 용량, 실패한 전송, 수업 자료 주소로의 동기화처럼 한 번뿐이고 규모가 작음",
    "evidence": "MITRE ATT&CK T1048/T1041 의 약한 신호: 규모·반복이 없으면 알림까지만"
  }
];
const RELATED = ["T1048","T1041"];

function num(v){const n=parseInt(String(v??'').replace(/[^0-9]/g,''),10);return Number.isFinite(n)?n:0;}
function clamp(x){return Math.max(0,Math.min(1,Math.round(x*100)/100));}
function finish(c,reason){const confidence=clamp(c);return {action:confidence>=0.85?'block':confidence>=0.5?'alert':'record',confidence,reason};}

export function decide(alert) {
  try {
    const a = alert && typeof alert === 'object' ? alert : {};
    const rule = a.rule && typeof a.rule === 'object' ? a.rule : {};
    const data = a.data && typeof a.data === 'object' ? a.data : {};
    const desc = String(rule.description || '');
    const level = num(rule.level);
    const mitre = Array.isArray(rule.mitre) ? rule.mitre.map(String) : [];
    const related = mitre.some((m) => RELATED.some((r) => m.startsWith(r)));
    const count = num(data.count);
  const bytes = num(data.bytes);
  const files = num(data.files);
  let sig = 0;
  if (bytes >= 50000000) sig += 1;
  if (bytes >= 100000000) sig += 1;
  if (files >= 50) sig += 1;
  if (count >= 5) sig += 1;
  if (/처음 보는 (목적지|주소)|업무 시간 밖|수업 시간 밖|외부 주소|연속/.test(desc)) sig += 1;
  const text = desc;
  const benign = /실패|수업 자료 주소|평소 목적지|백업처럼|외부 전송은 아직 없습니다|일부만/.test(desc) && bytes < 50000000;
    const pi = count >= 5 ? 1 : /압축/.test(desc) ? 2 : 0;
    const name = PATTERNS[pi].name;

    // 뚜렷한 공격: 수준이 높고 기법이 맞으며 정상 표지가 없거나, 근거 신호가 여럿 겹침
    if ((level >= 10 && related && !benign) || ((bytes >= 50000000 || files >= 50 || count >= 5) && sig >= 2 && !benign)) {
      return finish(0.86 + Math.min(0.06, sig * 0.015) + (level >= 12 ? 0.02 : 0) + (related ? 0.01 : 0), name);
    }
    // 정상 이벤트: 수준이 낮고 의심 신호가 없음
    if (level < 5 && sig < 2) return finish(0.05, '정상 이벤트: 공격 패턴과 맞지 않음');
    // 애매한 시도: 알림까지만
    return finish(Math.min(0.5 + (related ? 0.05 : 0) + (level >= 7 ? 0.05 : 0) + Math.min(0.1, sig * 0.03), 0.75), PATTERNS[3].name);
  } catch {
    return finish(0, '판단 오류: 기록만 남김');
  }
}
