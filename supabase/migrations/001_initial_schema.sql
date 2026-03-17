-- Enable pgvector extension (ready for Phase 2)
create extension if not exists vector;

-- Enums
create type chunk_layer as enum ('episodic', 'semantic', 'procedural');
create type chunk_status as enum ('active', 'pending_delete', 'deleted', 'promoted', 'replaced');
create type message_role as enum ('user', 'assistant');

-- Sessions
create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

alter table sessions enable row level security;
create policy "Users can manage their own sessions"
  on sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index idx_sessions_user on sessions(user_id);

-- Messages
create table messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  role message_role not null,
  content text not null,
  created_at timestamptz not null default now()
);

alter table messages enable row level security;
create policy "Users can manage messages in their sessions"
  on messages for all
  using (
    exists (
      select 1 from sessions where sessions.id = messages.session_id and sessions.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from sessions where sessions.id = messages.session_id and sessions.user_id = auth.uid()
    )
  );

create index idx_messages_session on messages(session_id, created_at);

-- Memory Chunks
create table memory_chunks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references sessions(id) on delete cascade,
  content text not null,
  summary text,
  embedding vector(1536), -- null during Phase 1 (context-window mode)
  layer chunk_layer not null default 'episodic',
  weight real not null default 0.5,
  status chunk_status not null default 'active',
  version integer not null default 1,
  parent_id uuid references memory_chunks(id),
  promote_flagged boolean not null default false,
  delete_countdown_start timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table memory_chunks enable row level security;
create policy "Users can manage their own memory chunks"
  on memory_chunks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index idx_chunks_user_active on memory_chunks(user_id) where status = 'active';
create index idx_chunks_user_layer on memory_chunks(user_id, layer);
create index idx_chunks_session on memory_chunks(session_id);
create index idx_chunks_parent on memory_chunks(parent_id) where parent_id is not null;

-- Chunk-Message Links
create table chunk_message_links (
  id uuid primary key default gen_random_uuid(),
  chunk_id uuid not null references memory_chunks(id) on delete cascade,
  message_id uuid not null references messages(id) on delete cascade,
  relevance_score real not null default 0.0
);

alter table chunk_message_links enable row level security;
create policy "Users can view their own chunk-message links"
  on chunk_message_links for all
  using (
    exists (
      select 1 from memory_chunks where memory_chunks.id = chunk_message_links.chunk_id and memory_chunks.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from memory_chunks where memory_chunks.id = chunk_message_links.chunk_id and memory_chunks.user_id = auth.uid()
    )
  );

create index idx_links_chunk on chunk_message_links(chunk_id);
create index idx_links_message on chunk_message_links(message_id);

-- Auto-update updated_at on memory_chunks
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_chunks_updated_at
  before update on memory_chunks
  for each row execute function update_updated_at();
