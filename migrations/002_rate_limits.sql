create table if not exists rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count integer not null
);
