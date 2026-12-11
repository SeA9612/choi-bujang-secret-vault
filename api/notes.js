import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../src/verify-login.mjs';
import { saveBackup } from '../src/restore.mjs';

// 4단계: 로그인한 사용자는 자기 메모만 읽고 쓴다.
// - 누가 요청했는지는 createLoginVerifier가 검증한 결과의 userId만 믿는다.
//   요청 본문·쿼리·헤더에 실린 userId/owner_id/role 같은 값은 읽지 않는다.
// - 로그인 확인이 어떤 메서드 판정·DB 접근보다 먼저다. 로그인 없는 요청은 항상 401.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const ALLOW_COLLECTION = 'GET, POST';
const ALLOW_ITEM = 'GET, PUT, DELETE';
const TITLE_MAX = 200;
const BODY_MAX = 5000;

let cachedVerifier = null;
let cachedDb = null;

// 검사기는 처음 필요할 때 한 번 만들고 재사용한다. 실패하면 캐시하지 않고 null.
function getVerifier() {
  if (cachedVerifier) return cachedVerifier;
  try {
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!process.env.SUPABASE_URL || !key) return null;
    const config = JSON.parse(readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8'));
    cachedVerifier = createLoginVerifier({ config, supabaseSecretKey: key });
    return cachedVerifier;
  } catch {
    return null;
  }
}

function getDb() {
  if (cachedDb) return cachedDb;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  cachedDb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedDb;
}

function send(response, status, payload) {
  return response.status(status).json(payload);
}

function fail(response, status, code) {
  return send(response, status, { error: code });
}

// 쿼리의 id. 없으면 undefined, 형식이 틀리면 null.
function readId(request) {
  let raw = request.query?.id;
  if (request.query === undefined && typeof request.url === 'string') {
    try {
      const all = new URL(request.url, 'http://localhost').searchParams.getAll('id');
      raw = all.length > 1 ? all : all[0];
    } catch { return null; }
  }
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string' || !UUID.test(raw)) return null;
  return raw.toLowerCase();
}

// request.body는 객체·문자열·Buffer로 오거나, 잘못된 JSON이면 접근할 때 예외가 날 수 있다.
function readBody(request) {
  let body;
  try { body = request.body; } catch { return null; }
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { return null; }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  return body;
}

function readNoteInput(body) {
  if (!body) return null;
  const { title, body: text } = body;
  if (typeof title !== 'string' || typeof text !== 'string') return null;
  const trimmed = title.trim();
  if (trimmed.length < 1 || trimmed.length > TITLE_MAX) return null;
  if (text.length < 1 || text.length > BODY_MAX) return null;
  // 길이 검사에만 trim을 쓰고, 저장은 보낸 값 그대로 한다(보낸 값과 읽은 값이 같아야 한다).
  if (title.length > TITLE_MAX) return null;
  return { title, body: text };
}

const pick = ({ id, title, body }) => ({ id, title, body });

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');

  const authorization = request.headers?.authorization;
  if (typeof authorization !== 'string' || !authorization) {
    response.setHeader('WWW-Authenticate', 'Bearer');
    return fail(response, 401, 'UNAUTHORIZED');
  }

  const verify = getVerifier();
  const db = verify ? getDb() : null;
  // 설정 오류면 로그인 여부를 확인할 수 없으므로 자료를 내보내지 않고 500으로 끝낸다.
  if (!verify || !db) return fail(response, 500, 'SERVER_NOT_CONFIGURED');

  let login = null;
  try { login = await verify(authorization); } catch { login = null; }
  if (!login || typeof login.userId !== 'string' || !login.userId) {
    response.setHeader('WWW-Authenticate', 'Bearer');
    return fail(response, 401, 'UNAUTHORIZED');
  }
  const userId = login.userId; // student·judge 동일 규칙

  const id = readId(request);
  if (id === null) return fail(response, 400, 'INVALID_ID');

  try {
    if (id === undefined) {
      if (request.method === 'GET') {
        const { data, error } = await db.from('notes').select('id,title,body')
          .eq('owner_id', userId)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true });
        if (error || !Array.isArray(data)) return fail(response, 502, 'UPSTREAM_ERROR');
        return send(response, 200, { notes: data.map(pick) });
      }
      if (request.method === 'POST') {
        const body = readBody(request);
        const input = readNoteInput(body);
        if (!input) return fail(response, 400, 'INVALID_INPUT');
        const row = { title: input.title, body: input.body, owner_id: userId };
        if (body.id !== undefined && body.id !== null) {
          if (typeof body.id !== 'string' || !UUID.test(body.id)) return fail(response, 400, 'INVALID_INPUT');
          row.id = body.id.toLowerCase();
        }
        const { data, error } = await db.from('notes').insert(row).select('id').single();
        if (error?.code === '23505') return fail(response, 409, 'ID_CONFLICT');
        if (error || typeof data?.id !== 'string') return fail(response, 502, 'UPSTREAM_ERROR');
        // 10단계: 만든 상태를 비공개 사본(notes_backup)에 한 번 남긴다. 사본 저장 실패는 만들기를 막지 않는다.
        await saveBackup(db, { id: data.id, owner_id: userId, title: input.title, body: input.body });
        return send(response, 201, { id: data.id });
      }
      response.setHeader('Allow', ALLOW_COLLECTION);
      return fail(response, 405, 'METHOD_NOT_ALLOWED');
    }

    // id 단위 요청. 4단계: 모든 조회·수정·삭제에 owner_id = userId(검증된 로그인 사용자) 조건을 건다.
    // 남의 메모는 없는 메모와 똑같이 404 NOT_FOUND 로 답해서, 메모가 있는지조차 알려 주지 않는다.
    if (request.method === 'GET') {
      const { data, error } = await db.from('notes').select('id,title,body')
        .eq('id', id).eq('owner_id', userId).maybeSingle();
      if (error) return fail(response, 502, 'UPSTREAM_ERROR');
      if (!data) return fail(response, 404, 'NOT_FOUND');
      return send(response, 200, pick(data));
    }
    if (request.method === 'PUT') {
      const input = readNoteInput(readBody(request));
      if (!input) return fail(response, 400, 'INVALID_INPUT');
      // title·body 만 고친다. owner_id 는 바꾸지 않고 요청에 실린 값도 읽지 않는다.
      const { data, error } = await db.from('notes')
        .update({ title: input.title, body: input.body })
        .eq('id', id).eq('owner_id', userId).select('id,title,body').maybeSingle();
      if (error) return fail(response, 502, 'UPSTREAM_ERROR');
      if (!data) return fail(response, 404, 'NOT_FOUND');
      return send(response, 200, pick(data));
    }
    if (request.method === 'DELETE') {
      const { data, error } = await db.from('notes').delete()
        .eq('id', id).eq('owner_id', userId).select('id').maybeSingle();
      if (error) return fail(response, 502, 'UPSTREAM_ERROR');
      if (!data) return fail(response, 404, 'NOT_FOUND');
      return send(response, 200, { id: data.id });
    }
    response.setHeader('Allow', ALLOW_ITEM);
    return fail(response, 405, 'METHOD_NOT_ALLOWED');
  } catch {
    return fail(response, 502, 'UPSTREAM_ERROR');
  }
}

