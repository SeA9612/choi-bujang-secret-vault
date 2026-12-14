// 몰래 심은 프로그램(지속성) 판단 모듈. 불러오는 파일 없음, 파일/네트워크 접근 없음, 혼자 계산.
// 아래 PATTERNS 는 patterns.json 을 그대로 옮겨 적은 상수입니다.
const PATTERNS = [
  {
    "name": "임시 폴더 프로그램의 서비스·예약 작업 등록",
    "condition": "서명 없는 서비스나 예약 작업이 임시 폴더(Temp)의 실행 파일을 가리킴",
    "evidence": "MITRE ATT&CK T1543 Create or Modify System Process, T1053 Scheduled Task/Job: 다시 켜도 남도록 심는 지속성 기법"
  },
  {
    "name": "시작 폴더·시작 프로그램 추가",
    "condition": "시작 폴더나 시작 프로그램에 평소 목록에 없는 실행 파일이 추가됨",
    "evidence": "MITRE ATT&CK T1543 의 지속성 사례: 부팅 때마다 실행되게 하는 등록"
  },
  {
    "name": "서명 없는 서비스 연속 등록",
    "condition": "원격 주소에서 서명 없는 서비스 등록이 연속되거나 서비스·예약 작업이 함께 같은 파일을 가리킴",
    "evidence": "MITRE ATT&CK T1543/T1053: 반복 등록은 자동화된 지속성 설치 신호"
  },
  {
    "name": "단발 의심 표기",
    "condition": "서명을 아직 모르는 항목 하나, 설명 변경, 수업 폴더 예약 작업 등 지속성 근거 없이 한 번만 나타남",
    "evidence": "MITRE ATT&CK T1543/T1053 의 약한 신호: 서명·임시 폴더·반복 근거가 없으면 알림까지만"
  }
];
const RELATED = ["T1543","T1053"];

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
  const path = String(data.path || '');
  const text = desc + ' ' + path;
  let sig = 0;
  if (/(\\|\/)temp(\\|\/)|appdata\\local\\temp/i.test(path) || /임시 폴더/.test(desc)) sig += 1;
  if (/서명\s*없는|서명이\s*없/.test(desc)) sig += 1;
  if (/평소 목록에 없|처음 보는|임의 문자열/.test(desc)) sig += 1;
  if (/다시 켜도 남|함께 가리킵|실행 파일이 바뀌/.test(desc)) sig += 1;
  if (/startup/i.test(path) || /시작 폴더에 .*추가/.test(desc)) sig += 1;
  if (count >= 3) sig += 1;
  const benign = /서명된 채|평소 시각에 그대로|읽기만|서비스 등록은 없습니다|이어서 실행된 기록은 없습니다|실행 파일은 그대로/.test(desc);
    const pi = /startup|시작 폴더|시작 프로그램/i.test(text) ? 1 : (count >= 3 || /함께|연속/.test(desc)) ? 2 : 0;
    const name = PATTERNS[pi].name;

    // 뚜렷한 공격: 수준이 높고 기법이 맞으며 정상 표지가 없거나, 근거 신호가 여럿 겹침
    if ((level >= 10 && related && !benign) || (sig >= 3 && level >= 8)) {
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
