create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = public as $$ begin new.updated_at = now(); return new; end; $$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null, email text not null, student_id text, department text, semester integer, profile_image_url text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.subjects (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null, code text, teacher text, default_room text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.timetable_entries (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  day_of_week integer not null check (day_of_week between 0 and 6), start_time time not null, end_time time not null,
  room text, teacher text, semester text, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint timetable_time_order_check check (end_time > start_time));
create table public.reminders (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles (id) on delete cascade,
  timetable_entry_id uuid not null unique references public.timetable_entries (id) on delete cascade,
  minutes_before integer not null check (minutes_before > 0), enabled boolean not null default true,
  notification_title text, notification_body text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.timetable_uploads (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles (id) on delete cascade,
  storage_path text, file_type text, processing_status text not null default 'pending'
  check (processing_status in ('pending','processing','completed','failed')),
  extracted_data jsonb, error_message text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.mcq_history (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles (id) on delete cascade,
  image_path text, question text, options jsonb, answer text, explanation text, confidence numeric,
  created_at timestamptz not null default now());
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles (id) on delete cascade,
  title text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.ai_messages (
  id uuid primary key default gen_random_uuid(), conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  role text not null check (role in ('user','assistant','system')), content text not null,
  created_at timestamptz not null default now());

create index on public.subjects (user_id);
create index on public.timetable_entries (user_id, day_of_week);
create index on public.timetable_entries (subject_id);
create index on public.reminders (user_id);
create index on public.timetable_uploads (user_id);
create index on public.mcq_history (user_id, created_at desc);
create index on public.ai_conversations (user_id, updated_at desc);
create index on public.ai_messages (conversation_id, created_at);

grant select, insert, update, delete on public.profiles, public.subjects, public.timetable_entries, public.reminders, public.timetable_uploads, public.mcq_history, public.ai_conversations, public.ai_messages to authenticated;
grant all on public.profiles, public.subjects, public.timetable_entries, public.reminders, public.timetable_uploads, public.mcq_history, public.ai_conversations, public.ai_messages to service_role;

create or replace function public.enforce_subject_owner() returns trigger language plpgsql set search_path = public as $$
begin if not exists (select 1 from public.subjects s where s.id = new.subject_id and s.user_id = new.user_id) then raise exception 'subject_id must belong to the same user'; end if; return new; end; $$;
create or replace function public.enforce_reminder_owner() returns trigger language plpgsql set search_path = public as $$
begin if not exists (select 1 from public.timetable_entries e where e.id = new.timetable_entry_id and e.user_id = new.user_id) then raise exception 'timetable_entry_id must belong to the same user'; end if; return new; end; $$;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name')), ''), 'Student'), coalesce(new.email, ''))
  on conflict (id) do update set email = excluded.email, updated_at = now();
  return new;
end; $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger subjects_set_updated_at before update on public.subjects for each row execute function public.set_updated_at();
create trigger timetable_entries_set_updated_at before update on public.timetable_entries for each row execute function public.set_updated_at();
create trigger reminders_set_updated_at before update on public.reminders for each row execute function public.set_updated_at();
create trigger timetable_uploads_set_updated_at before update on public.timetable_uploads for each row execute function public.set_updated_at();
create trigger ai_conversations_set_updated_at before update on public.ai_conversations for each row execute function public.set_updated_at();
create trigger timetable_entries_subject_owner before insert or update on public.timetable_entries for each row execute function public.enforce_subject_owner();
create trigger reminders_entry_owner before insert or update on public.reminders for each row execute function public.enforce_reminder_owner();
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.timetable_entries enable row level security;
alter table public.reminders enable row level security;
alter table public.timetable_uploads enable row level security;
alter table public.mcq_history enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;

create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_insert_own on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy subjects_all_own on public.subjects for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy timetable_entries_all_own on public.timetable_entries for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy reminders_all_own on public.reminders for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy timetable_uploads_all_own on public.timetable_uploads for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy mcq_history_all_own on public.mcq_history for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ai_conversations_all_own on public.ai_conversations for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ai_messages_all_own on public.ai_messages for all to authenticated
  using (exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.user_id = auth.uid()));