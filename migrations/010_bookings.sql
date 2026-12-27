create table if not exists booking_requests (
  id text primary key,
  email text not null references accounts(email),
  account_name text not null,
  kundli_name text not null,
  event_id text not null,
  event_title text not null,
  event_date text not null,
  window_label text not null default '',
  place_name text not null,
  phone text not null,
  note text not null default '',
  status text not null default 'requested',
  priest_name text,
  priest_phone text,
  owner_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists booking_requests_email_created
  on booking_requests (email, created_at desc);

create index if not exists booking_requests_status_created
  on booking_requests (status, created_at desc);

create table if not exists priest_dues (
  id text primary key,
  booking_id text not null references booking_requests(id),
  priest_name text not null,
  amount_inr integer not null,
  status text not null default 'unpaid',
  created_at timestamptz not null default now(),
  received_at timestamptz
);

create index if not exists priest_dues_booking on priest_dues (booking_id);
