import { createHash } from 'node:crypto';

// 메모 한 건의 내용 지문. SQL(sql/05_notes_backup_restore.sql)과 같은 식이다.
export function noteSha256({ id, owner_id: ownerId, title, body }) {
  return createHash('sha256').update(`${id}\n${ownerId}\n${title}\n${body}`, 'utf8').digest('hex');
}

// 만들 때 한 번 비공개 사본을 남긴다. 사본 저장이 실패해도 메모 만들기를 막지 않는다.
export async function saveBackup(db, row) {
  try {
    const { error } = await db.from('notes_backup').upsert({
      id: row.id, owner_id: row.owner_id, title: row.title, body: row.body,
      content_sha256: noteSha256(row), backed_up_at: new Date().toISOString(),
    }, { onConflict: 'id' });
    return !error;
  } catch { return false; }
}

async function audit(db, noteId, ownerId, outcome) {
  try { await db.from('notes_restore_audit').insert({ note_id: noteId, owner_id: ownerId, outcome }); } catch { /* 감사 실패가 응답을 바꾸지 않는다 */ }
}

// 지정한 메모 한 건만 사본에서 되돌린다. 다른 메모와 감사 기록은 건드리지 않는다.
// 반환: { status, payload }. 내용(제목·본문)은 응답에 싣지 않는다.
export async function restoreOne(db, { userId, id, dryRun = false }) {
  const { data: backup, error: backupError } = await db.from('notes_backup')
    .select('id,owner_id,title,body,content_sha256').eq('id', id).eq('owner_id', userId).maybeSingle();
  if (backupError) return { status: 502, payload: { error: 'UPSTREAM_ERROR' } };
  if (!backup) { await audit(db, id, userId, 'refused_no_backup'); return { status: 404, payload: { error: 'NO_BACKUP' } }; }
  // 1) 사본을 다시 읽어 지문을 검증한다. 맞지 않으면 아무것도 바꾸지 않고 멈춘다.
  if (noteSha256(backup) !== backup.content_sha256) {
    await audit(db, id, userId, 'refused_backup_unverified');
    return { status: 409, payload: { error: 'BACKUP_UNVERIFIED' } };
  }
  const { data: current, error: currentError } = await db.from('notes')
    .select('id,owner_id,title,body').eq('id', id).maybeSingle();
  if (currentError) return { status: 502, payload: { error: 'UPSTREAM_ERROR' } };
  if (current && current.owner_id !== userId) { await audit(db, id, userId, 'refused_other_owner'); return { status: 404, payload: { error: 'NOT_FOUND' } }; }
  const state = !current ? 'deleted' : (noteSha256(current) === backup.content_sha256 ? 'unchanged' : 'tampered');
  // 2) 실행 전에 바뀔 항목을 알려 준다(dryRun이면 여기서 끝).
  if (dryRun || state === 'unchanged') {
    return { status: 200, payload: { id, restored: false, before: state, dryRun: Boolean(dryRun), contentSha256: backup.content_sha256 } };
  }
  // 3) 그 한 건만 되돌린다.
  const write = current
    ? await db.from('notes').update({ title: backup.title, body: backup.body }).eq('id', id).eq('owner_id', userId)
    : await db.from('notes').insert({ id, owner_id: userId, title: backup.title, body: backup.body });
  if (write.error) { await audit(db, id, userId, 'failed_write'); return { status: 502, payload: { error: 'UPSTREAM_ERROR' } }; }
  // 4) 되돌린 한 건의 ID·소유자·내용 지문이 사본과 같은지 다시 읽어 대조한다.
  const { data: after } = await db.from('notes').select('id,owner_id,title,body').eq('id', id).maybeSingle();
  const same = Boolean(after) && after.id === backup.id && after.owner_id === backup.owner_id
    && noteSha256(after) === backup.content_sha256;
  await audit(db, id, userId, same ? `restored_from_${state}` : 'restore_mismatch');
  if (!same) return { status: 409, payload: { error: 'RESTORE_MISMATCH' } };
  return { status: 200, payload: { id, restored: true, before: state, ownerMatches: true, contentSha256: backup.content_sha256 } };
}
