-- 11단계: 기기 승인 상태 표. Supabase SQL Editor(학습 DB)에서 05 다음에 실행한다. 다시 실행해도 된다.
-- 승인은 이 표를 서버 쪽에서 바꾸는 것으로만 이뤄진다. 브라우저의 승인 요청 버튼은 'pending' 줄만 만든다.
-- 기기 식별자는 서버가 준 HttpOnly 쿠키 값의 SHA-256 지문만 저장한다(기기 키·원본 값은 저장하지 않는다).
create table if not exists public.device_approvals (
  user_id uuid not null,
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'revoked')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  primary key (user_id, device_hash)
);
alter table public.device_approvals enable row level security;
revoke all on table public.device_approvals from public, anon, authenticated;
grant select, insert on table public.device_approvals to service_role;

-- 승인 예시(운영자가 요청을 확인한 뒤 직접 실행한다. 대괄호 값은 요청 목록에서 확인한다):
--   select user_id, left(device_hash, 12) as device, status, requested_at from public.device_approvals order by requested_at desc;
--   update public.device_approvals set status = 'approved', decided_at = now() where user_id = '[사용자 번호]' and device_hash like '[지문 앞부분]%';

select
  has_table_privilege('anon', 'public.device_approvals', 'select') as anon_can_read,
  has_table_privilege('authenticated', 'public.device_approvals', 'select') as authenticated_can_read,
  has_table_privilege('authenticated', 'public.device_approvals', 'update') as authenticated_can_update,
  has_table_privilege('service_role', 'public.device_approvals', 'select') as service_role_can_read;
