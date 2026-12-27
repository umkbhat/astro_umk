create table if not exists saved_kundlis (
  id text primary key,
  email text not null references accounts(email),
  birth jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists saved_kundlis_email on saved_kundlis (email);

alter table accounts add column if not exists reminder_opt_in boolean not null default false;
alter table accounts add column if not exists reminder_sent text;
