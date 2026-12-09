// 차단 후보만 거부 규칙 파일로 넘기고, 알림은 xdr/alerts.log 에 쌓습니다.
// 기존 src/decider.mjs 규칙은 고치지 않습니다. 이 파일은 xdr/web-injection/deny-rules.json 만 씁니다.
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide } from './decide.mjs';

const TTL_MS = 60 * 60 * 1000;
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export async function respond({ now = new Date() } = {}) {
  const fx = JSON.parse(await readFile(join(root, 'xdr', 'fixtures', 'web-injection.json'), 'utf8'));
  const decisions = [];
  for (const alert of fx.alerts) decisions.push({ alert, d: await decide(alert) });

  // 정상 이벤트(record)로 확인된 주소는 차단 후보에서 빼서 정상 사용자를 막지 않는다.
  const safeIps = new Set(decisions.filter((x) => x.d.action === 'record').map((x) => x.alert.data?.srcip));
  const rules = [];
  const lines = [];
  for (const { alert, d } of decisions) {
    const ip = alert.data?.srcip;
    if (d.action === 'block' && ip && !safeIps.has(ip)) {
      rules.push({ effect: 'deny', srcip: ip, alertId: alert.id, expiresAt: new Date(now.getTime() + TTL_MS).toISOString(), reason: d.reason });
    }
    if (d.action !== 'record') lines.push(`${now.toISOString()} ${d.action} ${alert.id} ${ip ?? '-'} ${d.confidence} ${d.reason}`);
  }
  await mkdir(join(root, 'xdr'), { recursive: true });
  await writeFile(join(root, 'xdr', 'web-injection', 'deny-rules.json'), JSON.stringify({ rules }, null, 2) + '\n', 'utf8');
  if (lines.length) await appendFile(join(root, 'xdr', 'alerts.log'), lines.join('\n') + '\n', 'utf8');
  return { blocked: rules.length, logged: lines.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) console.log(JSON.stringify(await respond()));
