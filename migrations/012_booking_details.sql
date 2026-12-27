alter table booking_requests add column if not exists event_language text not null default '';
alter table booking_requests add column if not exists event_details text not null default '';
