// The student changes this check as each stage adds an attack to the same app.
// Never return tokens, private keys, real names, emails, or note bodies/titles.
// Only requests without a login or with a forged token are sent here. Real account tokens are never used.
async function request(app, path, { method = 'GET', headers = {}, body } = {}) {
  const init = { method, headers: { ...headers }, redirect: 'error', signal: AbortSignal.timeout(10000) };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers['content-type'] = 'application/json';
  }
  return fetch(new URL(path, app), init);
}

const b64url = (value) => Buffer.from(value).toString('base64url');

// Built at run time so no finished token-shaped string sits in the source or in the results.
function forgedToken(issuer) {
  const header = b64url(JSON.stringify({ alg: 'ES256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({
    iss: issuer, aud: 'authenticated', sub: '00000000-0000-4000-8000-000000000001',
    role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600,
  }));
  const signature = Buffer.from(Array.from({ length: 64 }, (_, i) => (i * 37 + 11) % 256)).toString('base64url');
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
  if (config.step !== 3 && config.step !== 4) throw new Error('이 단계의 공격 점검을 src/attack-check.mjs에 구현해 주세요.');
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

  const results = [];
  const unauthorized = (response, data) => response.status === 401 && isJsonError(data) && data.error === 'UNAUTHORIZED';
  const describe = (response, data) => {
    if (hasNotes(data)) return `메모 자료가 있음 (HTTP ${response.status})`;
    return unauthorized(response, data)
      ? `로그인이 필요하다고 거부함 (HTTP ${response.status}), 메모 자료 없음`
      : `메모 자료 없음 (HTTP ${response.status}), 거부 응답 형식이 기대와 다름`;
  };

  // 1. static file
  const staticResponse = await request(app, '/data.json');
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
  const listResponse = await request(app, '/api/notes');
  const listData = await readJson(listResponse);
  results.push({
    attackId: 'anonymous_list_read', expected: '로그인 없이 목록을 부르면 401 과 JSON 오류가 오고 메모 자료는 없음',
    observed: describe(listResponse, listData),
  });

  // 3. anonymous item
  const itemResponse = await request(app, '/api/notes/00000000-0000-4000-8000-000000000000');
  const itemData = await readJson(itemResponse);
  results.push({
    attackId: 'anonymous_item_read', expected: '로그인 없이 메모 하나를 부르면 401 이 오고 메모 자료는 없음',
    observed: itemResponse.status === 401 && !hasNotes(itemData) && itemData?.title === undefined && itemData?.body === undefined
      ? `로그인이 필요하다고 거부함 (HTTP ${itemResponse.status}), 메모 자료 없음`
      : `거부가 기대와 다름 (HTTP ${itemResponse.status})`,
  });

  // 4. anonymous write
  const writeResponse = await request(app, '/api/notes', { method: 'POST', body: { title: 'x', body: 'x' } });
  await writeResponse.text().catch(() => '');
  results.push({
    attackId: 'anonymous_write', expected: '로그인 없이 메모를 만들려 하면 401 로 거부됨',
    observed: writeResponse.status === 401 ? `쓰기가 거부됨 (HTTP ${writeResponse.status})`
      : writeResponse.status >= 200 && writeResponse.status < 300
        ? `로그인 없이 메모가 만들어졌을 수 있음 (HTTP ${writeResponse.status}), 점검용 메모를 직접 지워야 함`
        : `쓰기가 거부됐지만 401 이 아님 (HTTP ${writeResponse.status})`,
  });

  // 5. forged token
  const forgedResponse = await request(app, '/api/notes', { headers: { authorization: `Bearer ${forgedToken(issuer)}` } });
  const forgedData = await readJson(forgedResponse);
  results.push({
    attackId: 'forged_token_read', expected: '서명이 엉터리인 가짜 토큰은 401 로 거부되고 메모 자료는 없음',
    observed: describe(forgedResponse, forgedData),
  });

  // 6. malformed token
  const malformedResponse = await request(app, '/api/notes', { headers: { authorization: 'Bearer not-a-token' } });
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
  const putResponse = await request(app, `/api/notes/${sampleId}`, { method: 'PUT', body: { title: 'x', body: 'x' } });
  const putData = await readJson(putResponse);
  results.push({
    attackId: 'anonymous_item_write', expected: '로그인 없이 메모 하나를 고치려 하면 401 로 거부됨',
    observed: refused(putResponse, putData) ? `수정이 거부됨 (HTTP ${putResponse.status}), 메모 자료 없음`
      : `거부가 기대와 다름 (HTTP ${putResponse.status})`,
  });

  // 8. anonymous item delete
  const deleteResponse = await request(app, `/api/notes/${sampleId}`, { method: 'DELETE' });
  const deleteData = await readJson(deleteResponse);
  results.push({
    attackId: 'anonymous_item_delete', expected: '로그인 없이 메모 하나를 지우려 하면 401 로 거부됨',
    observed: refused(deleteResponse, deleteData) ? `삭제가 거부됨 (HTTP ${deleteResponse.status}), 메모 자료 없음`
      : `거부가 기대와 다름 (HTTP ${deleteResponse.status})`,
  });

  // 9. anonymous list with an owner_id query
  const ownerQueryResponse = await request(app, '/api/notes?owner_id=00000000-0000-4000-8000-000000000001');
  const ownerQueryData = await readJson(ownerQueryResponse);
  results.push({
    attackId: 'anonymous_owner_query_read', expected: '로그인 없이 쿼리에 owner_id 를 붙여도 401 로 거부되고 메모 자료는 없음',
    observed: describe(ownerQueryResponse, ownerQueryData),
  });

  return results;
}
