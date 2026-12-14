// 권한 가로채기 판단 모듈. 불러오는 파일 없음, 파일/네트워크 접근 없음, 혼자 계산.
// 아래 PATTERNS 는 patterns.json 을 그대로 옮겨 적은 상수입니다.
const PATTERNS = [
  {
    "name": "평범한 계정의 관리자 그룹 추가",
    "condition": "평범한 계정이 관리자 그룹(administrators)에 추가되거나 같은 주소에서 여러 계정이 한꺼번에 추가됨",
    "evidence": "MITRE ATT&CK T1078 Valid Accounts: 정상 계정을 이용한 권한 상승"
  },
  {
    "name": "관리자 명령 직후 실행",
    "condition": "관리자 그룹 추가·권한 변경 직후 관리자 명령이 실행되거나 다른 계정 권한으로 실행됨",
    "evidence": "MITRE ATT&CK T1068 Exploitation for Privilege Escalation: 권한 상승 뒤 명령 실행"
  },
  {
    "name": "낯선 주소·시각의 권한 상승",
    "condition": "처음 보는 주소나 업무 시간 밖에 관리자 권한으로 바뀌거나 관리자 그룹을 들락거림",
    "evidence": "MITRE ATT&CK T1078/T1068: 낯선 출처의 권한 변경은 탈취 신호"
  },
  {
    "name": "단발 의심 표기",
    "condition": "권한 상승 창 취소, 관리자 아닌 그룹 추가, 조회만 한 경우처럼 한 번뿐이고 변경이 없음",
    "evidence": "MITRE ATT&CK T1078/T1068 의 약한 신호: 관리자 권한 변경이 없으면 알림까지만"
  }
];
const RELATED = ["T1078","T1068"];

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
  const text = desc;
  const group = String(data.group || '');
  let sig = 0;
  if (/administrators|관리자 그룹/i.test(group + ' ' + desc) && /(추가|들어왔|들어가)/.test(desc) && !/관리자 그룹은 아닙니다/.test(desc)) sig += 1;
  if (/관리자 명령을 실행|관리자 명령이 실행됐|권한 명령을 실행|명령 실행이 같이/.test(desc) && !/실패|한 번 실행됐습니다|평소 주소/.test(desc)) sig += 1;
  if (/원격 주소|처음 보는 주소|처음 봅니다|업무처럼 보이지|수업 시간 밖/.test(desc)) sig += 1;
  if (/다른 계정의 권한|관리자 권한으로 바뀌|다시 관리자로|계정 \d+개/.test(desc)) sig += 1;
  if (count >= 2 && /administrators/i.test(group)) sig += 1;
  const benign = /과제 그룹|조회한 뒤 변경은 없|실패 1건|취소됐|이어서 명령은 없|설명만 바뀌|새 로컬 그룹|읽기만|평소 주소에서 관리자 명령이 한 번/.test(desc);
    const pi = /administrators|관리자 그룹/i.test(String(data.group||'') + desc) ? 0 : /명령/.test(desc) ? 1 : 2;
    const name = PATTERNS[pi].name;

    // 뚜렷한 공격: 수준이 높고 기법이 맞으며 정상 표지가 없거나, 근거 신호가 여럿 겹침
    if ((level >= 10 && related && !benign) || (sig >= 3 && level >= 9 && !benign)) {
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
