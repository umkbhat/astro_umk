create table if not exists accounts (
  email text primary key,
  name text not null,
  created_at timestamptz not null default now()
);
