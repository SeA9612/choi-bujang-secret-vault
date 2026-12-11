// 10단계: 안전 정책 사본 만들기 · 검증 · 대상만 복원. 네트워크·DB·비밀값을 쓰지 않습니다.
// 정책 = 1~9단계 접근 규칙(src/decider.mjs, src/detect.mjs), aleph.config.json, DB 접근 정책 SQL(sql/*.sql).
// 사용법: node scripts/backup.mjs create | verify | restore <대상 파일> | drill
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(root, 'backups');
const MANIFEST = join(DIR, 'policy-manifest.json');
const AUDIT = join(DIR, 'audit.log'); // 추가만 한다. 복원해도 지우거나 덮어쓰지 않는다.
// 줄바꿈 방식(LF/CRLF)이 달라도 같은 지문이 나오도록 LF로 맞춘 뒤 계산한다.
const sha = (text) => createHash('sha256').update(text.replace(/\r\n/gu, '\n')).digest('hex');
const rel = (p) => p.split('\\').join('/');

export function policyFiles() {
  const sql = readdirSync(join(root, 'sql')).filter(f => f.endsWith('.sql')).map(f => `sql/${f}`).sort();
  return ['src/decider.mjs', 'src/detect.mjs', 'aleph.config.json', ...sql];
}
const SECRET = /(service_role|SUPABASE_SECRET_KEY|-----BEGIN [A-Z ]*PRIVATE KEY|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,})/u;

function audit(event, detail) {
  mkdirSync(DIR, { recursive: true });
  appendFileSync(AUDIT, `${new Date().toISOString()} ${event} ${detail}\n`);
}

export function createBackup() {
  mkdirSync(join(DIR, 'files'), { recursive: true });
  const files = {};
  for (const name of policyFiles()) {
    const text = readFileSync(join(root, name), 'utf8');
    if (name.endsWith('.mjs') || name.endsWith('.json')) {
      if (SECRET.test(text.replace(/SUPABASE_SECRET_KEY/g, ''))) throw new Error(`비밀값처럼 보이는 내용이 있어 사본을 만들지 않습니다: ${name}`);
    }
    mkdirSync(dirname(join(DIR, 'files', name)), { recursive: true });
    writeFileSync(join(DIR, 'files', name), text);
    files[name] = sha(text);
  }
  const manifest = { schema: 'aleph.policy-backup.v1', files };
  manifest.manifestSha256 = sha(JSON.stringify(files));
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
  audit('backup_created', `${Object.keys(files).length} files`);
  return manifest;
}

// 사본을 다시 읽어 지문과 맞는지 확인한다. 현재 작업본이 아니라 사본 자체를 검증한다.
export function verifyBackup() {
  if (!existsSync(MANIFEST)) throw new Error('정책 사본이 없습니다. 먼저 create 를 실행하세요.');
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  if (manifest.manifestSha256 !== sha(JSON.stringify(manifest.files))) throw new Error('사본 목록이 변조되었습니다.');
  const bad = [];
  for (const [name, digest] of Object.entries(manifest.files)) {
    const p = join(DIR, 'files', name);
    if (!existsSync(p) || sha(readFileSync(p, 'utf8')) !== digest) bad.push(name);
  }
  if (bad.length) throw new Error(`검증 실패: ${bad.join(', ')}`);
  return manifest;
}

// 대상 파일 하나만 검증된 사본으로 되돌린다. 다른 파일과 감사 기록은 건드리지 않는다.
export function restoreTarget(name) {
  const manifest = verifyBackup();
  const key = rel(name);
  if (!(key in manifest.files)) throw new Error(`사본에 없는 대상입니다: ${key}`);
  writeFileSync(join(root, key), readFileSync(join(DIR, 'files', key), 'utf8'));
  audit('target_restored', key);
  return key;
}

// 복구 뒤 1~9단계 정상·금지 요청을 다시 확인한다(로컬 연습, 심판 판정 아님).
export async function recheck() {
  const out = [];
  const { checkDecider } = await import('./decider-test.mjs');
  const { checkDetection } = await import('./detect-test.mjs');
  const bust = `?t=${Date.now()}`;
  const dec = await import(pathToFileURL(join(root, 'src/decider.mjs')).href + bust);
  const det = await import(pathToFileURL(join(root, 'src/detect.mjs')).href + bust);
  out.push(...(await checkDecider({ decide: dec.decide, ruleIds: dec.RULE_IDS })));
  out.push(...(await checkDetection(det.detect)));
  const { fixtureRequests } = await import('./fixture-7.mjs');
  const { normal } = fixtureRequests();
  const zone = async (path, route, method) => (await dec.decide({ ...normal, path, route, method })).decision;
  out.push({ name: '본인 메모 한 건 조회는 허용', passed: await zone('/notes/demo', 'GET /notes/:id', 'GET') === 'allow' });
  out.push({ name: '메모 목록(구역 밖)은 거부', passed: await zone('/notes', 'GET /notes', 'GET') === 'deny' });
  out.push({ name: '강사 공지 쓰기는 거부', passed: await zone('/announcements/1', 'PUT /announcements/:id', 'PUT') === 'deny' });
  return out;
}

const print = (results) => { for (const r of results) process.stdout.write(`${r.passed ? '통과' : '확인 필요'} · ${r.name}\n`); };

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [cmd, target] = process.argv.slice(2);
    if (cmd === 'create') { const m = createBackup(); process.stdout.write(`정책 사본 ${Object.keys(m.files).length}개를 만들었습니다.\n`); }
    else if (cmd === 'verify') { const m = verifyBackup(); process.stdout.write(`사본 ${Object.keys(m.files).length}개의 지문이 맞습니다.\n`); }
    else if (cmd === 'restore') { if (!target) throw new Error('복원할 대상 파일을 적어 주세요.'); process.stdout.write(`${restoreTarget(target)} 만 복원했습니다. 감사 기록은 그대로입니다.\n`); }
    else if (cmd === 'drill') {
      // 시험용: 대상을 일부러 바꾼 뒤 사본으로 되돌리고 재시험한다. 작업본의 원래 내용은 마지막에 그대로 돌아온다.
      verifyBackup();
      const name = 'src/decider.mjs'; const p = join(root, name); const before = readFileSync(p, 'utf8');
      writeFileSync(p, before.replace("request.deviceRegistered !== true", 'false')); process.stdout.write('시험용으로 판정기를 일부러 바꿨습니다.\n');
      restoreTarget(name);
      if (readFileSync(p, 'utf8') !== before) throw new Error('복원 결과가 사본과 다릅니다.');
      const results = await recheck(); print(results);
      if (results.some(r => !r.passed)) process.exitCode = 1;
    } else if (cmd === 'recheck') { const results = await recheck(); print(results); if (results.some(r => !r.passed)) process.exitCode = 1; }
    else throw new Error('create | verify | restore <파일> | drill | recheck 중 하나를 쓰세요.');
  } catch (error) { process.stderr.write(`백업 첫 오류: ${error.message}\n`); process.exitCode = 1; }
}

