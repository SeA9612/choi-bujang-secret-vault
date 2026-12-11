-- 5단계: 원본 자료 API 로 직접 들어오는 길을 다시 확인하고, 안 쓰는 권한을 회수한다.
-- Supabase SQL Editor(학습 DB)에서 03_notes_owner_rls.sql 다음에 실행한다. public.notes 외 다른 객체는 건드리지 않는다. 다시 실행해도 된다.
-- 화면은 DB에 직접 붙지 않고 서버 함수(api/notes.js)만 서버 전용 키(service_role)로 DB를 쓴다.
-- 그래서 공개 키(anon)·로그인 사용자(authenticated)·PUBLIC 에는 이 테이블 권한이 하나도 없어야 한다.
--
-- 실행 방법: SQL Editor 는 여러 문장을 한 번에 돌리면 마지막 결과만 보여 준다.
-- 그래서 (a), (b)+(c), (d) 를 세 번에 나눠 실행하고 (a)와 (d)의 한 줄 결과를 비교한다.

-- (a) 실행 전 확인: 한 줄로 요약한다.
--   direct_table_grants / direct_column_grants : PUBLIC·anon·authenticated 가 가진 테이블·열 권한 수
--   service_role_privs : 서버 전용 키가 가진 권한 목록
--   rls_enabled, policy_count, note_count : RLS, 정책 수, 메모 수(자료가 그대로인지)
select
  (select count(*) from information_schema.role_table_grants
     where table_schema = 'public' and table_name = 'notes'
       and grantee in ('PUBLIC', 'anon', 'authenticated')) as direct_table_grants,
  (select count(*) from information_schema.role_column_grants
     where table_schema = 'public' and table_name = 'notes'
       and grantee in ('PUBLIC', 'anon', 'authenticated')) as direct_column_grants,
  (select string_agg(privilege_type, ', ' order by privilege_type) from information_schema.role_table_grants
     where table_schema = 'public' and table_name = 'notes'
       and grantee = 'service_role') as service_role_privs,
  (select relrowsecurity from pg_class where oid = 'public.notes'::regclass) as rls_enabled,
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'notes') as policy_count,
  (select count(*) from public.notes) as note_count;

-- (b) 공개 키·로그인 사용자·PUBLIC 의 테이블 권한을 모두 회수한다. 이미 없어도 무해하다.
revoke all on table public.notes from public, anon, authenticated;

-- (c) 서버 전용 키(service_role)가 쓰지 않는 권한 세 개를 회수한다. 읽기·추가·수정·삭제 네 개는 그대로 둔다.
revoke references, trigger, truncate on table public.notes from service_role;

-- (d) 실행 후 확인: (a)와 같은 쿼리다.
select
  (select count(*) from information_schema.role_table_grants
     where table_schema = 'public' and table_name = 'notes'
       and grantee in ('PUBLIC', 'anon', 'authenticated')) as direct_table_grants,
  (select count(*) from information_schema.role_column_grants
     where table_schema = 'public' and table_name = 'notes'
       and grantee in ('PUBLIC', 'anon', 'authenticated')) as direct_column_grants,
  (select string_agg(privilege_type, ', ' order by privilege_type) from information_schema.role_table_grants
     where table_schema = 'public' and table_name = 'notes'
       and grantee = 'service_role') as service_role_privs,
  (select relrowsecurity from pg_class where oid = 'public.notes'::regclass) as rls_enabled,
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'notes') as policy_count,
  (select count(*) from public.notes) as note_count;

-- 기대 결과 (d):
--   direct_table_grants 0, direct_column_grants 0
--   service_role_privs  DELETE, INSERT, SELECT, UPDATE
--   rls_enabled true, policy_count 4, note_count 는 (a)와 같음
-- 한계: 이 확인은 information_schema 에 보이는 권한만 본다. 여기에 나오지 않는 권한
-- (예: 새 PostgreSQL 의 MAINTAIN)이나 postgres 같은 소유자 계정은 이 단계에서 다루지 않는다.

-- 되돌리기(필요할 때만, 지금은 실행하지 않는다):
--   grant references, trigger, truncate on table public.notes to service_role;
