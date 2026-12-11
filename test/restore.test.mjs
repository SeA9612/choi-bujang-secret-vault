import assert from 'node:assert/strict';
import test from 'node:test';
import { noteSha256, restoreOne, saveBackup } from '../src/restore.mjs';

// 메모리 안의 가짜 DB. 실제 DB·네트워크·비밀값을 쓰지 않는다.
function fakeDb(seed = {}) {
  const tables = { notes: new Map(), notes_backup: new Map(), notes_restore_audit: [], ...seed };
  const from = (name) => {
    const store = tables[name];
    const filters = [];
    let op = null; let payload = null; let upsertKey = 'id';
    const rows = () => (store instanceof Map ? [...store.values()] : store).filter(r => filters.every(([k, v]) => r[k] === v));
    const run = () => {
      if (op === 'insert') {
        if (store instanceof Map) { if (store.has(payload.id)) return { error: { code: '23505' } }; store.set(payload.id, { ...payload }); }
        else store.push({ ...payload });
        return { error: null };
      }
      if (op === 'upsert') { store.set(payload[upsertKey], { ...payload }); return { error: null }; }
      if (op === 'update') { for (const r of rows()) Object.assign(r, payload); return { error: null }; }
      return { data: rows(), error: null };
    };
    const api = {
      select() { return api; }, eq(k, v) { filters.push([k, v]); return api; },
      insert(p) { op = 'insert'; payload = p; return api; }, update(p) { op = 'update'; payload = p; return api; },
      upsert(p, o) { op = 'upsert'; payload = p; upsertKey = o?.onConflict ?? 'id'; return api; },
      maybeSingle() { const { data } = run(); return Promise.resolve({ data: data[0] ?? null, error: null }); },
      then(resolve, reject) { return Promise.resolve(run()).then(resolve, reject); },
    };
    return api;
  };
  return { from, tables };
}

const ID = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const A = '33333333-3333-4333-8333-333333333333';
const original = { id: ID, owner_id: B, title: '시험 메모', body: '가상 내용' };

async function seeded() {
  const db = fakeDb();
  db.tables.notes.set(ID, { ...original });
  assert.equal(await saveBackup(db, original), true);
  return db;
}

test('tampered memo is restored: id, owner and content hash match the backup', async () => {
  const db = await seeded();
  db.tables.notes.get(ID).body = '변조됨';
  const result = await restoreOne(db, { userId: B, id: ID });
  assert.equal(result.status, 200);
  assert.equal(result.payload.restored, true);
  assert.equal(noteSha256(db.tables.notes.get(ID)), noteSha256(original));
  assert.equal(db.tables.notes_restore_audit.at(-1).outcome, 'restored_from_tampered');
});

test('deleted memo is restored with the same id and owner; other memos stay', async () => {
  const db = await seeded();
  const other = { id: '44444444-4444-4444-8444-444444444444', owner_id: A, title: '다른', body: '다른 메모' };
  db.tables.notes.set(other.id, { ...other });
  db.tables.notes.delete(ID);
  const result = await restoreOne(db, { userId: B, id: ID });
  assert.equal(result.status, 200);
  assert.deepEqual(db.tables.notes.get(ID), original);
  assert.deepEqual(db.tables.notes.get(other.id), other);
});

test('dry run changes nothing and reports what would change', async () => {
  const db = await seeded();
  db.tables.notes.get(ID).title = '변조됨';
  const result = await restoreOne(db, { userId: B, id: ID, dryRun: true });
  assert.equal(result.payload.before, 'tampered');
  assert.equal(db.tables.notes.get(ID).title, '변조됨');
});

test('no backup, other owner, or unverified backup stops without writing', async () => {
  const db = await seeded();
  db.tables.notes.get(ID).body = '변조됨';
  assert.equal((await restoreOne(db, { userId: A, id: ID })).status, 404);
  assert.equal((await restoreOne(db, { userId: B, id: '55555555-5555-4555-8555-555555555555' })).status, 404);
  db.tables.notes_backup.get(ID).body = '사본이 바뀜';
  const result = await restoreOne(db, { userId: B, id: ID });
  assert.equal(result.status, 409);
  assert.equal(result.payload.error, 'BACKUP_UNVERIFIED');
  assert.equal(db.tables.notes.get(ID).body, '변조됨');
});
