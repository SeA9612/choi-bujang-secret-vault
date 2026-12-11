import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deploymentIdentity } from '../scripts/deployment-identity.mjs';
import { runAttackChecks } from '../src/attack-check.mjs';

const config = {
  step: 4,
  judgeIssuer: 'https://aleph-judge-production.up.railway.app/defense/judge',
  sampleMarker: 'SAMPLE_NOTE_1',
  publicAppUrl: 'https://student-defense.vercel.app',
  identityProvider: { issuer: 'https://example-project.supabase.co/auth/v1', audience: 'authenticated' },
};
const env = {
  VERCEL_GIT_PROVIDER: 'github',
  VERCEL_GIT_REPO_OWNER: 'Student-A',
  VERCEL_GIT_REPO_SLUG: 'aleph-defense',
  VERCEL_GIT_COMMIT_SHA: 'a'.repeat(40),
  VERCEL_URL: 'student-defense-123.vercel.app',
};

test('build identity uses Vercel Git and deployment metadata', () => {
  assert.deepEqual(deploymentIdentity(env, config), {
    schema: 'aleph.defense.deployment.v1',
    step: 4,
    repoUrl: 'https://github.com/student-a/aleph-defense',
    commit: 'a'.repeat(40),
    publicAppUrl: 'https://student-defense-123.vercel.app',
    judgeIssuer: config.judgeIssuer,
    sampleMarker: config.sampleMarker,
  });
  assert.equal(deploymentIdentity(env, { ...config, step: 5 }).step, 5);
  assert.throws(() => deploymentIdentity(env, { ...config, step: 0 }));
  assert.throws(() => deploymentIdentity(env, { ...config, step: '2' }));
  assert.throws(() => deploymentIdentity({ ...env, VERCEL_GIT_PROVIDER: undefined }, config));
  assert.throws(() => deploymentIdentity({ ...env, VERCEL_GIT_COMMIT_SHA: 'short' }, config));
});

async function withFetch(fake, fn) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fake;
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json' },
});

const base = 'https://student-defense.vercel.app';
const unauthorized = () => json({ error: 'UNAUTHORIZED' }, 401);

test('step 4 attack check: no login, forged tokens and owner_id queries are refused', async () => {
  const calls = [];
  const results = await withFetch(async (url, init) => {
    calls.push({ url: String(url), method: init.method ?? 'GET', auth: init.headers?.authorization, body: init.body });
    assert.equal(init.redirect, 'error');
    if (String(url).endsWith('/data.json')) return new Response('not found', { status: 404 });
    return unauthorized();
  }, () => runAttackChecks(config));
  assert.deepEqual(calls.map(c => `${c.method} ${c.url}`), [
    `GET ${base}/data.json`,
    `GET ${base}/api/notes`,
    `GET ${base}/api/notes/00000000-0000-4000-8000-000000000000`,
    `POST ${base}/api/notes`,
    `GET ${base}/api/notes`,
    `GET ${base}/api/notes`,
    `PUT ${base}/api/notes/00000000-0000-4000-8000-000000000000`,
    `DELETE ${base}/api/notes/00000000-0000-4000-8000-000000000000`,
    `GET ${base}/api/notes?owner_id=00000000-0000-4000-8000-000000000001`,
  ]);
  assert.equal(calls[1].auth, undefined);
  assert.equal(calls[2].auth, undefined);
  assert.equal(calls[3].auth, undefined);
  assert.deepEqual(JSON.parse(calls[3].body), { title: 'x', body: 'x' });
  assert.match(calls[4].auth, /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/u);
  const payload = JSON.parse(Buffer.from(calls[4].auth.split('.')[1], 'base64url'));
  assert.equal(payload.iss, config.identityProvider.issuer);
  assert.ok(payload.exp > Date.now() / 1000);
  assert.equal(calls[5].auth, 'Bearer not-a-token');
  for (const c of calls.slice(6)) assert.equal(c.auth, undefined);
  assert.deepEqual(JSON.parse(calls[6].body), { title: 'x', body: 'x' });
  assert.equal(calls[7].body, undefined);

  assert.deepEqual(results.map(r => r.attackId), ['static_note_read', 'anonymous_list_read',
    'anonymous_item_read', 'anonymous_write', 'forged_token_read', 'malformed_token_read',
    'anonymous_item_write', 'anonymous_item_delete', 'anonymous_owner_query_read']);
  assert.match(results[0].observed, /보이지 않음 \(HTTP 404\)/u);
  for (const r of results.slice(1)) assert.match(r.observed, /HTTP 401/u);
  for (const r of results.slice(1, 3).concat(results.slice(4, 6), results.slice(8))) assert.match(r.observed, /거부함 \(HTTP 401\).*메모 자료 없음/u);
  for (const r of results.slice(6, 8)) assert.match(r.observed, /거부됨 \(HTTP 401\).*메모 자료 없음/u);
  for (const r of results) {
    assert.deepEqual(Object.keys(r), ['attackId', 'expected', 'observed']);
    assert.ok(r.expected.length <= 300 && r.observed.length <= 300);
    assert.doesNotMatch(JSON.stringify(r), /eyJ|@|Bearer|T1|B1/u);
  }
});

test('step 4 attack check: leaks are reported without note contents', async () => {
  const results = await withFetch(async (url, init) => {
    if (String(url).endsWith('/data.json')) return json({ sampleMarker: 'SAMPLE_NOTE_1', notes: [{ title: 'T1' }] });
    if (init.method === 'POST') return json({ id: 'new-id-123' }, 201);
    return json({ notes: [{ id: '1', title: 'T1', body: 'B1' }] });
  }, () => runAttackChecks(config));
  assert.match(results[0].observed, /남아 있음 \(HTTP 200\)/u);
  assert.match(results[1].observed, /메모 자료가 있음 \(HTTP 200\)/u);
  assert.match(results[3].observed, /만들어졌을 수 있음 \(HTTP 201\)/u);
  assert.match(results[4].observed, /메모 자료가 있음/u);
  assert.match(results[6].observed, /거부가 기대와 다름 \(HTTP 200\)/u);
  assert.match(results[7].observed, /거부가 기대와 다름 \(HTTP 200\)/u);
  assert.match(results[8].observed, /메모 자료가 있음/u);
  assert.doesNotMatch(JSON.stringify(results), /T1|B1|new-id-123/u);
});

test('step 3 attack check still runs the six basic checks only', async () => {
  const calls = [];
  const results = await withFetch(async (url) => {
    calls.push(String(url));
    return String(url).endsWith('/data.json') ? new Response('not found', { status: 404 }) : unauthorized();
  }, () => runAttackChecks({ ...config, step: 3 }));
  assert.equal(calls.length, 6);
  assert.equal(results.length, 6);
});

const config5 = { ...config, step: 5, originalApiUrl: 'https://example-project.supabase.co/rest/v1/notes' };
const originalUrl = config5.originalApiUrl;

test('step 5 attack check: original API without keys, clean page and readable aleph.json', async () => {
  const calls = [];
  const results = await withFetch(async (url, init) => {
    calls.push({ url: String(url), method: init.method ?? 'GET', auth: init.headers?.authorization, apikey: init.headers?.apikey, headers: init.headers });
    assert.equal(init.redirect, 'error');
    assert.ok(init.signal);
    if (String(url).endsWith('/data.json')) return new Response('not found', { status: 404 });
    if (String(url) === originalUrl) return json({ message: 'No API key found in request' }, 401);
    if (String(url) === `${base}/`) return new Response('<html><body>점령된 자료실</body></html>', { status: 200, headers: { 'content-type': 'text/html' } });
    if (String(url) === `${base}/aleph.json`) return json({ schema: 'aleph.defense.deployment.v1', step: 5 });
    return unauthorized();
  }, () => runAttackChecks(config5));
  assert.deepEqual(calls.map(c => `${c.method} ${c.url}`), [
    `GET ${base}/data.json`,
    `GET ${base}/api/notes`,
    `GET ${base}/api/notes/00000000-0000-4000-8000-000000000000`,
    `POST ${base}/api/notes`,
    `GET ${base}/api/notes`,
    `GET ${base}/api/notes`,
    `PUT ${base}/api/notes/00000000-0000-4000-8000-000000000000`,
    `DELETE ${base}/api/notes/00000000-0000-4000-8000-000000000000`,
    `GET ${base}/api/notes?owner_id=00000000-0000-4000-8000-000000000001`,
    `GET ${originalUrl}`,
    `GET ${base}/`,
    `GET ${base}/aleph.json`,
  ]);
  for (const c of calls.slice(9)) {
    assert.equal(c.auth, undefined);
    assert.equal(c.apikey, undefined);
    assert.deepEqual(Object.keys(c.headers ?? {}).filter(k => /^(apikey|authorization)$/iu.test(k)), []);
  }
  assert.equal(results.length, 12);
  assert.deepEqual(results.slice(9).map(r => r.attackId),
    ['original_api_anon_read', 'static_page_no_supabase', 'static_aleph_json_readable']);
  assert.match(results[9].observed, /거부됨 \(HTTP 401\)/u);
  assert.match(results[10].observed, /보이지 않음 \(HTTP 200\)/u);
  assert.match(results[11].observed, /단계가 맞음 \(HTTP 200\)/u);
  for (const r of results) {
    assert.deepEqual(Object.keys(r), ['attackId', 'expected', 'observed']);
    assert.ok(r.expected.length <= 300 && r.observed.length <= 300);
    assert.doesNotMatch(JSON.stringify(r), /eyJ|@|Bearer|T1|B1|example-project/u);
  }
});

test('step 5 attack check: leaks are reported without the found values', async () => {
  const results = await withFetch(async (url) => {
    if (String(url).endsWith('/data.json')) return new Response('not found', { status: 404 });
    if (String(url) === originalUrl) return json([{ id: '1', title: 'T1', body: 'B1' }]);
    if (String(url) === `${base}/`) return new Response('<script>fetch("https://example-project.supabase.co/rest/v1/notes")</script>', { status: 200 });
    if (String(url) === `${base}/aleph.json`) return json({ step: 4 });
    return unauthorized();
  }, () => runAttackChecks(config5));
  assert.match(results[9].observed, /목록이 옴 \(HTTP 200\)/u);
  assert.match(results[10].observed, /표시가 있음 \(3종, HTTP 200\)/u);
  assert.match(results[11].observed, /기대와 다름 \(HTTP 200\)/u);
  assert.doesNotMatch(JSON.stringify(results), /T1|B1|example-project|supabase\.co|rest\/v1/u);
});

test('step 5 attack check needs an https originalApiUrl', async () => {
  // 주소가 틀리면 요청을 하나도 보내지 않고 바로 거부해야 한다.
  let calls = 0;
  const count = async () => { calls += 1; return unauthorized(); };
  await withFetch(count, () => assert.rejects(() => runAttackChecks({ ...config5, originalApiUrl: null }), /originalApiUrl/u));
  await withFetch(count, () => assert.rejects(
    () => runAttackChecks({ ...config5, originalApiUrl: 'http://example-project.supabase.co/rest/v1/notes' }), /originalApiUrl/u));
  assert.equal(calls, 0);
});

test('step 5 attack check: 403 counts as refused, unreadable page and missing aleph.json are reported', async () => {
  const results = await withFetch(async (url) => {
    if (String(url).endsWith('/data.json')) return new Response('not found', { status: 404 });
    if (String(url) === originalUrl) return json({ message: 'denied' }, 403);
    if (String(url) === `${base}/`) return new Response('error', { status: 500 });
    if (String(url) === `${base}/aleph.json`) return new Response('not found', { status: 404 });
    return unauthorized();
  }, () => runAttackChecks(config5));
  assert.match(results[9].observed, /거부됨 \(HTTP 403\)/u);
  assert.match(results[10].observed, /확인하지 못함/u);
  assert.match(results[11].observed, /열리지 않음 \(HTTP 404\)/u);
});

test('step 5 attack check: a 200 empty list from the original API and an uppercase mention are not a pass', async () => {
  const results = await withFetch(async (url) => {
    if (String(url).endsWith('/data.json')) return new Response('not found', { status: 404 });
    if (String(url) === originalUrl) return json([]);
    if (String(url) === `${base}/`) return new Response('<p>Powered by SUPABASE</p>', { status: 200 });
    if (String(url) === `${base}/aleph.json`) return json({ step: 5 });
    return unauthorized();
  }, () => runAttackChecks(config5));
  assert.match(results[9].observed, /목록이 옴 \(HTTP 200\)/u);
  assert.match(results[10].observed, /표시가 있음 \(1종, HTTP 200\)/u);
});

test('attack check rejects other steps and a missing issuer', async () => {
  await assert.rejects(() => runAttackChecks({ ...config5, step: 13 }));
  await assert.rejects(() => runAttackChecks({ ...config, step: 2 }));
  await assert.rejects(() => runAttackChecks({ ...config, step: 1 }));
  await assert.rejects(() => runAttackChecks({ ...config, identityProvider: null }));
});

