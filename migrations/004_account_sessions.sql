create table if not exists account_sessions (
  token text primary key,
  email text not null references accounts(email),
  created_at timestamptz not null default now()
);
