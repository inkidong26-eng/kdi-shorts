// 앱 전용 표 (로그인 표 "user"·"session"·"account"·"verification" 은 Better Auth가 만듦)
export const APP_SCHEMA = [
  `create table if not exists kdi_profile (
    user_id text primary key references "user"(id) on delete cascade,
    name text not null,
    contact_email text,
    class_code text,
    consent_at timestamptz not null,
    consent_version text not null default '2026-11-28',
    status text not null default 'active',
    created_at timestamptz not null default now()
  )`,
  `create table if not exists kdi_usage (
    id bigserial primary key,
    user_id text references "user"(id) on delete set null,
    month text not null,
    job_id uuid not null,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists kdi_usage_user_month on kdi_usage (user_id, month)`,
  `create index if not exists kdi_usage_created on kdi_usage (created_at)`,
  `create table if not exists kdi_grant (
    id bigserial primary key,
    user_id text not null references "user"(id) on delete cascade,
    month text not null,
    extra int not null,
    granted_by text not null,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists kdi_grant_user_month on kdi_grant (user_id, month)`,
  `create table if not exists kdi_request (
    id bigserial primary key,
    user_id text not null references "user"(id) on delete cascade,
    month text not null,
    status text not null default 'pending',
    created_at timestamptz not null default now(),
    handled_by text,
    handled_at timestamptz
  )`,
  `create index if not exists kdi_request_status on kdi_request (status, created_at)`,
  // 숫자 6자리 로그인 (scrypt로 저장, fails 5 이상이면 잠김)
  `create table if not exists kdi_pin (
    user_id text primary key references "user"(id) on delete cascade,
    hash text not null,
    fails int not null default 0,
    updated_at timestamptz not null default now()
  )`,
  // 사진 넘김 결과 (개인정보 없음: 일 이름·개수·브라우저 종류만, 30일 뒤 삭제)
  `create table if not exists kdi_diag (
    id bigserial primary key,
    ev text not null,
    want int not null default 0,
    got int not null default 0,
    way text not null default '',
    browser text not null default '',
    created_at timestamptz not null default now()
  )`,
  // 포스터 AI 배경 사용 (한 달 장수 세기용, 그림은 저장하지 않음)
  `create table if not exists kdi_bg_usage (
    id bigserial primary key,
    user_id text not null references "user"(id) on delete cascade,
    month text not null,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists kdi_bg_usage_user_month on kdi_bg_usage (user_id, month)`,
];
