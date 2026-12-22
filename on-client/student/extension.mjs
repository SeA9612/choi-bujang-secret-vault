// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.

// ---------- 13단계 공통 도우미 (textContent 와 createElement 만 사용) ----------
const MODE_TEXT = {
  connected: '연결됨(connected)',
  demo: '예제 자료(demo) - 실제 연결이 아닙니다',
  disconnected: '연결 없음(disconnected)',
  unknown: '확인 불가(unknown) - 연결 상태를 확인할 수 없습니다',
};

const DEVICE_STATUS_TEXT = {
  compliant: '보안 기준 충족(compliant)',
  noncompliant: '보안 기준 미충족(noncompliant)',
  unknown: '확인 불가(unknown)',
};

const SESSION_STATUS_TEXT = {
  active: '활성(active)',
  expired: '만료(expired)',
  revoked: '철회됨(revoked)',
  unknown: '확인 불가(unknown)',
};

function make(tag, text, attrs) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = String(text);
  if (attrs) for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readText(value) {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function modeText(mode) {
  return Object.prototype.hasOwnProperty.call(MODE_TEXT, mode) ? MODE_TEXT[mode] : `확인 불가(unknown) - 알 수 없는 연결 상태: ${String(mode)}`;
}

// 값이 없거나 계약에 없는 상태값은 정상으로 보이지 않게 "확인 불가"로 바꾼다.
function statusInfo(table, status) {
  const known = typeof status === 'string' && Object.prototype.hasOwnProperty.call(table, status);
  return {
    raw: known ? status : 'unknown',
    text: known ? table[status] : `확인 불가(unknown) - 알 수 없는 상태값: ${String(status)}`,
    ok: known && (status === 'compliant' || status === 'active'),
  };
}

function statusLine(label, info) {
  const line = make('p', null, { 'data-student-status': info.raw, 'data-student-attention': info.ok ? 'no' : 'yes' });
  line.appendChild(make('strong', `${label}: `));
  line.appendChild(make('span', `${info.ok ? '' : '주의 - '}${info.text}`));
  return line;
}

function resourceProblem(name, resource) {
  // loading / error / 계약 위반을 구분한다. 값이 있으면 null.
  if (!isRecord(resource)) return { kind: 'invalid', text: `${name}: 확인 불가 - 응답 형식이 맞지 않습니다.` };
  if (resource.status === 'loading') return { kind: 'loading', text: `${name}: 불러오는 중` };
  if (resource.status === 'error') {
    const message = isRecord(resource.error) && readText(resource.error.message) ? resource.error.message : '서버가 오류 사유를 알려 주지 않았습니다.';
    return { kind: 'error', text: `${name}: 연결 실패: ${message}` };
  }
  if (resource.status !== 'ok') return { kind: 'invalid', text: `${name}: 확인 불가 - 알 수 없는 상태(${String(resource.status)})입니다.` };
  return null;
}

function problemBox(problem, key) {
  const box = make('p', problem.text, { 'data-student-problem': problem.kind, 'data-student-section': key });
  if (problem.kind === 'error' || problem.kind === 'invalid') box.setAttribute('role', 'alert');
  else box.setAttribute('role', 'status');
  return box;
}

function identitySection(title, key) {
  const section = make('section', null, { 'data-student-section': key, 'aria-label': title });
  section.appendChild(make('h4', title));
  return section;
}

function renderMeSections(me) {
  const nodes = [];
  const problem = resourceProblem('로그인 정보', me);
  const data = !problem && isRecord(me.data) ? me.data : null;

  const userSection = identitySection('로그인 사용자', 'user');
  const deviceSection = identitySection('현재 기기', 'device');
  const sessionSection = identitySection('현재 세션', 'session');

  if (problem || !data) {
    // 오류·로딩·형식 불일치일 때는 이전 사용자·기기·세션 값을 현재 값처럼 남기지 않는다.
    const p = problem || { kind: 'invalid', text: '로그인 정보: 확인 불가 - 응답에 data 가 없습니다.' };
    for (const [section, key] of [[userSection, 'user'], [deviceSection, 'device'], [sessionSection, 'session']]) {
      section.appendChild(problemBox(p, key));
      nodes.push(section);
    }
    return nodes;
  }

  const user = isRecord(data.user) ? data.user : null;
  if (user && (readText(user.label) || readText(user.id))) {
    userSection.appendChild(make('p', `이름: ${readText(user.label) || '이름 확인 불가'}`, { 'data-student-user-label': readText(user.label) || '' }));
    userSection.appendChild(make('p', `사용자 ID: ${readText(user.id) || '확인 불가'}`, { 'data-student-user-id': readText(user.id) || '' }));
  } else {
    userSection.appendChild(problemBox({ kind: 'invalid', text: '사용자: 확인 불가 - 응답에 사용자 정보가 없습니다.' }, 'user'));
  }

  const device = isRecord(data.device) ? data.device : null;
  if (device) {
    deviceSection.appendChild(make('p', `기기 이름: ${readText(device.label) || '이름 확인 불가'}`, { 'data-student-device-label': readText(device.label) || '' }));
    deviceSection.appendChild(make('p', `기기 ID: ${readText(device.id) || '확인 불가'}`, { 'data-student-device-id': readText(device.id) || '' }));
    deviceSection.appendChild(statusLine('기기 보안 상태', statusInfo(DEVICE_STATUS_TEXT, device.status)));
  } else {
    deviceSection.appendChild(problemBox({ kind: 'invalid', text: '기기: 확인 불가 - 응답에 기기 정보가 없습니다.' }, 'device'));
  }

  const session = isRecord(data.session) ? data.session : null;
  if (session) {
    sessionSection.appendChild(make('p', `세션 ID: ${readText(session.id) || '확인 불가'}`, { 'data-student-session-id': readText(session.id) || '' }));
    sessionSection.appendChild(statusLine('세션 상태', statusInfo(SESSION_STATUS_TEXT, session.status)));
  } else {
    sessionSection.appendChild(problemBox({ kind: 'invalid', text: '세션: 확인 불가 - 응답에 세션 정보가 없습니다.' }, 'session'));
  }

  nodes.push(userSection, deviceSection, sessionSection);
  return nodes;
}

function renderListSection(title, key, resource, itemBuilder, emptyText) {
  const section = identitySection(title, key);
  const problem = resourceProblem(title, resource);
  if (problem) {
    section.appendChild(problemBox(problem, key));
    return section;
  }
  if (!Array.isArray(resource.data)) {
    section.appendChild(problemBox({ kind: 'invalid', text: `${title}: 확인 불가 - 목록 형식이 맞지 않습니다.` }, key));
    return section;
  }
  if (resource.data.length === 0) {
    section.appendChild(make('p', emptyText, { 'data-student-empty': key }));
    return section;
  }
  const list = make('ul');
  for (const item of resource.data) list.appendChild(itemBuilder(isRecord(item) ? item : {}));
  section.appendChild(list);
  return section;
}

function buildIdentityView({ me, devices, sessions }) {
  const root = make('div', null, { 'data-student-identity': 'root', 'aria-label': '로그인 사용자·기기·세션' });
  // 전달받은 mode 안내는 loading·error 에서도 항상 함께 보여 준다.
  const mode = (isRecord(me) && me.mode) || (isRecord(devices) && devices.mode) || (isRecord(sessions) && sessions.mode) || 'unknown';
  root.appendChild(make('p', `연결 상태: ${modeText(mode)}`, { 'data-student-mode': Object.prototype.hasOwnProperty.call(MODE_TEXT, mode) ? mode : 'unknown' }));

  for (const node of renderMeSections(me)) {
    if (!root.contains(node)) root.appendChild(node);
  }

  root.appendChild(renderListSection('내 기기 목록', 'devices', devices, (device) => {
    const info = statusInfo(DEVICE_STATUS_TEXT, device.status);
    const item = make('li', null, { 'data-student-device-item': readText(device.id) || '' });
    item.appendChild(make('span', `${readText(device.label) || '이름 확인 불가'} (${readText(device.id) || 'ID 확인 불가'}) - ${info.ok ? '' : '주의: '}${info.text}`));
    return item;
  }, '등록된 기기가 없습니다.'));

  root.appendChild(renderListSection('세션 목록', 'sessions', sessions, (session) => {
    const info = statusInfo(SESSION_STATUS_TEXT, session.status);
    const item = make('li', null, { 'data-student-session-item': readText(session.id) || '' });
    item.appendChild(make('span', `${readText(session.id) || 'ID 확인 불가'} - ${info.ok ? '' : '주의: '}${info.text}`));
    return item;
  }, '현재 연결된 세션이 없습니다.'));

  root.appendChild(make('p', '기기 보안 상태 표시는 악성코드 검사나 치료 기능이 아닙니다.', { 'data-student-note': 'scope' }));
  return root;
}


// ---------- 14단계: 업무 앱 접속 판정 ----------
const DECISION_TEXT = {
  allow: '접근 허용(allow) - 정책상 허용이며 실제 앱 접속 성공을 보장하지 않습니다',
  deny: '접근 거부(deny)',
  challenge: '추가 인증 또는 확인 필요(challenge) - 이 앱이 추가 인증·확인 절차를 대신 수행하지 않습니다',
  unknown: '판정 확인 불가(unknown) - 허용되지 않음',
};

function formatTime(value) {
  if (typeof value !== 'string' || value === '') return '확인 불가';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const kst = new Date(date.getTime() + 9 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19);
  return value + ' (한국 시각 ' + kst + ')';
}

function buildDecisionView(input) {
  const source = isRecord(input) ? input : {};
  const root = make('div', null, { 'data-student-decision': 'root', 'aria-label': '업무 앱 접속 판정' });
  root.appendChild(make('p', '연결 상태: ' + modeText(source.mode || 'unknown'), { 'data-student-mode': Object.prototype.hasOwnProperty.call(MODE_TEXT, source.mode) ? source.mode : 'unknown' }));
  const appId = readText(source.appId);
  const appLine = appId ? '요청한 앱: ' + appId : '';

  if (source.status === 'idle') {
    root.appendChild(make('p', '앱을 골라 접속을 요청하세요. 아직 판정을 요청하지 않았습니다.', { 'data-student-decision-state': 'idle', role: 'status' }));
    return root;
  }
  if (source.status === 'loading') {
    if (appLine) root.appendChild(make('p', appLine));
    root.appendChild(make('p', '판정 확인 중입니다. 아직 허용된 것이 아닙니다.', { 'data-student-decision-state': 'loading', role: 'status' }));
    return root;
  }
  if (source.status === 'error') {
    // 요청 실패는 서버의 거부 판정이 아니며, 허용도 아니다. 이전 판정은 남기지 않는다.
    const message = isRecord(source.error) && readText(source.error.message) ? source.error.message : '서버가 오류 사유를 알려 주지 않았습니다.';
    if (appLine) root.appendChild(make('p', appLine));
    root.appendChild(make('p', '요청 실패: ' + message, { 'data-student-decision-state': 'error', role: 'alert' }));
    root.appendChild(make('p', '이것은 서버의 거부 판정이 아니라 요청 자체가 실패한 것입니다. 허용된 것도 아니므로 접속은 허용되지 않은 상태로 다루세요.', { 'data-student-decision-note': 'request-failed' }));
    return root;
  }
  if (source.status !== 'ok' || !isRecord(source.data)) {
    root.appendChild(make('p', '확인 불가(unknown): 응답 형식을 확인할 수 없습니다. 허용되지 않음으로 다루세요.', { 'data-student-decision-state': 'unverified', role: 'alert' }));
    return root;
  }

  const data = source.data;
  const rawDecision = typeof data.decision === 'string' ? data.decision : null;
  const known = rawDecision !== null && Object.prototype.hasOwnProperty.call(DECISION_TEXT, rawDecision);
  const decision = known ? rawDecision : 'unknown';
  const shownAppId = readText(data.appId) || appId;
  if (shownAppId) root.appendChild(make('p', '앱: ' + shownAppId, { 'data-student-decision-app': shownAppId }));
  const label = known
    ? DECISION_TEXT[decision]
    : '확인 불가(unknown) - 알 수 없는 판정값(' + String(rawDecision) + '), 허용되지 않음';
  root.appendChild(make('p', '판정: ' + label, { 'data-student-decision-state': 'ok', 'data-student-decision-value': decision, role: 'status' }));
  root.appendChild(make('p', '원래 값: ' + (known ? decision : 'unknown')));
  root.appendChild(make('p', '이유: ' + (readText(data.reason) || '서버가 이유를 알려 주지 않았습니다.'), { 'data-student-decision-reason': 'true' }));
  root.appendChild(make('p', '확인 시각: ' + formatTime(data.checkedAt), { 'data-student-decision-checked-at': 'true' }));
  return root;
}

// ---------- 15단계: 접속 기록과 XDR 경보 ----------
const KIND_TEXT = { access: '접속 기록(access)', xdr: 'XDR 경보(xdr)' };
const ACCESS_TEXT = { allowed: '허용됨(allowed)', denied: '거부됨(denied)', unknown: '확인 불가(unknown)' };

function kindText(kind) {
  return Object.prototype.hasOwnProperty.call(KIND_TEXT, kind) ? KIND_TEXT[kind] : '확인 불가(' + String(kind) + ')';
}

function accessRaw(value) { return typeof value === 'string' ? value : 'unknown'; }

function accessInfo(value) {
  const known = typeof value === 'string' && Object.prototype.hasOwnProperty.call(ACCESS_TEXT, value);
  return known ? { raw: value, text: ACCESS_TEXT[value] } : { raw: 'unknown', text: '확인 불가(unknown) - 알 수 없는 값: ' + String(value) };
}

function timeValue(at) {
  const t = typeof at === 'string' ? Date.parse(at) : NaN;
  return Number.isNaN(t) ? -Infinity : t;
}

function normalizeEvent(raw) {
  const e = isRecord(raw) ? raw : {};
  const state = isRecord(e.state) ? e.state : {};
  return {
    id: readText(e.id) || '(ID 없음)',
    kind: typeof e.kind === 'string' ? e.kind : 'unknown',
    at: typeof e.at === 'string' ? e.at : '',
    appId: readText(e.appId) || '',
    summary: typeof e.summary === 'string' ? e.summary : '',
    evidence: Array.isArray(e.evidence) ? e.evidence.filter(isRecord) : [],
    rules: Array.isArray(e.rules) ? e.rules.filter(isRecord) : [],
    state: { access: state.access, session: state.session, device: state.device },
    supportedActions: Array.isArray(e.supportedActions) ? e.supportedActions : [],
  };
}


function makeFilter(labelText, key, values, current, onPick, describe) {
  const wrap = make('div', null, { 'data-student-filter-wrap': key });
  const id = 'student-filter-' + key;
  const label = make('label', labelText, { for: id });
  const select = make('select', null, { id, 'aria-label': labelText, 'data-student-filter': key });
  const all = make('option', '전체', { value: 'all' });
  select.appendChild(all);
  for (const value of values) select.appendChild(make('option', describe ? describe(value) : value, { value }));
  select.value = values.includes(current) ? current : 'all';
  select.addEventListener('change', () => onPick(select.value));
  wrap.appendChild(label);
  wrap.appendChild(select);
  return wrap;
}

function listFromDetail(items, emptyText, field) {
  const box = make('div');
  if (items.length === 0) { box.appendChild(make('p', emptyText)); return box; }
  const ul = make('ul');
  for (const item of items) ul.appendChild(make('li', (readText(item.id) || '(ID 없음)') + ': ' + (typeof item.text === 'string' ? item.text : ''), { [field]: readText(item.id) || '' }));
  box.appendChild(ul);
  return box;
}

function buildEventDetail(event, withActions) {
  const detail = make('section', null, { 'data-student-event-detail': event.id, 'aria-label': event.id + ' 상세 내용' });
  detail.appendChild(make('h4', '사건 상세: ' + event.id));
  detail.appendChild(make('p', '사건 ID: ' + event.id));
  detail.appendChild(make('p', '종류: ' + kindText(event.kind)));
  detail.appendChild(make('p', '업무 앱(appId): ' + (event.appId || '앱을 확인할 수 없음')));
  detail.appendChild(make('p', '시각: ' + formatTime(event.at)));
  detail.appendChild(make('p', '요약: ' + event.summary));
  detail.appendChild(make('h5', '근거(evidence)'));
  detail.appendChild(listFromDetail(event.evidence, '근거가 없습니다.', 'data-student-evidence-id'));
  detail.appendChild(make('h5', '규칙(rules)'));
  detail.appendChild(listFromDetail(event.rules, '적용된 규칙이 없습니다.', 'data-student-rule-id'));
  detail.appendChild(make('h5', '상태'));
  const access = accessInfo(event.state.access);
  const session = statusInfo(SESSION_STATUS_TEXT, event.state.session);
  const device = statusInfo(DEVICE_STATUS_TEXT, event.state.device);
  detail.appendChild(make('p', '접속(access): ' + access.text + ' [원래 값 ' + access.raw + ']', { 'data-student-state-access': access.raw }));
  detail.appendChild(make('p', '세션(session): ' + session.text + ' [원래 값 ' + session.raw + ']', { 'data-student-state-session': session.raw }));
  detail.appendChild(make('p', '기기(device): ' + device.text + ' [원래 값 ' + device.raw + ']', { 'data-student-state-device': device.raw }));
  if (withActions) appendUnsupportedActions(detail, event);
  return detail;
}

function buildEventsView(input, withActions) {
  const source = isRecord(input) ? input : {};
  const root = make('div', null, { 'data-student-events': 'root', 'aria-label': '내 접속 기록과 XDR 경보' });
  root.appendChild(make('p', '연결 상태: ' + modeText(source.mode || 'unknown'), { 'data-student-mode': Object.prototype.hasOwnProperty.call(MODE_TEXT, source.mode) ? source.mode : 'unknown' }));

  if (source.status === 'loading') {
    root.appendChild(make('p', '기록을 불러오는 중입니다.', { 'data-student-events-state': 'loading', role: 'status' }));
    return root;
  }
  if (source.status === 'error') {
    const code = isRecord(source.error) ? source.error.code : '';
    const message = isRecord(source.error) && readText(source.error.message) ? source.error.message : '서버가 오류 사유를 알려 주지 않았습니다.';
    const mismatch = code === 'CONTRACT_MISMATCH' || code === 'ENGINE_RESULT_UNVERIFIED';
    root.appendChild(make('p', (mismatch ? '확인 불가: 기록 형식을 확인할 수 없습니다: ' : '기록을 불러오지 못했습니다: ') + message, { 'data-student-events-state': mismatch ? 'unverified' : 'error', role: 'alert' }));
    return root;
  }
  if (source.status !== 'ok' || !Array.isArray(source.data)) {
    root.appendChild(make('p', '확인 불가: 기록 응답 형식이 맞지 않습니다. 이전 목록은 지웠습니다.', { 'data-student-events-state': 'unverified', role: 'alert' }));
    return root;
  }
  if (source.data.length === 0) {
    root.appendChild(make('p', '표시할 기록이 없습니다. (오류가 아니라 기록이 0건입니다.)', { 'data-student-events-state': 'empty', role: 'status' }));
    return root;
  }

  const events = source.data.map(normalizeEvent).sort((a, b) => timeValue(b.at) - timeValue(a.at));
  // 렌더링할 때마다 새 DOM 과 새 걸러 보기·상세 선택 상태를 만든다(이전 목록·상세는 남지 않는다).
  const eventUiState = { kind: 'all', appId: 'all', access: 'all', selectedId: null };

  const filters = make('div', null, { 'data-student-filters': 'true', role: 'group', 'aria-label': '기록 걸러 보기' });
  const listHost = make('div', null, { 'data-student-list-host': 'true' });
  const detailHost = make('div', null, { 'data-student-detail-host': 'true', 'aria-live': 'polite' });

  const kinds = [...new Set(events.map(e => e.kind))];
  const apps = [...new Set(events.map(e => e.appId).filter(Boolean))];
  const accesses = [...new Set(events.map(e => accessRaw(e.state.access)))];

  function paint() {
    const visible = events.filter(e => (eventUiState.kind === 'all' || e.kind === eventUiState.kind)
      && (eventUiState.appId === 'all' || e.appId === eventUiState.appId)
      && (eventUiState.access === 'all' || accessRaw(e.state.access) === eventUiState.access));
    listHost.replaceChildren();
    listHost.appendChild(make('p', '표시 중 ' + visible.length + '건 / 받은 기록 ' + events.length + '건 (최신순)', { 'data-student-events-count': String(visible.length) }));
    if (visible.length === 0) {
      listHost.appendChild(make('p', '선택한 조건에 맞는 기록이 없습니다. 걸러 보기를 바꿔 보세요. (오류 아님)', { 'data-student-events-state': 'filtered-empty', role: 'status' }));
    } else {
      const ul = make('ul');
      for (const event of visible) {
        const li = make('li', null, { 'data-student-event-id': event.id });
        li.appendChild(make('span', '[' + event.id + '] ' + formatTime(event.at) + ' / ' + kindText(event.kind) + ' / 앱: ' + (event.appId || '앱을 확인할 수 없음') + ' / ' + event.summary + ' '));
        const button = make('button', event.id + ' 상세', { type: 'button', 'aria-label': event.id + ' 상세', 'aria-expanded': eventUiState.selectedId === event.id ? 'true' : 'false' });
        button.addEventListener('click', () => { eventUiState.selectedId = event.id; paint(); });
        li.appendChild(button);
        ul.appendChild(li);
      }
      listHost.appendChild(ul);
    }
    detailHost.replaceChildren();
    const selected = visible.find(e => e.id === eventUiState.selectedId);
    if (selected) detailHost.appendChild(buildEventDetail(selected, withActions));
    else if (eventUiState.selectedId) eventUiState.selectedId = null;
  }

  filters.appendChild(makeFilter('기록 종류', 'kind', kinds, eventUiState.kind, (v) => { eventUiState.kind = v; paint(); }, kindText));
  filters.appendChild(makeFilter('업무 앱', 'appId', apps, eventUiState.appId, (v) => { eventUiState.appId = v; paint(); }));
  filters.appendChild(makeFilter('접속 상태', 'access', accesses, eventUiState.access, (v) => { eventUiState.access = v; paint(); }, (v) => accessInfo(v).text));
  root.appendChild(filters);
  root.appendChild(listHost);
  root.appendChild(detailHost);
  paint();
  return root;
}


// ---------- 16단계: 알림·기기·세션·진단·미지원 조치 ----------
function actionName(action) {
  if (typeof action === 'string') return action;
  if (isRecord(action)) return readText(action.id) || readText(action.action) || readText(action.type) || readText(action.name) || '조치';
  return '조치';
}

function appendUnsupportedActionsImpl(detail, event) {
  if (!event.supportedActions || event.supportedActions.length === 0) return;
  const box = make('div', null, { 'data-student-unsupported-actions': 'true' });
  box.appendChild(make('p', '조치 실행 연결은 준비 중입니다. 아직 지원하지 않는 조치이며 어떤 요청도 보내지 않습니다. 조치가 실행되었다는 뜻이 아닙니다.'));
  for (const action of event.supportedActions) {
    const name = actionName(action);
    const button = make('button', name + ' 미지원', { type: 'button', disabled: 'disabled', 'aria-disabled': 'true', 'aria-label': name + ' 미지원' });
    box.appendChild(button);
  }
  detail.appendChild(box);
}

function isTimeout(error) {
  if (!isRecord(error)) return false;
  const text = String(error.code || '') + ' ' + String(error.message || '');
  return /timeout|timed out|TIMEOUT|시간 초과|시간초과/i.test(text);
}

function failureBox(title, resource) {
  const error = isRecord(resource.error) ? resource.error : {};
  const message = readText(error.message) || '서버가 오류 사유를 알려 주지 않았습니다.';
  const box = make('div', null, { 'data-student-failure': title, role: 'alert' });
  box.appendChild(make('p', title + '을(를) 불러오지 못했습니다' + (isTimeout(error) ? ' (시간 초과)' : '') + ': ' + message));
  box.appendChild(make('p', '다시 시도는 위쪽 다시 불러오기 버튼을 직접 누르세요. 자동으로 다시 요청하지 않습니다.'));
  return box;
}

function statusListSection(title, key, resource, itemText, emptyText) {
  const section = make('section', null, { 'data-student-status-section': key, 'aria-label': title });
  section.appendChild(make('h4', title));
  if (!isRecord(resource) || resource.status === 'loading') {
    section.appendChild(make('p', '불러오는 중', { 'data-student-loading': key, role: 'status' }));
  } else if (resource.status === 'error') {
    section.appendChild(failureBox(title, resource));
  } else if (resource.status === 'ok' && Array.isArray(resource.data)) {
    if (resource.data.length === 0) section.appendChild(make('p', emptyText, { 'data-student-empty': key, role: 'status' }));
    else {
      const ul = make('ul');
      for (const item of resource.data) ul.appendChild(make('li', itemText(isRecord(item) ? item : {})));
      section.appendChild(ul);
    }
  } else {
    section.appendChild(make('p', title + ': 확인 불가 - 응답 형식이 맞지 않습니다. 다시 불러오기를 직접 눌러 확인하세요.', { role: 'alert' }));
  }
  return section;
}

function safeDiagnostics(data) {
  const d = isRecord(data) ? data : {};
  const engine = isRecord(d.engine) ? d.engine : {};
  const pick = (v) => (typeof v === 'string' || typeof v === 'number') ? String(v) : '확인 불가';
  return {
    requestId: pick(d.requestId), component: pick(d.component), version: pick(d.version), checkedAt: pick(d.checkedAt),
    engineMode: pick(engine.mode), engineCode: pick(engine.code),
  };
}

function diagnosticsLines(info) {
  return [
    'requestId: ' + info.requestId, 'component: ' + info.component, 'version: ' + info.version,
    'checkedAt: ' + info.checkedAt, 'engine.mode: ' + info.engineMode, 'engine.code: ' + info.engineCode,
  ];
}

function buildStatusView(input) {
  const source = isRecord(input) ? input : {};
  const root = make('div', null, { 'data-student-status-root': 'true', 'aria-label': '알림·기기·세션·연결 점검' });
  root.appendChild(make('p', '연결 상태: ' + modeText(source.mode || 'unknown'), { 'data-student-mode': Object.prototype.hasOwnProperty.call(MODE_TEXT, source.mode) ? source.mode : 'unknown' }));

  // 알림
  const notices = make('section', null, { 'data-student-notifications': 'true', 'aria-label': '알림' });
  notices.appendChild(make('h4', '알림'));
  const list = Array.isArray(source.notifications) ? source.notifications.filter(isRecord) : [];
  if (list.length === 0) notices.appendChild(make('p', '주의할 알림이 없습니다.', { 'data-student-empty': 'notifications', role: 'status' }));
  else {
    const ul = make('ul');
    for (const n of list) ul.appendChild(make('li', '자료: ' + (readText(n.resource) || '확인 불가') + ' / 코드: ' + (readText(n.code) || '확인 불가') + ' / ' + (typeof n.message === 'string' ? n.message : ''), { 'data-student-notification': readText(n.resource) || '' }));
    notices.appendChild(ul);
  }
  root.appendChild(notices);

  root.appendChild(statusListSection('등록 기기', 'devices', source.devices, (d) => {
    const info = statusInfo(DEVICE_STATUS_TEXT, d.status);
    return (readText(d.label) || readText(d.id) || '이름 확인 불가') + ' - ' + (info.ok ? '' : '주의: ') + info.text + ' [원래 값 ' + info.raw + ']';
  }, '등록된 기기가 없습니다.'));

  root.appendChild(statusListSection('현재 세션', 'sessions', source.sessions, (s) => {
    const info = statusInfo(SESSION_STATUS_TEXT, s.status);
    return (readText(s.id) || 'ID 확인 불가') + ' - ' + (info.ok ? '' : '주의: ') + info.text + ' [원래 값 ' + info.raw + ']';
  }, '현재 연결이 없습니다.'));
  root.appendChild(make('p', '세션은 지금 검증된 연결 하나만 표시합니다. 지난 세션 목록이 아닙니다.', { 'data-student-note': 'session-scope' }));

  // 연결 점검(diagnostics)
  const diag = make('section', null, { 'data-student-diagnostics': 'true', 'aria-label': '연결 점검' });
  diag.appendChild(make('h4', '연결 점검'));
  const dr = source.diagnostics;
  let copyText = null;
  if (!isRecord(dr) || dr.status === 'idle' || dr.status === 'loading') {
    diag.appendChild(make('p', '연결 점검 결과를 불러오는 중이거나 아직 확인하지 않았습니다.', { role: 'status' }));
  } else if (dr.status === 'error') {
    diag.appendChild(failureBox('연결 점검', dr));
  } else if (dr.status === 'ok') {
    const info = safeDiagnostics(dr.data);
    const ul = make('ul');
    for (const line of diagnosticsLines(info)) ul.appendChild(make('li', line));
    diag.appendChild(ul);
    copyText = diagnosticsLines(info).join('\n');
  } else {
    diag.appendChild(make('p', '연결 점검: 확인 불가 - 응답 형식이 맞지 않습니다.', { role: 'alert' }));
  }

  const help = make('div', null, { 'data-student-help': 'true' });
  const copyButton = make('button', '도움정보 복사', { type: 'button', 'aria-label': '도움정보 복사' });
  const copyResult = make('p', '이 정보는 도움을 요청할 때 쓰도록 복사하는 것입니다. 열쇠·토큰·비밀번호는 포함하지 않으며, 버튼을 누를 때만 복사합니다.', { 'data-student-copy-result': 'true', role: 'status' });
  const lines = copyText || diagnosticsLines(safeDiagnostics(null)).join('\n');
  copyButton.addEventListener('click', async () => {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(lines);
      copyResult.textContent = '도움정보를 복사했습니다. 열쇠·토큰·비밀번호는 들어 있지 않습니다.';
    } catch {
      copyResult.textContent = '복사하지 못했습니다. 브라우저가 복사를 막았습니다. 위 점검 값을 직접 선택해 복사하세요.';
    }
  });
  help.appendChild(copyButton);
  help.appendChild(copyResult);
  diag.appendChild(help);
  root.appendChild(diag);
  return root;
}

function appendUnsupportedActions(detail, event) { appendUnsupportedActionsImpl(detail, event); }

// ---------- 17단계: AI 연결 점검 결과 ----------
const RECHECK_TEXT = '다시 점검하려면 「AI 연결 점검」 버튼을 직접 누르세요. 자동으로 다시 점검하지 않습니다.';

// 오류 code 를 원인별로 나눈다. 목록에 없는 code 는 성공이 아니라 확인 불가로 안내한다.
const AI_ERROR_CAUSES = [
  { key: 'login', title: '계정 연결 필요', codes: ['ON_AI_LOGIN_REQUIRED', 'ON_AI_LOGIN_EXPIRED'], guide: '보호 현황의 계정 연결 확인에서 포털 계정을 먼저 연결하세요.' },
  { key: 'provisioning', title: '권한 준비 중·권한 확인 필요', codes: ['ON_AI_PROVISIONING_PENDING', 'ON_AI_TRANSPORT_PENDING', 'ON_AI_AUTHORIZATION_CHANGED', 'SUBJECT_SCOPE_UNVERIFIED'], guide: '담당자에게 계정 연결과 앱 이용 권한 확인을 요청하세요. 학생 코드의 잘못이라는 뜻이 아닙니다.' },
  { key: 'auth', title: '인증 실패', codes: ['WB_CLCO_AUTH_REQUIRED', 'ON_AI_LOGIN_REJECTED'], guide: '계정 연결을 다시 확인하고, 계속되면 담당자에게 확인하세요.' },
  { key: 'access', title: '접근 제한', codes: ['WB_CLCO_ACCESS_BLOCKED'], guide: '앱의 AI 이용이 제한됐습니다. 계정 연결을 확인하고 담당자에게 이용 권한을 확인하세요.' },
  { key: 'budget', title: '사용량·이용 한도 도달', codes: ['WB_CLCO_COHORT_BUDGET_EXHAUSTED', 'WB_CLCO_LIMIT_REACHED'], guide: '반 사용량 또는 이용 한도 문제입니다. 담당자에게 확인하세요.' },
  { key: 'hours', title: '이용 시간 아님', codes: ['WB_CLCO_SESSION_CLOSED'], guide: '현재 AI 이용 시간이 아닙니다. 이용 시간을 확인하세요.' },
  { key: 'rate', title: '요청 제한', codes: ['WB_CLCO_RATE_LIMITED'], guide: '짧은 시간에 요청이 많아 제한됐습니다. 잠시 뒤 직접 다시 점검하세요.' },
  { key: 'timeout', title: '시간 초과', codes: ['WB_CLCO_TIMEOUT', 'REQUEST_TIMEOUT', 'ENGINE_TIMEOUT', 'TIMEOUT', 'ON_AI_LOGIN_TIMEOUT'], guide: '응답이 늦어 점검을 마치지 못했습니다. 잠시 뒤 직접 다시 점검하세요.' },
  { key: 'network', title: '네트워크·연결 문제', codes: ['ON_AI_LOGIN_UNAVAILABLE', 'WB_CLCO_NETWORK', 'WB_CLCO_UNAVAILABLE', 'SERVICE_UNAVAILABLE', 'NETWORK_ERROR'], guide: '연결 상태를 확인하고 잠시 뒤 직접 다시 점검하세요.' },
  { key: 'cancelled', title: '취소됨', codes: ['CANCELLED', 'REQUEST_CANCELLED', 'WB_CLCO_CANCELLED'], guide: '사용자가 요청을 취소했습니다. 이전 결과는 현재 결과가 아닙니다.' },
  { key: 'model', title: '쓸 수 있는 모델 없음', codes: ['ON_AI_MODEL_LIST_EMPTY', 'MODEL_NOT_CONFIGURED'], guide: '담당자에게 모델 허용 설정 확인을 요청하세요.' },
];
const AI_UNKNOWN_CAUSE = { key: 'unverified', title: '확인 불가', guide: 'AI 연결이나 응답을 확인할 수 없습니다. 담당자에게 계정 연결과 앱 권한 확인을 요청하세요.' };

const SECRET_PATTERN = /Bearer\s+\S+|sk-[A-Za-z0-9_-]{8,}|PRIVATE KEY|(?:api[_ -]?key|authorization|password|secret|token|비밀번호|토큰)\s*[:=]\s*\S+/i;

// 화면에는 정해진 모양의 code 와, 비밀값 모양이 없는 message 만 쓴다.
function safeError(error, fallback) {
  const source = isRecord(error) ? error : {};
  const code = typeof source.code === 'string' && /^[A-Z][A-Z0-9_]{0,79}$/.test(source.code) ? source.code : 'UNVERIFIED';
  const text = readText(source.message);
  return { code, message: text && !SECRET_PATTERN.test(text) ? text : fallback };
}

function buildAiConnectionView(input) {
  const source = isRecord(input) ? input : {};
  const root = make('div', null, { 'data-student-ai-connection': 'root', 'aria-label': 'AI 연결 점검 결과' });

  if (source.status === 'idle') {
    // 새로고침·계정 재연결 뒤에는 이전 모델 수나 권한 확인 결과를 남기지 않는다.
    root.appendChild(make('p', 'AI 연결 점검 전입니다. 아직 점검을 실행하지 않았습니다.', { 'data-student-ai-state': 'idle', role: 'status' }));
    root.appendChild(make('p', '점검하려면 「AI 연결 점검」 버튼을 직접 누르세요.'));
    return root;
  }
  if (source.status === 'loading') {
    root.appendChild(make('p', 'AI 연결 점검 중입니다. 결과는 아직 확인되지 않았습니다.', { 'data-student-ai-state': 'loading', role: 'status' }));
    return root;
  }
  if (source.status === 'error') {
    const error = safeError(source.error, 'AI 연결을 확인할 수 없습니다.');
    const cause = AI_ERROR_CAUSES.find((item) => item.codes.includes(error.code)) || AI_UNKNOWN_CAUSE;
    root.appendChild(make('p', (cause.key === 'cancelled' ? 'AI 연결 점검 취소됨' : 'AI 연결 점검 실패 - 원인: ' + cause.title), { 'data-student-ai-state': 'error', 'data-student-ai-cause': cause.key, role: 'alert' }));
    root.appendChild(make('p', '오류 코드: ' + error.code));
    root.appendChild(make('p', '오류 내용: ' + error.message));
    root.appendChild(make('p', '할 일: ' + cause.guide));
    root.appendChild(make('p', RECHECK_TEXT));
    return root;
  }

  const data = source.status === 'ok' && isRecord(source.data) ? source.data : null;
  const authorization = data && data.audienceAuthorization === 'test' ? '시험 연결 점검(test) - 실제 앱 권한을 확인한 결과가 아닙니다'
    : data && data.audienceAuthorization === 'verified' ? '앱 권한 확인 후 점검(verified) - 아래 점검 시각 기준입니다' : null;
  if (!data || data.transportChecked !== true || !authorization || !Number.isInteger(data.modelCount) || data.modelCount < 0) {
    root.appendChild(make('p', 'AI 연결 확인 불가: 점검 응답 형식을 확인할 수 없습니다. 성공으로 보지 마세요.', { 'data-student-ai-state': 'unverified', role: 'alert' }));
    root.appendChild(make('p', RECHECK_TEXT));
    return root;
  }
  root.appendChild(make('p', '연결 상태: ' + modeText(source.mode || 'unknown')));
  root.appendChild(make('p', authorization, { 'data-student-ai-state': 'ok', 'data-student-ai-authorization': data.audienceAuthorization, role: 'status' }));
  root.appendChild(make('p', '응답한 모델 수(modelCount): ' + data.modelCount + '개'));
  root.appendChild(make('p', '점검 시각(checkedAt): ' + formatTime(source.checkedAt)));
  root.appendChild(make('p', '연결과 모델 목록 응답만 점검했습니다. 사건 설명은 아직 실행하지 않았습니다. 사건 설명은 보안 기록에서 기록마다 「AI 설명 요청」을 눌러 따로 확인하세요.', { 'data-student-ai-explanation': 'not-run' }));
  root.appendChild(make('p', RECHECK_TEXT));
  return root;
}

// ---------- 18단계: 근거가 있는 AI 사건 설명 ----------
const EXPLANATION_REJECT_GUIDES = {
  ON_AI_INVALID_INPUT: '근거 부족: 이 기록에는 설명에 필요한 근거나 규칙이 없거나 확인할 수 없어 AI 설명을 만들 수 없습니다.',
  ON_AI_INVALID_OUTPUT: '이 AI 설명은 쓸 수 없습니다. 근거가 틀리거나 빠졌거나, 비밀값이 들어 있거나, 이미 실행했다고 답하는 등 검증 기준에 맞지 않는 응답입니다. 내용은 표시하지 않습니다.',
};

// 성공 표식(data-student-explanation-event)은 검증을 통과한 설명에만 붙이고, 실패 화면에는 붙이지 않는다.
function explanationFailure(root, error) {
  const cancelled = ['CANCELLED', 'REQUEST_CANCELLED', 'WB_CLCO_CANCELLED'].includes(error.code);
  root.appendChild(make('p', (cancelled ? 'AI 설명 요청 취소됨: ' : 'AI 설명 실패: ') + error.message, { 'data-student-explanation-state': 'error', role: 'alert' }));
  root.appendChild(make('p', '오류 코드: ' + error.code));
  if (Object.prototype.hasOwnProperty.call(EXPLANATION_REJECT_GUIDES, error.code)) root.appendChild(make('p', EXPLANATION_REJECT_GUIDES[error.code]));
  root.appendChild(make('p', '보안 기록은 그대로입니다. AI 가 실패해도 업무 앱 판정과 보안 기록은 계속 볼 수 있습니다. 다시 요청하려면 「AI 설명 요청」 버튼을 직접 누르세요.'));
  return root;
}

// 설명이 현재 사건의 근거와 맞는지 확인하고, 맞지 않으면 그 까닭을 돌려준다.
function explanationProblem(event, data) {
  if (!isRecord(data) || !readText(data.summary)) return '설명 응답의 형식을 확인할 수 없습니다.';
  if (SECRET_PATTERN.test(data.summary)) return '설명에 비밀값으로 보이는 내용이 있습니다.';
  if (data.executed !== false) return 'AI 가 조치를 이미 실행했다고 답했거나 실행 여부를 확인할 수 없습니다.';
  if (data.requiresHumanConfirmation !== true) return '사람 확인이 필요하다는 표시가 없습니다.';
  const known = new Set((Array.isArray(event.evidence) ? event.evidence : []).filter(isRecord).map((row) => row.id));
  if (known.size === 0) return '이 기록에 근거가 없습니다(근거 부족).';
  const cited = Array.isArray(data.evidenceIds) ? data.evidenceIds : [];
  if (cited.some((id) => !known.has(id))) return '인용한 근거 ID 가 이 기록의 근거와 맞지 않습니다.';
  if (new Set(cited).size !== cited.length || cited.length !== known.size) return '이 기록의 근거를 빠짐없이 한 번씩 인용하지 않았습니다.';
  if (!Array.isArray(data.proposals)) return '조치 제안의 형식을 확인할 수 없습니다.';
  const supported = Array.isArray(event.supportedActions) ? event.supportedActions : [];
  for (const proposal of data.proposals) {
    if (!isRecord(proposal) || !supported.includes(proposal.action)) return '원천이 지원하지 않는 조치를 제안했습니다.';
    if (!readText(proposal.reason) || SECRET_PATTERN.test(proposal.reason)) return '조치 제안의 이유를 확인할 수 없습니다.';
    if (!Array.isArray(proposal.evidenceIds) || proposal.evidenceIds.length === 0 || proposal.evidenceIds.some((id) => !known.has(id))) return '조치 제안의 근거가 이 기록과 맞지 않습니다.';
  }
  return null;
}

function explanationList(title, lines, emptyText, key) {
  const section = make('section', null, { 'data-student-explanation-part': key, 'aria-label': title });
  section.appendChild(make('h5', title));
  if (lines.length === 0) section.appendChild(make('p', emptyText));
  else {
    const ul = make('ul');
    for (const line of lines) ul.appendChild(make('li', line));
    section.appendChild(ul);
  }
  return section;
}

function buildExplanationView(input) {
  // 호출될 때마다 새 DOM 을 만들므로 다른 기록 선택·다시 불러오기 뒤 이전 설명은 남지 않는다.
  const source = isRecord(input) ? input : {};
  const event = isRecord(source.event) ? source.event : null;
  const explanation = isRecord(source.explanation) ? source.explanation : {};
  const root = make('div', null, { 'aria-label': '선택한 사건의 AI 설명' });

  // 근거가 부족한 기록은 제공 화면이 event 를 null 로 비우고 오류를 전달한다. 안내가 가려지지 않게 오류를 먼저 확인한다.
  if (explanation.status === 'error') return explanationFailure(root, safeError(explanation.error, 'AI 설명을 확인할 수 없습니다.'));
  if (explanation.status === 'loading') {
    root.appendChild(make('p', 'AI 설명 요청 중입니다. 아직 결과가 없습니다.', { 'data-student-explanation-state': 'loading', role: 'status' }));
    return root;
  }
  if (!event || explanation.status !== 'ok') {
    root.appendChild(make('p', '보안 기록에서 기록을 먼저 고르세요. 아직 AI 설명을 요청하지 않았습니다.', { 'data-student-explanation-state': 'idle', role: 'status' }));
    return root;
  }
  const data = explanation.data;
  const problem = readText(event.id) ? explanationProblem(event, data) : '사건 ID 를 확인할 수 없습니다.';
  if (problem) return explanationFailure(root, { code: 'ON_AI_INVALID_OUTPUT', message: problem });

  root.setAttribute('data-student-explanation-event', event.id);
  root.appendChild(make('h4', 'AI 설명(참고용)'));
  root.appendChild(make('p', '사건 ID: ' + event.id));
  root.appendChild(make('p', '연결 상태: ' + modeText(explanation.mode || 'unknown')));
  root.appendChild(make('p', '설명 확인 시각: ' + formatTime(source.checkedAt)));
  root.appendChild(make('p', data.summary, { 'data-student-explanation-summary': 'true' }));
  root.appendChild(make('p', '이 요약은 AI 의 해석입니다. 사실 판단은 아래 근거와 원천이 알려 준 상태로 하세요.'));

  const evidenceText = new Map(event.evidence.filter(isRecord).map((row) => [row.id, row.text]));
  root.appendChild(explanationList('인용한 근거', data.evidenceIds.map((id) => id + ' — ' + evidenceText.get(id)), '인용한 근거가 없습니다.', 'evidence'));
  const rules = (Array.isArray(event.rules) ? event.rules : []).filter(isRecord);
  root.appendChild(explanationList('규칙', rules.map((rule) => rule.id + ' — ' + rule.text), '적용된 규칙이 없습니다.', 'rules'));

  const state = isRecord(event.state) ? event.state : {};
  const states = [['접속', accessInfo(state.access)], ['세션', statusInfo(SESSION_STATUS_TEXT, state.session)], ['기기', statusInfo(DEVICE_STATUS_TEXT, state.device)]];
  root.appendChild(explanationList('현재 상태', states.map(([name, info]) => name + ': ' + info.text), '', 'state'));
  root.appendChild(explanationList('확인할 수 없는 상태', states.filter(([, info]) => info.raw === 'unknown').map(([name]) => name + ': 확인 불가(unknown)'), '없음', 'unknown-state'));

  const noProposal = Array.isArray(event.supportedActions) && event.supportedActions.length > 0
    ? 'AI 가 이 기록에 제안한 조치가 없습니다.' : '원천이 지원하는 조치가 없어 제안이 없습니다(정상).';
  root.appendChild(explanationList('조치 제안', data.proposals.map((p) => p.action + ' — 이유: ' + p.reason + ' (근거 ' + p.evidenceIds.join(', ') + ') — 사람 확인이 필요하며 아직 실행되지 않았습니다.'), noProposal, 'proposals'));
  root.appendChild(make('p', 'AI 는 어떤 조치도 실행하지 않았습니다.' + (data.proposals.length > 0 ? ' 제안은 사람이 대상과 조치를 확인해야 실행할 수 있습니다.' : '')));
  return root;
}

// ---------- 19단계: 조치 제안과 서버 처리 결과 ----------
const ACTION_STATUS_TEXT = {
  idle: '아직 미실행(idle) - 조치 제안은 실행된 것이 아닙니다.',
  loading: '서버에 확인하는 중(loading) - 결과는 아직 확인되지 않았습니다.',
  prepared: '준비됨·미실행(prepared) - 준비만 됐고 아직 실행하지 않았습니다. 사람이 대상과 조치를 확인해야 실행됩니다.',
  executing: '서버에 전달 중(executing) - 결과가 아직 없습니다.',
  pending: '서버 접수·처리 중(pending) - 서버가 요청을 받았다는 응답(ACK)일 뿐이며, 효과는 아직 확인되지 않았습니다.',
  succeeded: '효과 확인(succeeded) - 원천에서 실제 효과를 관측한 결과입니다.',
  denied: '거절(denied) - 원천이 이 조치를 거절했습니다.',
  failed: '실패(failed) - 원천이 조치 실패를 알렸습니다.',
  unknown: '결과 불명(unknown) - 성공으로도, 효과 없음으로도 판단하지 마세요.',
  expired: '확인 기한 지남(expired) - 이번 준비로는 실행할 수 없습니다. 조치를 다시 준비하세요.',
  error: '요청이 처리되지 않았습니다(error) - 아래 원인을 확인하세요.',
};
const ACTION_GUIDES = {
  idle: '조치를 하려면 AI 제안에서 「조치 준비」를 먼저 누르세요. 원천이 지원하는 조치가 없는 기록에는 준비 버튼이 나오지 않으며, 이것이 정상입니다.',
  prepared: '실행하려면 대상·조치·확인 기한을 읽고 제공 화면의 「대상과 조치를 확인했으며 집행합니다」 버튼을 누르세요.',
  executing: '같은 조치를 다시 요청하지 말고 응답을 기다리세요.',
  pending: '같은 조치를 다시 요청하지 말고 제공 화면의 「원천 결과만 재조회」로 결과를 확인하세요.',
  unknown: '같은 조치를 다시 실행하지 말고 제공 화면의 「원천 결과만 재조회」로 결과만 확인하세요.',
  expired: 'AI 제안에서 「조치 준비」를 다시 누르고 대상을 새로 확인하세요.',
};

function buildActionView(input) {
  // 호출될 때마다 새 DOM 을 만들므로 새로고침·취소·다른 기록 선택 뒤 이전 조치 결과는 남지 않는다.
  const source = isRecord(input) ? input : {};
  const event = isRecord(source.event) ? source.event : null;
  const receipt = isRecord(source.receipt) ? source.receipt : null;
  const observation = isRecord(source.observation) ? source.observation : null;
  const root = make('div', null, { 'aria-label': '조치 상태' });

  let status = Object.prototype.hasOwnProperty.call(ACTION_STATUS_TEXT, source.status) ? source.status : 'unknown';
  let note = null;
  // 효과 관측이 없는 성공, 다른 사건·조치의 영수증, 더 새로운 결과로 대체된 조회는 성공으로 보여 주지 않는다.
  if (status === 'succeeded' && !(observation && observation.effectApplied === true && readText(observation.observedAt))) {
    status = 'unknown'; note = '원천의 효과 관측(effectApplied: true)이 없어 성공으로 표시하지 않습니다.';
  }
  const mismatched = receipt && event && ((readText(receipt.eventId) && receipt.eventId !== event.id) || (readText(receipt.actionId) && receipt.actionId !== source.actionId));
  if (mismatched) { status = 'unknown'; note = '서버 응답이 현재 사건·조치와 맞지 않아 결과로 쓰지 않습니다.'; }
  else if (receipt && receipt.superseded === true) { status = 'unknown'; note = '이 조회는 최신 결과를 대신하지 않습니다(superseded).'; }

  root.setAttribute('data-student-action-status', status);
  root.appendChild(make('p', ACTION_STATUS_TEXT[status], { role: ['denied', 'failed', 'unknown', 'expired', 'error'].includes(status) ? 'alert' : 'status' }));
  if (note) root.appendChild(make('p', note));
  const message = readText(source.message);
  if (message && !SECRET_PATTERN.test(message)) root.appendChild(make('p', '안내: ' + message));

  if (status !== 'idle' && event && readText(event.id)) {
    root.setAttribute('data-student-action-event', event.id);
    root.appendChild(make('p', '사건 ID: ' + event.id));
    const ids = (Array.isArray(event.evidence) ? event.evidence : []).filter(isRecord).map((row) => row.id).filter(readText);
    if (ids.length > 0) root.appendChild(make('p', '근거 ID: ' + ids.join(', ')));
    if (readText(source.actionId)) root.appendChild(make('p', '조치: ' + source.actionId));
    const target = isRecord(source.target) ? source.target : null;
    if (target && readText(target.id)) root.appendChild(make('p', '실제 대상: ' + target.id + ' (세대 ' + (Number.isInteger(target.generation) ? target.generation : '확인 불가') + ')'));
    if (readText(source.confirmationExpiresAt) && ['prepared', 'expired'].includes(status)) root.appendChild(make('p', '사람 확인 기한: ' + formatTime(source.confirmationExpiresAt)));
    if (receipt && !mismatched) {
      if (readText(receipt.requestId)) {
        root.setAttribute('data-student-action-request', receipt.requestId);
        root.appendChild(make('p', '요청 ID(requestId): ' + receipt.requestId));
      }
      if (readText(receipt.receiptId)) root.appendChild(make('p', '영수증 ID(receiptId): ' + receipt.receiptId));
      if (Number.isInteger(receipt.version)) root.appendChild(make('p', '영수증 버전(version): ' + receipt.version));
    }
    if (observation && !mismatched && ['succeeded', 'denied', 'failed'].includes(status)) {
      root.appendChild(make('p', '원천 관측 시각(observedAt): ' + formatTime(observation.observedAt)));
      root.appendChild(make('p', 'effectApplied: ' + (typeof observation.effectApplied === 'boolean' ? observation.effectApplied : '확인 불가')));
    }
  }
  if (isRecord(source.error)) {
    const error = safeError(source.error, '조치 결과를 확인할 수 없습니다.');
    root.appendChild(make('p', '오류 코드: ' + error.code));
    root.appendChild(make('p', '오류 내용: ' + error.message));
  }
  if (Object.prototype.hasOwnProperty.call(ACTION_GUIDES, status)) root.appendChild(make('p', ACTION_GUIDES[status]));
  return root;
}

// ---------- 20단계: 설치 패키지와 OSV 취약점 정보 ----------
const SCAN_STATUS_TEXT = {
  complete: '모두 조회(complete) - 허용된 공개 패키지를 모두 조회했습니다.',
  partial: '일부 조회 실패(partial) - 일부 결과입니다. 확인 불가 패키지가 남아 있어 전체 결과로 보지 마세요.',
  not_checked: '아직 조회 안 함(not_checked) - 승인된 공개 조회 대상 패키지가 없어 조회하지 않았습니다. 취약점이 없다는 뜻이 아닙니다.',
  not_configured: '조회 준비 미완료(not_configured) - 조회 대상 프로젝트 설정이 필요합니다. 설정은 담당자가 준비합니다. 취약점이 없다는 뜻이 아닙니다.',
  unverifiable: 'lock 파일 확인 불가(unverifiable) - 설치 목록을 확인할 수 없습니다. 취약점이 없다는 뜻이 아닙니다.',
};
const PACKAGE_STATUS_TEXT = {
  known_vulnerabilities: '알려진 항목 있음(known_vulnerabilities) - 알려진 취약점이 있습니다.',
  none_found: '알려진 항목 없음(none_found) - 조회 시각에 OSV 조회 범위에서 알려진 항목이 없다는 뜻이며, 안전을 보장하지 않습니다.',
  unverifiable: '조회 확인 불가(unverifiable) - 취약점이 없다는 뜻이 아닙니다.',
};

function packageRow(pkg) {
  const findings = Array.isArray(pkg.vulnerabilities) ? pkg.vulnerabilities.filter(isRecord) : [];
  let status = Object.prototype.hasOwnProperty.call(PACKAGE_STATUS_TEXT, pkg.status) ? pkg.status : 'unverifiable';
  // 상태와 받은 항목이 서로 맞지 않으면 "없음"이나 "있음"으로 단정하지 않는다.
  if ((status === 'none_found' && findings.length > 0) || (status === 'known_vulnerabilities' && findings.length === 0)) status = 'unverifiable';
  const text = status === 'unverifiable' && findings.length > 0
    ? '일부 확인·전체 조회 확인 불가(unverifiable) - 받은 항목은 아래에 그대로 표시합니다.' : PACKAGE_STATUS_TEXT[status];
  const name = readText(pkg.name) || '이름 확인 불가';
  const version = readText(pkg.version) || '버전 확인 불가';
  const row = make('li', null, { 'data-student-package-name': name, 'data-student-package-version': version, 'data-student-package-status': status });
  row.appendChild(make('p', '패키지: ' + name));
  row.appendChild(make('p', '설치된 정확한 버전: ' + version));
  row.appendChild(make('p', '조회 상태: ' + text));
  if (findings.length > 0) {
    const ul = make('ul', null, { 'aria-label': name + ' 알려진 취약점' });
    for (const finding of findings) ul.appendChild(make('li', (readText(finding.id) || 'ID 확인 불가') + ' (수정 시각 ' + (readText(finding.modified) || '확인 불가') + ')'));
    row.appendChild(ul);
  }
  row.appendChild(make('p', '출처: ' + (readText(pkg.source) || '확인 불가')));
  row.appendChild(make('p', '조회 시각: ' + formatTime(pkg.checkedAt)));
  return row;
}

function buildVulnerabilitiesView(input) {
  // 호출될 때마다 새 DOM 을 만들므로 조회 중·취소·오류 화면에 이전 표가 남지 않는다.
  const source = isRecord(input) ? input : {};
  const root = make('div', null, { 'data-student-vulnerabilities': 'root', 'aria-label': '설치 패키지 취약점 조회 결과' });
  const retry = '다시 조회하려면 「설치 패키지 조회」 버튼을 직접 누르세요. 자동으로 다시 조회하지 않습니다.';

  if (source.status === 'idle') {
    root.appendChild(make('p', '조회 전입니다. 「설치 패키지 조회」 버튼을 직접 누르세요.', { 'data-student-scan': 'idle', role: 'status' }));
    return root;
  }
  if (source.status === 'loading') {
    root.appendChild(make('p', '조회 중입니다. 결과는 아직 확인되지 않았습니다.', { 'data-student-scan': 'loading', role: 'status' }));
    return root;
  }
  if (source.status === 'error') {
    const error = safeError(source.error, '패키지 조회를 확인할 수 없습니다.');
    const cancelled = ['CANCELLED', 'REQUEST_CANCELLED'].includes(error.code);
    root.appendChild(make('p', (cancelled ? '조회 취소됨: ' : '조회 실패: ') + error.message, { 'data-student-scan': 'error', role: 'alert' }));
    root.appendChild(make('p', '오류 코드: ' + error.code));
    root.appendChild(make('p', '취약점 유무를 확인하지 못했습니다. 취약점이 없다는 뜻이 아닙니다. ' + retry));
    return root;
  }
  const data = source.status === 'ok' && isRecord(source.data) ? source.data : null;
  if (!data || !Object.prototype.hasOwnProperty.call(SCAN_STATUS_TEXT, data.status) || !Array.isArray(data.packages)) {
    root.appendChild(make('p', '조회 결과 확인 불가: 응답 형식이 맞지 않습니다. 취약점이 없다는 뜻이 아닙니다.', { 'data-student-scan': 'unverified', role: 'alert' }));
    root.appendChild(make('p', retry));
    return root;
  }

  root.appendChild(make('p', '연결 상태: ' + modeText(source.mode || 'unknown')));
  root.appendChild(make('p', '전체 조회 상태: ' + SCAN_STATUS_TEXT[data.status], { 'data-student-scan': data.status, role: 'status' }));
  if (readText(data.code)) root.appendChild(make('p', '상태 코드: ' + data.code));
  // lock 파일 정보는 전달된 경우에만 표시한다(설정 전·확인 불가 상태에는 값이 없다).
  if (Number.isInteger(data.lockfileVersion)) root.appendChild(make('p', 'lock 파일 버전(lockfileVersion): ' + data.lockfileVersion));
  if (readText(data.lockfileHash)) root.appendChild(make('p', 'lock 파일 해시(lockfileHash): ' + data.lockfileHash));
  root.appendChild(make('p', '전체 조회 시각(checkedAt): ' + formatTime(data.checkedAt)));
  if (isRecord(data.excluded) && Number.isInteger(data.excluded.count)) root.appendChild(make('p', '조회하지 않은 패키지: ' + data.excluded.count + '개 (이 패키지의 취약점 유무는 확인하지 않았습니다)'));

  const packages = data.packages.filter(isRecord);
  if (packages.length > 0) {
    root.appendChild(make('p', '아래 버전은 ^1.2.0 같은 범위가 아니라, package-lock.json 과 설치된 node_modules 의 정보를 대조한 정확한 설치 버전입니다.'));
    const list = make('ul', null, { 'aria-label': '패키지별 조회 결과' });
    for (const pkg of packages) list.appendChild(packageRow(pkg));
    root.appendChild(list);
  } else {
    root.appendChild(make('p', '표시할 패키지 결과가 없습니다. 취약점이 없다는 뜻이 아닙니다.'));
  }
  return root;
}

export function createStudentView() {
  return {
    // 매번 새 DOM 을 만들어 돌려주므로 이전 사용자·기기·세션 표시는 남지 않는다.
    renderIdentity(input) {
      const source = isRecord(input) ? input : {};
      return buildIdentityView({ me: source.me, devices: source.devices, sessions: source.sessions });
    },
    renderDecision(input) { return buildDecisionView(input); },
    renderEvents(input) { return buildEventsView(input, 1); },
    renderStatus(input) { return buildStatusView(input); },
    renderVulnerabilities(input) { return buildVulnerabilitiesView(input); },
    renderAiConnection(input) { return buildAiConnectionView(input); },
    renderExplanation(input) { return buildExplanationView(input); },
    renderAction(input) { return buildActionView(input); },
  };
}
