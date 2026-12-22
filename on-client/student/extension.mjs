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
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
