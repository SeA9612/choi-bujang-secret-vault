-- 2단계: 가상 메모를 담는 학습용 테이블 (구조만. 메모 내용은 저장소에 올리지 않는다)
-- Supabase SQL Editor에서 실행한다. 다른 테이블은 건드리지 않는다.

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  owner_id uuid,                              -- 4단계에서 소유자 연결. auth.users 외래키는 걸지 않는다
  created_at timestamptz not null default now()
);

-- RLS를 켜고 정책은 만들지 않는다 = 공개 키(anon)·로그인 사용자(authenticated)는 한 줄도 못 읽는다.
alter table public.notes enable row level security;

-- 테이블 권한도 회수한다. 서버 함수는 서버 전용 키(service_role)로만 읽는다.
revoke all on table public.notes from public, anon, authenticated;

-- 서버 전용 키가 쓰는 역할에는 읽기 권한을 분명히 준다(기본값에 기대지 않는다).
grant select on table public.notes to service_role;

-- 확인: anon·authenticated 는 false, service_role 과 rls_enabled 는 true 가 나와야 한다.
select
  has_table_privilege('anon', 'public.notes', 'select')          as anon_can_select,
  has_table_privilege('authenticated', 'public.notes', 'select') as authenticated_can_select,
  has_table_privilege('service_role', 'public.notes', 'select')  as service_role_can_select,
  (select relrowsecurity from pg_class where oid = 'public.notes'::regclass) as rls_enabled;
