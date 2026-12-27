alter table chat_plans add column if not exists owner_verified_at timestamptz;
alter table chat_plans add column if not exists owner_code_hash text;
alter table chat_plans add column if not exists owner_code_expires_at timestamptz;

create table if not exists chat_qr_codes (
  qr_id text primary key,
  email text not null,
  created_at timestamptz not null default now()
);
