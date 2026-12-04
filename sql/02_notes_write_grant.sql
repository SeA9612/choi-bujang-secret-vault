-- 3단계: 서버 함수가 메모를 쓰고·고치고·지울 수 있게 서버 전용 역할(service_role)에만 쓰기 권한을 준다.
-- Supabase SQL Editor에서 01_notes_table.sql 다음에 실행한다. 다른 테이블은 건드리지 않는다.
-- 공개 키(anon)·로그인 사용자(authenticated)에게는 여전히 아무 권한도 주지 않는다.
-- 브라우저는 테이블에 직접 닿지 않고, 로그인 확인을 거친 서버 함수(api/notes.js)만 쓴다.

grant insert, update, delete on table public.notes to service_role;

-- 내 메모 목록(owner_id = 로그인한 사용자)을 빠르게 찾기 위한 인덱스.
create index if not exists notes_owner_id_idx on public.notes(owner_id);

-- 확인: service_role 의 네 칸은 true, anon·authenticated 의 칸은 모두 false 가 나와야 한다.
select
  has_table_privilege('service_role', 'public.notes', 'select')  as service_role_can_select,
  has_table_privilege('service_role', 'public.notes', 'insert')  as service_role_can_insert,
  has_table_privilege('service_role', 'public.notes', 'update')  as service_role_can_update,
  has_table_privilege('service_role', 'public.notes', 'delete')  as service_role_can_delete,
  has_table_privilege('anon', 'public.notes', 'select')          as anon_can_select,
  has_table_privilege('anon', 'public.notes', 'insert')          as anon_can_insert,
  has_table_privilege('authenticated', 'public.notes', 'select') as authenticated_can_select,
  has_table_privilege('authenticated', 'public.notes', 'insert') as authenticated_can_insert,
  (select relrowsecurity from pg_class where oid = 'public.notes'::regclass) as rls_enabled;
