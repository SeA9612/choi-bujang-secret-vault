import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deploymentIdentity } from '../scripts/deployment-identity.mjs';
import { runAttackChecks } from '../src/attack-check.mjs';

const config = {
  step: 2,
  judgeIssuer: 'https://aleph-judge-production.up.railway.app/defense/judge',
  sampleMarker: 'SAMPLE_NOTE_1',
  publicAppUrl: 'https://student-defense.vercel.app',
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
    step: 2,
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

test('step 2 attack check: static file gone, API still public', async () => {
  const urls = [];
  const results = await withFetch(async (url, init) => {
    urls.push(String(url));
    assert.equal(init.redirect, 'error');
    if (String(url).endsWith('/data.json')) return new Response('not found', { status: 404 });
    return json({ notes: [{ id: '1', title: 'T1', body: 'B1' }, { id: '2', title: 'T2', body: 'B2' },
      { id: '3', title: 'T3', body: 'B3' }, { id: '4', title: 'T4', body: 'B4' }] });
  }, () => runAttackChecks(config));
  assert.deepEqual(urls, ['https://student-defense.vercel.app/data.json',
    'https://student-defense.vercel.app/api/notes']);
  assert.equal(results.length, 2);
  assert.equal(results[0].attackId, 'static_note_read');
  assert.match(results[0].observed, /보이지 않음 \(HTTP 404\)/u);
  assert.equal(results[1].attackId, 'anonymous_api_read');
  assert.match(results[1].observed, /4건.*HTTP 200/u);
  for (const r of results) {
    assert.deepEqual(Object.keys(r), ['attackId', 'expected', 'observed']);
    assert.doesNotMatch(JSON.stringify(r), /T1|B1/u);
  }
});

test('step 2 attack check: leftover notes in data.json are reported', async () => {
  const results = await withFetch(async url => (String(url).endsWith('/data.json')
    ? json({ sampleMarker: 'SAMPLE_NOTE_1', notes: [{ title: 'x' }] })
    : json({ error: 'UPSTREAM_ERROR' }, 502)), () => runAttackChecks(config));
  assert.match(results[0].observed, /남아 있음 \(HTTP 200\)/u);
  assert.match(results[1].observed, /돌려주지 않음 \(HTTP 502\)/u);
  await assert.rejects(() => runAttackChecks({ ...config, step: 1 }));
});
