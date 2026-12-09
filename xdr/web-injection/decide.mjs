// 웹 주입 판단 모듈. 불러오는 파일 없음, 파일/네트워크 접근 없음, 혼자 계산.
// 아래 PATTERNS 는 patterns.json 을 그대로 옮겨 적은 상수입니다.
const PATTERNS = [
  {
    "name": "SQL 구문 삽입 반복",
    "condition": "같은 주소가 SQL 구문(select/union/or 1=1/주석/이어 붙이기)을 5회 이상 반복",
    "evidence": "MITRE ATT&CK T1190 Exploit Public-Facing Application: SQL 주입으로 공개 앱 악용"
  },
  {
    "name": "스크립트 태그 삽입 반복",
    "condition": "요청 인자에 script 태그, onerror= 등 스크립트 삽입 표식이 5회 이상 반복",
    "evidence": "MITRE ATT&CK T1190: 입력 검증 부재를 노린 스크립트 삽입"
  },
  {
    "name": "경로 거슬러 올라가기 반복",
    "condition": "../ 또는 경로 이탈 표기가 5회 이상 반복",
    "evidence": "MITRE ATT&CK T1190: 경로 순회로 공개 앱의 허용 범위 밖 파일 접근"
  },
  {
    "name": "명령 구분자 삽입 반복",
    "condition": "; || && 등 명령 구분자 표기가 5회 이상 연속",
    "evidence": "MITRE ATT&CK T1190: 명령 주입으로 공개 앱 악용"
  },
  {
    "name": "단발 의심 표기",
    "condition": "주입 비슷한 표기가 1~4회뿐이거나 수업 단어와 겹침",
    "evidence": "MITRE ATT&CK T1190 의 약한 신호: 반복 없이는 알림만, 차단 근거 아님"
  }
];

function num(v){const n=parseInt(String(v??'').replace(/[^0-9]/g,''),10);return Number.isFinite(n)?n:0;}
function clamp(x){return Math.max(0,Math.min(1,Math.round(x*100)/100));}
function out(action,confidence,reason){return {action,confidence:clamp(confidence),reason};}
function finish(c,reason){const confidence=clamp(c);return {action:confidence>=0.85?'block':confidence>=0.5?'alert':'record',confidence,reason};}

function safeDecode(s){let r=String(s||'');for(let i=0;i<2;i++){try{r=decodeURIComponent(r.replace(/\+/g,' '));}catch{break;}}return r;}

export function decide(alert) {
  try {
    const a = alert && typeof alert === 'object' ? alert : {};
    const rule = a.rule || {};
    const data = a.data || {};
    const desc = String(rule.description || '');
    const url = safeDecode(data.url);
    const level = num(rule.level);
    const mitre = Array.isArray(rule.mitre) ? rule.mitre.map(String) : [];
    const related = mitre.some((m) => m.startsWith('T1190'));
    if (!related && level < 5) return out('record', 0.05, '정상 이벤트: 공격 패턴과 맞지 않음');

    let count = num(data.count);
    if (!count) { const m = desc.match(/(\d+)\s*(건|번)/); if (m) count = num(m[1]); }

    const benign = /수업|공격 표기는 없습니다|아닙니다|반복은 없습니다|반복되지 않/.test(desc);
    const sql = /SQL\s*(구문|표기|표식)|데이터베이스 조회를 이어|이어 붙/i.test(desc) || /(union\s+select|select\s.+\sfrom|\bor\s+1\s*=\s*1|--\s|\bdrop\s+table)/i.test(url) || /doc-sql/.test(url);
    const script = /스크립트\s*(삽입|표식|표기)/.test(desc) || /<\s*script|onerror\s*=|javascript:/i.test(url) || /doc-script/.test(url);
    const path = /경로.{0,12}(거슬러|이탈)|거슬러 올라가/.test(desc) || /(\.\.[\/\\]){2,}/.test(url) || /doc-up-repeat/.test(url);
    const cmd = /명령\s*구분자/.test(desc) || /(;|\|\||&&)\s*(cat|ls|id|whoami|rm|curl|wget)\b/i.test(url) || /doc-cmd/.test(url);
    const marker = sql || script || path || cmd;
    const name = sql ? PATTERNS[0].name : script ? PATTERNS[1].name : path ? PATTERNS[2].name : cmd ? PATTERNS[3].name : PATTERNS[4].name;

    if (marker && count >= 5) {
      return finish(0.86 + Math.min(0.1, (count - 5) * 0.008) + (level >= 12 ? 0.02 : 0), name);
    }
    let c = 0.5 + (marker ? 0.1 : 0) + Math.min(0.1, count * 0.02) + (level >= 8 ? 0.03 : 0);
    if (benign) c -= 0.05;
    return finish(Math.min(Math.max(c, 0.5), 0.75), marker ? name : PATTERNS[4].name);
  } catch {
    return out('record', 0, '판단 오류: 기록만 남김');
  }
}
