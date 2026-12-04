import { createClient } from '@supabase/supabase-js';

// 3단계: 이메일·비밀번호 로그인(세션 발급)과 로그아웃.
// - 가입(sign up) 기능은 만들지 않는다. 계정은 관리자가 Supabase에서 직접 만든다.
// - 비밀번호·토큰·이메일은 로그와 오류 응답에 넣지 않는다.
// - 로그인 실패는 계정이 있든 없든 같은 응답(401 LOGIN_FAILED)으로 돌려준다.

const BEARER = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/u;
const EMAIL_MAX = 254;
const PASSWORD_MAX = 200;

// 요청마다 새 클라이언트를 만든다(로그인 세션이 요청 사이에 남지 않게).
function newClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function fail(response, status, code) {
  return response.status(status).json({ error: code });
}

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

function readCredentials(body) {
  if (!body) return null;
  const { email, password } = body;
  if (typeof email !== 'string' || typeof password !== 'string') return null;
  const trimmed = email.trim();
  if (trimmed.length < 3 || trimmed.length > EMAIL_MAX || !trimmed.includes('@')) return null;
  if (password.length < 1 || password.length > PASSWORD_MAX) return null;
  return { email: trimmed, password };
}

async function login(request, response) {
  const credentials = readCredentials(readBody(request));
  if (!credentials) return fail(response, 400, 'INVALID_INPUT');
  const client = newClient();
  if (!client) return fail(response, 500, 'SERVER_NOT_CONFIGURED');
  try {
    const { data, error } = await client.auth.signInWithPassword(credentials);
    const session = data?.session;
    if (error || !session || typeof session.access_token !== 'string' || !session.access_token) {
      return fail(response, 401, 'LOGIN_FAILED');
    }
    let expiresAt = session.expires_at;
    if (!Number.isSafeInteger(expiresAt)) {
      expiresAt = Number.isFinite(session.expires_in)
        ? Math.floor(Date.now() / 1000) + Math.floor(session.expires_in)
        : null;
    }
    if (!Number.isSafeInteger(expiresAt)) return fail(response, 401, 'LOGIN_FAILED');
    // refresh_token과 user 객체는 돌려주지 않는다.
    return response.status(200).json({ access_token: session.access_token, expires_at: expiresAt });
  } catch {
    return fail(response, 401, 'LOGIN_FAILED');
  }
}

async function logout(request, response) {
  const authorization = request.headers?.authorization;
  const match = typeof authorization === 'string' && authorization.length <= 8192
    ? BEARER.exec(authorization) : null;
  // 로그인 없는 요청과 Supabase가 받아 주지 않는 토큰에는 성공 응답을 주지 않는다.
  const refuse = () => {
    response.setHeader('WWW-Authenticate', 'Bearer');
    return fail(response, 401, 'UNAUTHORIZED');
  };
  if (!match) return refuse();
  const client = newClient();
  if (!client) return fail(response, 500, 'SERVER_NOT_CONFIGURED');
  try {
    // 이 세션만 끊는다(다른 기기의 세션은 그대로).
    const { error } = await client.auth.admin.signOut(match[1], 'local');
    if (error) return refuse();
  } catch {
    return refuse();
  }
  return response.status(200).json({ ok: true });
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (request.method === 'POST') return login(request, response);
  if (request.method === 'DELETE') return logout(request, response);
  response.setHeader('Allow', 'POST, DELETE');
  return fail(response, 405, 'METHOD_NOT_ALLOWED');
}
