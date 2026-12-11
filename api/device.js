import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../src/verify-login.mjs';

// 11단계: 이 브라우저(기기)의 승인 상태.
//   GET  /api/device → { status: 'unregistered' | 'pending' | 'approved' | 'revoked' }
//   POST /api/device → 승인 요청(pending 줄만 만든다. 이 요청으로 승인되지는 않는다)
// 기기 식별은 서버가 준 HttpOnly 쿠키(vault_device)의 지문으로 한다. 브라우저 저장소에는 기기 키나 승인 값이 없다.
// 이 경로는 메모를 돌려주지 않는다. 승인은 서버 쪽 표(device_approvals)에서만 바뀐다.
const COOKIE = 'vault_device';
const ID_FORMAT = /^[0-9a-f]{32}$/u;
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

const hashOf = (id) => createHash('sha256').update(id, 'utf8').digest('hex');

function readCookie(request) {
  const header = request.headers?.cookie;
  if (typeof header !== 'string') return null;
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === COOKIE) {
      const value = rest.join('=');
      return ID_FORMAT.test(value) ? value : null;
    }
  }
  return null;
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
  if (request.method !== 'GET' && request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST');
    return send(405, { error: 'METHOD_NOT_ALLOWED' });
  }

  try {
    let deviceId = readCookie(request);
    if (request.method === 'POST' && !deviceId) {
      deviceId = randomBytes(16).toString('hex');
      response.setHeader('Set-Cookie', `${COOKIE}=${deviceId}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=31536000`);
    }
    if (!deviceId) return send(200, { status: 'unregistered' });
    const deviceHash = hashOf(deviceId);
    const { data, error } = await db.from('device_approvals').select('status')
      .eq('user_id', login.userId).eq('device_hash', deviceHash).maybeSingle();
    if (error) return send(502, { error: 'UPSTREAM_ERROR' });
    if (request.method === 'GET') return send(200, { status: data?.status ?? 'unregistered' });
    if (data) return send(200, { status: data.status }); // 이미 있는 줄(승인·회수 포함)은 바꾸지 않는다.
    const { error: insertError } = await db.from('device_approvals')
      .insert({ user_id: login.userId, device_hash: deviceHash, status: 'pending' });
    if (insertError && insertError.code !== '23505') return send(502, { error: 'UPSTREAM_ERROR' });
    return send(202, { status: 'pending' });
  } catch { return send(502, { error: 'UPSTREAM_ERROR' }); }
}
