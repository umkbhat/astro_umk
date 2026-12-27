create table if not exists login_codes (
  email text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0
);

create table if not exists login_verified (
  token text primary key,
  email text not null,
  expires_at timestamptz not null
);
