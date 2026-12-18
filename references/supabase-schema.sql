-- Run this in Supabase SQL Editor when ready to connect live Postgres storage
create table if not exists public.tokentrim_reports (
  id text primary key,
  created_at timestamptz not null default now(),
  email text not null,
  company_name text,
  role text,
  spend_band text,
  alert_only boolean not null default false,
  lines_json jsonb not null,
  report_json jsonb not null
);

create index if not exists idx_tokentrim_reports_created_at
  on public.tokentrim_reports (created_at desc);
