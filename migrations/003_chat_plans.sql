create table if not exists chat_plans (
  email text primary key references accounts(email),
  free_used integer not null default 0,
  plan_started_at timestamptz,
  plan_expires_at timestamptz,
  tokens_used integer not null default 0,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd numeric(14, 8) not null default 0,
  reserved integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists chat_usage_events (
  id bigserial primary key,
  email text not null,
  kind text not null,
  input_tokens integer not null,
  output_tokens integer not null,
  reasoning_tokens integer not null,
  total_tokens integer not null,
  cost_usd numeric(14, 8) not null,
  created_at timestamptz not null default now()
);

create index if not exists chat_usage_events_email_created
  on chat_usage_events (email, created_at desc);

create table if not exists chat_payments (
  order_id text primary key,
  email text not null,
  payment_id text unique,
  amount_paise integer not null,
  status text not null,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
