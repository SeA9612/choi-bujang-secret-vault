import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deploymentIdentity } from '../scripts/deployment-identity.mjs';
import { runAttackChecks } from '../src/attack-check.mjs';

const config = {
  step: 3,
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
    step: 3,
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

test('step 3 attack check: no login and forged tokens are refused', async () => {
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

  assert.deepEqual(results.map(r => r.attackId), ['static_note_read', 'anonymous_list_read',
    'anonymous_item_read', 'anonymous_write', 'forged_token_read', 'malformed_token_read']);
  assert.match(results[0].observed, /보이지 않음 \(HTTP 404\)/u);
  for (const r of results.slice(1)) assert.match(r.observed, /HTTP 401/u);
  for (const r of results.slice(1, 3).concat(results.slice(4))) assert.match(r.observed, /거부함 \(HTTP 401\).*메모 자료 없음/u);
  for (const r of results) {
    assert.deepEqual(Object.keys(r), ['attackId', 'expected', 'observed']);
    assert.ok(r.expected.length <= 300 && r.observed.length <= 300);
    assert.doesNotMatch(JSON.stringify(r), /eyJ|@|Bearer|T1|B1/u);
  }
});

test('step 3 attack check: leaks are reported without note contents', async () => {
  const results = await withFetch(async (url, init) => {
    if (String(url).endsWith('/data.json')) return json({ sampleMarker: 'SAMPLE_NOTE_1', notes: [{ title: 'T1' }] });
    if (init.method === 'POST') return json({ id: 'new-id-123' }, 201);
    return json({ notes: [{ id: '1', title: 'T1', body: 'B1' }] });
  }, () => runAttackChecks(config));
  assert.match(results[0].observed, /남아 있음 \(HTTP 200\)/u);
  assert.match(results[1].observed, /메모 자료가 있음 \(HTTP 200\)/u);
  assert.match(results[3].observed, /만들어졌을 수 있음 \(HTTP 201\)/u);
  assert.match(results[4].observed, /메모 자료가 있음/u);
  assert.doesNotMatch(JSON.stringify(results), /T1|B1|new-id-123/u);
});

test('attack check rejects other steps and a missing issuer', async () => {
  await assert.rejects(() => runAttackChecks({ ...config, step: 2 }));
  await assert.rejects(() => runAttackChecks({ ...config, step: 1 }));
  await assert.rejects(() => runAttackChecks({ ...config, identityProvider: null }));
});
