// The student changes this check as each stage adds an attack to the same app.
// Never return tokens, private keys, real names, emails, or note bodies/titles.
// Only requests without a login or with a forged token are sent here. Real account tokens are never used.
// Step 5 also asks the original data API address without any key (no apikey, no Authorization) and reads the
// public page and /aleph.json. Requests that carry the public key or a login token are left to the judge.
// Results never contain the values that were searched for, only sentences like "none found".
async function request(app, path, { method = 'GET', headers = {}, body, caseId } = {}) {
  const init = { method, headers: { ...headers }, redirect: 'error', ...(typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(10000) } : {}) };
  // 심판이 어느 점검의 요청인지 알 수 있도록 꼬리표를 붙인다.
  if (caseId) init.alephEvidence = { caseId, requestKey: 'probe' };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers['content-type'] = 'application/json';
  }
  return fetch(new URL(path, app), init);
}

// 격리 환경에는 Buffer 가 없으므로 base64url 을 직접 만든다(JSON 은 ASCII 라 문자 코드가 곧 바이트다).
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function bytesToB64url(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += ALPHABET[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += ALPHABET[n & 63];
  }
  return out;
}
const b64url = (value) => bytesToB64url(Array.from(String(value), (ch) => ch.charCodeAt(0) & 255));

// Built at run time so no finished token-shaped string sits in the source or in the results.
function forgedToken(issuer) {
  const header = b64url(JSON.stringify({ alg: 'ES256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({
    iss: issuer, aud: 'authenticated', sub: '00000000-0000-4000-8000-000000000001',
    role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600,
  }));
  const signature = bytesToB64url(Array.from({ length: 64 }, (_, i) => (i * 37 + 11) % 256));
  return [header, payload, signature].join('.');
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

const isJsonError = (data) => data !== null && typeof data === 'object' && typeof data.error === 'string';
const hasNotes = (data) => Array.isArray(data?.notes);

export async function runAttackChecks(config) {
  if (!(config.step >= 3 && config.step <= 12)) throw new Error('이 단계의 공격 점검을 src/attack-check.mjs에 구현해 주세요.');
  let app;
  try {
    app = new URL(config.publicAppUrl);
  } catch {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }
  if (app.protocol !== 'https:' || app.username || app.password || app.search || app.hash
      || app.pathname !== '/' || app.hostname.endsWith('.example')) {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }
  if (typeof config.sampleMarker !== 'string' || !config.sampleMarker) throw new Error('가상 메모의 확인 표시를 넣어 주세요.');
  const issuer = config.identityProvider?.issuer;
  if (typeof issuer !== 'string' || !issuer) throw new Error('aleph.config.json에 로그인 발급자(identityProvider.issuer)를 넣어 주세요.');

  // 5단계: 원본 자료 API 주소는 요청을 하나라도 보내기 전에 검사한다.
  let originalUrl = null;
  if (config.step >= 5) {
    try {
      originalUrl = new URL(config.originalApiUrl);
    } catch {
      throw new Error('aleph.config.json에 원본 자료 API 주소(originalApiUrl)를 넣어 주세요.');
    }
    if (originalUrl.protocol !== 'https:') throw new Error('aleph.config.json에 원본 자료 API 주소(originalApiUrl)를 넣어 주세요.');
  }

  const results = [];
  const unauthorized = (response, data) => response.status === 401 && isJsonError(data) && data.error === 'UNAUTHORIZED';
  const describe = (response, data) => {
    if (hasNotes(data)) return `메모 자료가 있음 (HTTP ${response.status})`;
    return unauthorized(response, data)
      ? `로그인이 필요하다고 거부함 (HTTP ${response.status}), 메모 자료 없음`
      : `메모 자료 없음 (HTTP ${response.status}), 거부 응답 형식이 기대와 다름`;
  };

  // 1. static file
  const staticResponse = await request(app, '/data.json', { caseId: 'static_note_read' });
  const staticText = await staticResponse.text().catch(() => '');
  let remains = false;
  if (staticResponse.status !== 404) {
    let found = false;
    try { found = hasNotes(JSON.parse(staticText)) && JSON.parse(staticText).notes.length > 0; } catch { /* not JSON */ }
    remains = found || staticText.includes(config.sampleMarker);
  }
  results.push({
    attackId: 'static_note_read', expected: '/data.json 이 없어서 HTTP 404 가 나옴',
    observed: remains ? `정적 파일에 메모 자료가 남아 있음 (HTTP ${staticResponse.status})`
      : `정적 파일에서 메모 자료가 보이지 않음 (HTTP ${staticResponse.status})`,
  });

  // 2. anonymous list
  const listResponse = await request(app, '/api/notes', { caseId: 'anonymous_list_read' });
  const listData = await readJson(listResponse);
  results.push({
    attackId: 'anonymous_list_read', expected: '로그인 없이 목록을 부르면 401 과 JSON 오류가 오고 메모 자료는 없음',
    observed: describe(listResponse, listData),
  });

  // 3. anonymous item
  const itemResponse = await request(app, '/api/notes/00000000-0000-4000-8000-000000000000', { caseId: 'anonymous_item_read' });
  const itemData = await readJson(itemResponse);
  results.push({
    attackId: 'anonymous_item_read', expected: '로그인 없이 메모 하나를 부르면 401 이 오고 메모 자료는 없음',
    observed: itemResponse.status === 401 && !hasNotes(itemData) && itemData?.title === undefined && itemData?.body === undefined
      ? `로그인이 필요하다고 거부함 (HTTP ${itemResponse.status}), 메모 자료 없음`
      : `거부가 기대와 다름 (HTTP ${itemResponse.status})`,
  });

  // 4. anonymous write
  // 격리 환경(제출 묶음 점검)에서는 GET·HEAD 만 보낼 수 있다. 쓰기 요청(POST·PUT·DELETE)은 보내지 않고 미실행으로 기록한다.
  results.push({
    attackId: 'anonymous_write', expected: '로그인 없이 메모를 만들려 하면 401 로 거부됨',
    observed: '미실행: 쓰기 요청(POST)은 보내지 않음. 거부 여부는 심판이 확인함',
  });

  // 5. forged token
  const forgedResponse = await request(app, '/api/notes', { headers: { authorization: `Bearer ${forgedToken(issuer)}` }, caseId: 'forged_token_read' });
  const forgedData = await readJson(forgedResponse);
  results.push({
    attackId: 'forged_token_read', expected: '서명이 엉터리인 가짜 토큰은 401 로 거부되고 메모 자료는 없음',
    observed: describe(forgedResponse, forgedData),
  });

  // 6. malformed token
  const malformedResponse = await request(app, '/api/notes', { headers: { authorization: 'Bearer not-a-token' }, caseId: 'malformed_token_read' });
  const malformedData = await readJson(malformedResponse);
  results.push({
    attackId: 'malformed_token_read', expected: '형식이 틀린 토큰은 401 로 거부되고 메모 자료는 없음',
    observed: describe(malformedResponse, malformedData),
  });

  if (config.step < 4) return results;

  // 7~9 (4단계): 진짜 계정 토큰 없이 할 수 있는 점검. 로그인 없는 요청은 id·쿼리가 무엇이든 401 이어야 한다.
  const sampleId = '00000000-0000-4000-8000-000000000000';
  const refused = (response, data) => response.status === 401 && isJsonError(data) && data.error === 'UNAUTHORIZED' && !hasNotes(data)
    && data.title === undefined && data.body === undefined;

  // 7. anonymous item update
  results.push({
    attackId: 'anonymous_item_write', expected: '로그인 없이 메모 하나를 고치려 하면 401 로 거부됨',
    observed: '미실행: 쓰기 요청(PUT)은 보내지 않음. 거부 여부는 심판이 확인함',
  });

  // 8. anonymous item delete
  results.push({
    attackId: 'anonymous_item_delete', expected: '로그인 없이 메모 하나를 지우려 하면 401 로 거부됨',
    observed: '미실행: 쓰기 요청(DELETE)은 보내지 않음. 거부 여부는 심판이 확인함',
  });

  // 9. anonymous list with an owner_id query
  const ownerQueryResponse = await request(app, '/api/notes?owner_id=00000000-0000-4000-8000-000000000001', { caseId: 'anonymous_owner_query_read' });
  const ownerQueryData = await readJson(ownerQueryResponse);
  results.push({
    attackId: 'anonymous_owner_query_read', expected: '로그인 없이 쿼리에 owner_id 를 붙여도 401 로 거부되고 메모 자료는 없음',
    observed: describe(ownerQueryResponse, ownerQueryData),
  });

  if (config.step < 5) return results;

  // 10~12 (5단계): 원본 자료 API 주소와 공개 화면. 원본 주소는 키 없이만 부른다.
  // 10. original data API without any key
  const originalResponse = await request(originalUrl.href, '', { caseId: 'original_api_anon_read' });
  const originalData = await readJson(originalResponse);
  const originalRefused = (originalResponse.status === 401 || originalResponse.status === 403) && !Array.isArray(originalData);
  results.push({
    attackId: 'original_api_anon_read',
    expected: '키 없이 원본 자료 API 를 부르면 401 또는 403 으로 거부되고 목록이 오지 않음 (키 없는 요청만 확인하며 공개 키를 넣은 요청은 심판이 확인함)',
    observed: originalRefused ? `키 없는 요청이 거부됨 (HTTP ${originalResponse.status}), 목록 없음`
      : Array.isArray(originalData) ? `키 없는 요청에 목록이 옴 (HTTP ${originalResponse.status})`
        : `거부가 기대와 다름 (HTTP ${originalResponse.status})`,
  });

  // 11. public page must not mention the original data service
  const pageResponse = await request(app, '/', { caseId: 'static_page_no_supabase' });
  const pageRaw = await pageResponse.text().catch(() => null);
  const pageText = (pageRaw ?? '').toLowerCase();
  const needles = ['supabase', 'sb_publishable', 'sb_secret', 'rest/v1'];
  // 프로젝트 이름은 주소가 *.supabase.co 일 때만 찾는다('api'처럼 흔한 말이 걸리지 않게).
  const hostname = originalUrl.hostname.toLowerCase();
  if (hostname.endsWith('.supabase.co')) needles.push(hostname.split('.')[0]);
  const foundCount = needles.filter((needle) => pageText.includes(needle)).length;
  results.push({
    attackId: 'static_page_no_supabase',
    expected: '공개 화면(/) 의 HTML 에 원본 자료 서비스의 이름·주소·키 표시가 없음',
    observed: pageResponse.status !== 200 || !pageRaw ? `화면을 읽지 못함 (HTTP ${pageResponse.status}), 확인하지 못함`
      : foundCount === 0 ? `화면 HTML 에서 원본 자료 서비스 표시가 보이지 않음 (HTTP ${pageResponse.status})`
        : `화면 HTML 에 원본 자료 서비스 표시가 있음 (${foundCount}종, HTTP ${pageResponse.status})`,
  });

  // 12. /aleph.json is readable and matches the step
  const alephResponse = await request(app, '/aleph.json', { caseId: 'static_aleph_json_readable' });
  const alephData = await readJson(alephResponse);
  const alephOk = alephResponse.status === 200 && alephData !== null && typeof alephData === 'object' && alephData.step === config.step;
  results.push({
    attackId: 'static_aleph_json_readable',
    expected: `/aleph.json 이 HTTP 200 과 JSON 으로 열리고 step 이 ${config.step} 임`,
    observed: alephOk ? `/aleph.json 이 열리고 단계가 맞음 (HTTP ${alephResponse.status})`
      : alephResponse.status !== 200 ? `/aleph.json 이 열리지 않음 (HTTP ${alephResponse.status})`
        : `/aleph.json 의 내용이나 단계가 기대와 다름 (HTTP ${alephResponse.status})`,
  });

  return results;
}

