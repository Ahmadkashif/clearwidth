create table place (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null, address text not null default '', kind text not null, used integer not null default 3,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text
);
create index place_ws on place (workspace_id);
create table stop (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  place_id text not null references place(id) on delete cascade,
  kind text not null, name text not null, built text not null default 'unknown', sort integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text
);
create index stop_place on stop (workspace_id, place_id, sort);
-- One answer for each question at a stop, and what was decided about it.
create table reading (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  stop_id text not null references stop(id) on delete cascade,
  check_id text not null,
  value real, answer text, skip integer not null default 0, unless_answer text, tool text, note text not null default '',
  photo_id text references file(id) on delete set null,
  fix text, quantity real, price real, year integer, other_way text, done_on text, done_note text,
  by_name text not null default '', at text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text,
  unique (stop_id, check_id)
);
create index reading_ws on reading (workspace_id);
create table price (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  fix_id text not null, price real not null, source text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text,
  unique (workspace_id, fix_id)
);
-- The draft is the row without adopted_at. An adopted row holds the whole plan as it was that day.
create table plan (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  official_name text not null default '', official_title text not null default '', official_contact text not null default '',
  budget integer not null default 25000, start_year integer not null, add_percent integer not null default 0,
  staff_50 text not null default 'yes', streets text not null default 'yes', streets_note text not null default '',
  coordinator text not null default '', grievance text not null default '', notice text not null default '', alternate text not null default '',
  public_note text not null default '', inspect_at text not null default '', comments_until text,
  adopted_at text, adopted_on text, adopted_by text, document text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text
);
create unique index plan_one_draft on plan (workspace_id) where adopted_at is null;
create table comment (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  plan_id text not null references plan(id) on delete cascade,
  name text not null default '', body text not null, place text not null default '',
  answer text, answered_by text, answered_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text
);
create index comment_ws on comment (workspace_id, created_at);
