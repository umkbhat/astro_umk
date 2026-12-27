create table if not exists app_feedback (
  id text primary key,
  email text not null,
  account_name text not null,
  stars integer not null check (stars between 1 and 5),
  thumbs_up boolean not null default false,
  comment text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists app_feedback_created_idx on app_feedback (created_at desc);
create index if not exists app_feedback_email_idx on app_feedback (email, created_at desc);
