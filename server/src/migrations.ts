// The SQL migrations, in order. Never change one that is released: add a new one.
// Each statement ends with `;` at the end of a line.

export const MIGRATIONS: readonly string[] = [
  `
create table users (
  id text primary key,
  login text not null,
  name text not null default '',
  avatar_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index users_login on users (lower(login));

create table threads (
  id text primary key,
  page text not null,
  anchor jsonb not null,
  state text not null check (state in ('open', 'resolved', 'outdated')),
  anchor_lost boolean not null default false,
  checked_hash text not null default '',
  author_id text not null references users (id),
  resolved_by_id text references users (id),
  created_at timestamptz not null,
  resolved_at timestamptz
);
create index threads_page on threads (page, created_at);

create table comments (
  id text primary key,
  thread_id text not null references threads (id),
  body text not null,
  deleted boolean not null default false,
  author_id text not null references users (id),
  created_at timestamptz not null,
  edited_at timestamptz
);
create index comments_thread on comments (thread_id, created_at);

create table documents (
  id text primary key,
  title text not null,
  kind text not null default 'note',
  project text not null,
  grp text not null default '',
  parent text,
  status text not null,
  owner_id text not null references users (id),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  publish jsonb not null,
  pr_repo text,
  pr_number integer,
  pr_branch text,
  base_hash text
);

create table comment_events (
  id text primary key,
  document_id text not null references documents (id),
  thread_id text not null,
  comment_id text not null,
  kind text not null,
  author_id text not null references users (id),
  created_at timestamptz not null
);
create index comment_events_document on comment_events (document_id, thread_id, created_at);

create table doc_updates (
  seq bigserial primary key,
  room text not null,
  doc text not null,
  data text not null
);
create index doc_updates_doc on doc_updates (room, doc, seq);

create table notifications (
  seq bigserial primary key,
  user_id text not null,
  id text not null,
  resource jsonb not null,
  read_at text,
  archived_at text,
  unique (user_id, id)
);
create index notifications_user on notifications (user_id, seq);
`,
]
