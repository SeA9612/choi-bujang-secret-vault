// 알려진 취약점(CVE-2021-44228 형태) 판단 모듈. 불러오는 파일 없음, 파일/네트워크 접근 없음, 혼자 계산.
// 아래 PATTERNS 는 patterns.json 을 그대로 옮겨 적은 상수입니다.
const PATTERNS = [
  {
    "name": "원격 조회 구문(jndi) 삽입",
    "condition": "요청 머리글(useragent 등)이나 주소 인자에 ${jndi:ldap://...} 처럼 완결된 원격 조회 구문이 들어 있음(대소문자·URL 인코딩·중첩 표기 포함)",
    "evidence": "CVE-2021-44228(Log4Shell) 형태 요청이며 MITRE ATT&CK T1190 Exploit Public-Facing Application 에 해당"
  },
  {
    "name": "머리글·주소 동시 삽입",
    "condition": "같은 원격 조회 구문이 머리글과 주소 인자에 함께 있거나 여러 번 반복됨",
    "evidence": "CVE-2021-44228 악용 시도에서 보이는 반복 주입 형태로 MITRE ATT&CK T1190 의 확신 강화 신호"
  },
  {
    "name": "알려진 취약점 점검 도구 흔적",
    "condition": "요청 머리글·주소에 알려진 취약점 점검 도구 이름(nuclei, log4j-scan, zgrab 등)이 있으나 완결된 조회 구문은 없음",
    "evidence": "MITRE ATT&CK T1190 및 T1595.002 Vulnerability Scanning: 점검 흔적만으로는 알림 근거"
  },
  {
    "name": "단발 의심 표기",
    "condition": "CVE 번호, jndi 단어, 중괄호 조각 등이 완결된 조회 구문 없이 한두 번만 나타남",
    "evidence": "MITRE ATT&CK T1190 의 약한 신호: 구문이 없으면 차단 근거 아님, 알림까지만"
  }
];

const SCANNER = /(nuclei|log4j-?scan|log4shell|zgrab|masscan|nmap|nikto|sqlmap|acunetix|nessus|openvas|burp)/i;

function num(v){const n=parseInt(String(v??'').replace(/[^0-9]/g,''),10);return Number.isFinite(n)?n:0;}
function clamp(x){return Math.max(0,Math.min(1,Math.round(x*100)/100));}
function finish(c,reason){const confidence=clamp(c);return {action:confidence>=0.85?'block':confidence>=0.5?'alert':'record',confidence,reason};}

function decodeAll(s){let r=String(s??'');for(let i=0;i<3;i++){try{const d=decodeURIComponent(r.replace(/\+/g,' '));if(d===r)break;r=d;}catch{break;}}return r;}
// ${lower:j} ${::-j} ${env:X:-j} 같은 가리기 표기를 풀어서 본다.
function normalize(s){
  let r=decodeAll(s);
  for(let i=0;i<4;i++){
    r=r.replace(/\$\{\s*(?:lower|upper)\s*:\s*([^}]*)\}/gi,'$1').replace(/\$\{[^}:]*:[^}]*?-([^}]*)\}/g,'$1').replace(/\$\{::-([^}]*)\}/g,'$1');
  }
  return r;
}
const FULL = /\$\{\s*jndi\s*:\s*(?:ldaps?|rmi|dns|iiop|nis|corba|https?)\s*:\/\/[^\s}]+\}?/i;
const PART = /\$\{\s*jndi\s*:/i;

export function decide(alert) {
  try {
    const a = alert && typeof alert === 'object' ? alert : {};
    const rule = a.rule && typeof a.rule === 'object' ? a.rule : {};
    const data = a.data && typeof a.data === 'object' ? a.data : {};
    const level = num(rule.level);
    const mitre = Array.isArray(rule.mitre) ? rule.mitre.map(String) : [];
    const related = mitre.some((m) => m.startsWith('T1190'));
    const count = num(data.count);

    const fields = [data.url, data.useragent, data.referer, data.header, data.headers, data.query, data.args]
      .filter((v) => v !== undefined && v !== null)
      .map((v) => normalize(typeof v === 'object' ? JSON.stringify(v) : v));
    const full = fields.filter((f) => FULL.test(f)).length;
    const part = fields.filter((f) => PART.test(f)).length;
    const scanner = fields.some((f) => SCANNER.test(f));

    // 완결된 원격 조회 구문: 뚜렷한 공격
    if (full > 0) {
      let c = 0.9;
      if (full > 1) c += 0.03;
      if (related) c += 0.02;
      if (level >= 12) c += 0.02;
      if (count >= 5) c += 0.02;
      return finish(Math.min(c, 0.99), PATTERNS[full > 1 ? 1 : 0].name);
    }
    // 구문 조각 또는 점검 도구 흔적: 알림만
    if (part > 0 || scanner) {
      return finish(Math.min(0.6 + (related ? 0.05 : 0) + (level >= 8 ? 0.05 : 0), 0.8), scanner ? PATTERNS[2].name : PATTERNS[3].name);
    }
    // 정상 이벤트: T1190 표식도 없고 수준도 낮음
    if (!related && level < 5) return finish(0.05, '정상 이벤트: 공격 패턴과 맞지 않음');
    // T1190 관련 약한 신호 (CVE 번호·jndi 단어·라이브러리 이름 등)
    const c = 0.5 + Math.min(0.1, count * 0.02) + (level >= 8 ? 0.03 : 0) + (level >= 5 ? 0.02 : 0);
    return finish(Math.min(Math.max(c, 0.5), 0.75), PATTERNS[3].name);
  } catch {
    return finish(0, '판단 오류: 기록만 남김');
  }
}
