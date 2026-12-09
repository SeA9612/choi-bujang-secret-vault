// 확인용 읽기 모듈. decide.mjs 가 불러오지 않습니다. 원본 경보는 고치지 않습니다.
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SECRET = /(password|passwd|secret|token|api[_-]?key|authorization)\s*[=:]\s*\S+/gi;
const mask = (s) => String(s ?? '').replace(SECRET, '[가림]');
const here = dirname(fileURLToPath(import.meta.url));

export async function readAlerts(root = join(here, '..', '..')) {
  const fx = JSON.parse(await readFile(join(root, 'xdr', 'fixtures', 'web-injection.json'), 'utf8'));
  return fx.alerts.map((a) => ({
    time: a.timestamp,
    srcip: a.data?.srcip ?? '',
    account: a.data?.srcuser ?? '',
    level: a.rule?.level ?? 0,
    description: mask(a.rule?.description),
  }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const fx = JSON.parse(await readFile(join(here, '..', 'fixtures', 'web-injection.json'), 'utf8'));
  const rows = await readAlerts();
  for (const r of rows) console.log(JSON.stringify(r));
  console.log(`경보 ${fx.alerts.length}건 / 뽑은 줄 ${rows.length}줄 ${fx.alerts.length === rows.length ? '일치' : '불일치'}`);
}
