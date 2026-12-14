-- Encrypted student Bybit API credentials. Safe to run more than once.
begin;

create table if not exists public.bybit_api_credentials (
  student_id uuid primary key references public.students(id) on delete cascade,
  bybit_uid text not null,
  ciphertext text not null,
  iv text not null,
  connected_at timestamptz not null default now(),
  last_verified_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bybit_api_credentials enable row level security;
alter table public.bybit_api_credentials force row level security;
revoke all on public.bybit_api_credentials from anon, authenticated;
grant all on public.bybit_api_credentials to service_role;

commit;
