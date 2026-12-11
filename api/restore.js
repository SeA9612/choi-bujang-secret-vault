import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../src/verify-login.mjs';
import { restoreOne } from '../src/restore.mjs';

// 10단계: POST /api/restore  { "id": "<메모 UUID>", "dryRun": true|false }
// 로그인한 사용자가 자기 메모 한 건만 비공개 사본에서 되돌린다. 요청에 실린 owner_id 같은 값은 읽지 않는다.
// 사본이 없거나 지문 검증에 실패하면 아무것도 바꾸지 않는다. 다른 메모와 감사 기록은 건드리지 않는다.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
let cachedVerifier = null;
let cachedDb = null;

function getVerifier() {
  if (cachedVerifier) return cachedVerifier;
  try {
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!process.env.SUPABASE_URL || !key) return null;
    const config = JSON.parse(readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8'));
    cachedVerifier = createLoginVerifier({ config, supabaseSecretKey: key });
    return cachedVerifier;
  } catch { return null; }
}

function getDb() {
  if (cachedDb) return cachedDb;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  cachedDb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return cachedDb;
}

function readBody(request) {
  let body;
  try { body = request.body; } catch { return null; }
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { return null; } }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  return body;
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  const send = (status, payload) => response.status(status).json(payload);

  const authorization = request.headers?.authorization;
  if (typeof authorization !== 'string' || !authorization) {
    response.setHeader('WWW-Authenticate', 'Bearer');
    return send(401, { error: 'UNAUTHORIZED' });
  }
  const verify = getVerifier();
  const db = verify ? getDb() : null;
  if (!verify || !db) return send(500, { error: 'SERVER_NOT_CONFIGURED' });
  let login = null;
  try { login = await verify(authorization); } catch { login = null; }
  if (!login || typeof login.userId !== 'string' || !login.userId) {
    response.setHeader('WWW-Authenticate', 'Bearer');
    return send(401, { error: 'UNAUTHORIZED' });
  }
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return send(405, { error: 'METHOD_NOT_ALLOWED' });
  }
  const body = readBody(request);
  const id = body?.id;
  if (typeof id !== 'string' || !UUID.test(id)) return send(400, { error: 'INVALID_INPUT' });
  try {
    const result = await restoreOne(db, { userId: login.userId, id: id.toLowerCase(), dryRun: body.dryRun === true });
    return send(result.status, result.payload);
  } catch { return send(502, { error: 'UPSTREAM_ERROR' }); }
}
