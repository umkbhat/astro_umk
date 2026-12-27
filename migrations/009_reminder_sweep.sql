create table if not exists app_keys (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);

create table if not exists reminder_sweeps (
  id integer primary key,
  last_started_at timestamptz,
  last_finished_at timestamptz
);

insert into reminder_sweeps (id) values (1) on conflict (id) do nothing;
