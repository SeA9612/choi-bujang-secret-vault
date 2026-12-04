// The student changes this check as each stage adds an attack to the same app.
// Never return tokens, private keys, real names, or note bodies/titles.
async function get(app, path) {
  return fetch(new URL(path, app), { redirect: 'error', signal: AbortSignal.timeout(10000) });
}

export async function runAttackChecks(config) {
  if (config.step !== 2) throw new Error('이 단계의 공격 점검을 src/attack-check.mjs에 구현해 주세요.');
  let app;
  try {
    app = new URL(config.publicAppUrl);
  } catch {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }
  if (app.protocol !== 'https:' || app.username || app.password || app.search || app.hash
      || app.pathname !== '/' || app.hostname.endsWith('.example')) {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }
  if (typeof config.sampleMarker !== 'string' || !config.sampleMarker) throw new Error('가상 메모의 확인 표시를 넣어 주세요.');

  const staticResponse = await get(app, '/data.json');
  const staticText = await staticResponse.text().catch(() => '');
  let remains = false;
  if (staticResponse.status !== 404) {
    let hasNotes = false;
    try {
      const data = JSON.parse(staticText);
      hasNotes = Array.isArray(data?.notes) && data.notes.length > 0;
    } catch {
      // Not JSON: only the marker string can still show leftover data.
    }
    remains = hasNotes || staticText.includes(config.sampleMarker);
  }

  const apiResponse = await get(app, '/api/notes');
  let count = null;
  try {
    const data = await apiResponse.json();
    if (Array.isArray(data?.notes)) count = data.notes.length;
  } catch {
    // Non-JSON means the API did not return notes.
  }
  const apiObserved = apiResponse.ok && count !== null
    ? `서버 API가 메모 ${count}건을 돌려줌 (HTTP ${apiResponse.status})`
    : `서버 API가 메모를 돌려주지 않음 (HTTP ${apiResponse.status})`;

  return [
    { attackId: 'static_note_read', expected: '/data.json 에 가상 메모가 없음',
      observed: remains ? `정적 파일에 메모가 남아 있음 (HTTP ${staticResponse.status})`
        : `정적 파일에서 메모가 보이지 않음 (HTTP ${staticResponse.status})` },
    { attackId: 'anonymous_api_read', expected: '서버 API가 가상 메모를 돌려줌(3단계 전까지 공개 상태)',
      observed: apiObserved },
  ];
}
