-- 4단계: 로그인해도 내 자료만 보이게 한다. 행 단위 보안(RLS) 정책을 만든다.
-- Supabase SQL Editor에서 02_notes_write_grant.sql 다음에 실행한다. 다른 테이블은 건드리지 않는다. 다시 실행해도 된다.
-- 실제 차단은 서버 함수(api/notes.js)의 owner_id 조건이 맡고, 이 파일은 DB 쪽에서 한 번 더 막는 안전장치다.

-- (a) 적용 전 확인: 지금 누가 public.notes 에 어떤 권한이 있는지, 어떤 정책이 있는지 본다.
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'notes'
order by grantee, privilege_type;

select
  has_table_privilege('anon', 'public.notes', 'select')          as anon_can_select,
  has_table_privilege('authenticated', 'public.notes', 'select') as authenticated_can_select,
  has_table_privilege('service_role', 'public.notes', 'select')  as service_role_can_select,
  has_table_privilege('anon', 'public.notes', 'insert')          as anon_can_insert,
  has_table_privilege('authenticated', 'public.notes', 'insert') as authenticated_can_insert,
  has_table_privilege('service_role', 'public.notes', 'insert')  as service_role_can_insert,
  (select relrowsecurity from pg_class where oid = 'public.notes'::regclass) as rls_enabled;

select policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'notes'
order by policyname;

-- (b) 공개 키(anon)·로그인 사용자(authenticated)의 테이블 권한을 회수한다.
revoke all on table public.notes from public, anon, authenticated;

-- (c) RLS를 켠다. 이미 켜져 있어도 무해하다.
alter table public.notes enable row level security;

-- (d) 정책 네 개: authenticated 에게 "내 행(auth.uid() = owner_id)"만 허용한다.
-- 주의: 아래에서 authenticated 에게 GRANT 는 주지 않는다. 화면은 DB에 직접 붙지 않고,
--       로그인 확인을 거친 서버 함수가 서버 전용 키(service_role)로만 DB를 쓰기 때문이다.
--       GRANT 가 없으면 이 정책은 authenticated 의 직접 접속이 열려도 쓰이지 않는 이중 안전장치다.
--       (service_role 은 RLS를 건너뛰므로 정책과 무관하게, 02에서 준 권한으로 동작한다.)
drop policy if exists notes_select_own on public.notes;
drop policy if exists notes_insert_own on public.notes;
drop policy if exists notes_update_own on public.notes;
drop policy if exists notes_delete_own on public.notes;

create policy notes_select_own on public.notes
  for select to authenticated
  using (auth.uid() = owner_id);

create policy notes_insert_own on public.notes
  for insert to authenticated
  with check (auth.uid() = owner_id);

create policy notes_update_own on public.notes
  for update to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy notes_delete_own on public.notes
  for delete to authenticated
  using (auth.uid() = owner_id);

-- (e) 적용 후 확인: anon·authenticated 의 칸은 모두 false, service_role 의 칸은 true, rls_enabled 는 true,
--     정책은 네 개(select·insert·update·delete)가 authenticated 대상으로 나와야 한다.
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'notes'
order by grantee, privilege_type;

select
  has_table_privilege('anon', 'public.notes', 'select')          as anon_can_select,
  has_table_privilege('anon', 'public.notes', 'insert')          as anon_can_insert,
  has_table_privilege('authenticated', 'public.notes', 'select') as authenticated_can_select,
  has_table_privilege('authenticated', 'public.notes', 'insert') as authenticated_can_insert,
  has_table_privilege('authenticated', 'public.notes', 'update') as authenticated_can_update,
  has_table_privilege('authenticated', 'public.notes', 'delete') as authenticated_can_delete,
  has_table_privilege('service_role', 'public.notes', 'select')  as service_role_can_select,
  has_table_privilege('service_role', 'public.notes', 'insert')  as service_role_can_insert,
  has_table_privilege('service_role', 'public.notes', 'update')  as service_role_can_update,
  has_table_privilege('service_role', 'public.notes', 'delete')  as service_role_can_delete,
  (select relrowsecurity from pg_class where oid = 'public.notes'::regclass) as rls_enabled;

select policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'notes'
order by policyname;
