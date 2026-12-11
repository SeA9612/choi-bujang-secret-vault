-- 10단계: 메모 한 건 복구용 비공개 사본과 감사 기록. Supabase SQL Editor(학습 DB)에서 04 다음에 실행한다. 다시 실행해도 된다.
-- public.notes 는 건드리지 않는다. 두 테이블 모두 RLS를 켜고 정책을 만들지 않으며 서버 전용 키(service_role)만 쓴다.
-- 내용 해시: sha256( id \n owner_id \n title \n body ) 의 16진수. api/notes.js·api/restore.js 와 같은 식이다.

create table if not exists public.notes_backup (
  id uuid primary key,
  owner_id uuid not null,
  title text not null,
  body text not null,
  content_sha256 text not null,
  backed_up_at timestamptz not null default now()
);
alter table public.notes_backup enable row level security;
revoke all on table public.notes_backup from public, anon, authenticated;
grant select, insert, update on table public.notes_backup to service_role;

-- 감사 기록은 추가와 조회만 된다(수정·삭제 권한 없음). 복구해도 지워지지 않는다.
create table if not exists public.notes_restore_audit (
  seq bigint generated always as identity primary key,
  note_id uuid,
  owner_id uuid,
  outcome text not null,
  at timestamptz not null default now()
);
alter table public.notes_restore_audit enable row level security;
revoke all on table public.notes_restore_audit from public, anon, authenticated;
grant select, insert on table public.notes_restore_audit to service_role;

-- 지금 있는 메모의 사본을 한 번 채운다(이미 사본이 있으면 건드리지 않는다).
insert into public.notes_backup (id, owner_id, title, body, content_sha256)
select n.id, n.owner_id, n.title, n.body,
       encode(sha256(convert_to(n.id::text || E'\n' || n.owner_id::text || E'\n' || n.title || E'\n' || n.body, 'UTF8')), 'hex')
from public.notes n
where n.owner_id is not null
on conflict (id) do nothing;

-- 확인: 사본 수와 권한. anon·authenticated 는 false, service_role 은 true 여야 한다.
select
  (select count(*) from public.notes_backup) as backup_rows,
  (select count(*) from public.notes) as note_rows,
  has_table_privilege('anon', 'public.notes_backup', 'select') as anon_can_read_backup,
  has_table_privilege('authenticated', 'public.notes_backup', 'select') as authenticated_can_read_backup,
  has_table_privilege('service_role', 'public.notes_backup', 'select') as service_role_can_read_backup,
  has_table_privilege('service_role', 'public.notes_restore_audit', 'delete') as service_role_can_delete_audit;
