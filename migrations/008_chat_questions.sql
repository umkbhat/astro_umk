alter table chat_plans add column if not exists questions_asked integer not null default 0;

alter table chat_usage_events add column if not exists question text;
alter table chat_usage_events add column if not exists response text;
alter table chat_usage_events add column if not exists locale text;
alter table chat_usage_events add column if not exists source text;
