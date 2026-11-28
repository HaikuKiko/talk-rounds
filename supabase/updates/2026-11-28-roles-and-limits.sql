-- Roles and daily AI limits (28 Nov 2026).
--
-- Every teacher row has a role: 'admin' (sees and changes everything on the
-- Users page), 'teacher', 'guest_teacher' (new Google sign-ups: a teacher with
-- low limits, until an admin makes them a teacher), or 'student' (a teacher
-- account switched off: no
-- teacher pages, the student limits; kept so a Google sign-in does not make a
-- new teacher again). Everyone without a teacher row is a student.
-- role_limits holds each role's daily AI limits; only admins can change them.
-- is_owner is replaced by role = 'admin' (is_owner() now means "is an admin").
-- Safe to run more than once.

alter table public.teachers
  add column if not exists role text not null default 'guest_teacher';
alter table public.teachers alter column role set default 'guest_teacher';
alter table public.teachers drop constraint if exists teachers_role_check;
alter table public.teachers add constraint teachers_role_check
  check (role in ('admin', 'teacher', 'guest_teacher', 'student'));

-- The owner becomes the admin (only while the old is_owner column is still there).
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'teachers' and column_name = 'is_owner') then
    update public.teachers set role = 'admin' where is_owner;
  end if;
end;
$$;

-- True when the signed-in user is an admin.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.teachers where user_id = auth.uid() and role = 'admin');
$$;

-- Old name, kept for the existing policies: the same as is_admin().
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin();
$$;

-- Admins, teachers and guest teachers (a row switched to 'student' is not a teacher).
create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.teachers where user_id = auth.uid() and role in ('admin', 'teacher', 'guest_teacher'));
$$;

grant execute on function public.is_admin() to anon, authenticated;

alter table public.teachers drop column if exists is_owner;

-- ---- Daily AI limits per role ------------------------------------------------

create table if not exists public.role_limits (
  role text primary key,
  writing_feedback integer not null check (writing_feedback between 0 and 1000),
  photo_readings integer not null check (photo_readings between 0 and 1000),
  essay_markings integer not null check (essay_markings between 0 and 1000),
  quiz_sets integer not null check (quiz_sets between 0 and 1000),
  updated_at timestamptz not null default now()
);

alter table public.role_limits drop constraint if exists role_limits_role_check;
alter table public.role_limits add constraint role_limits_role_check
  check (role in ('admin', 'teacher', 'guest_teacher', 'student'));

insert into public.role_limits (role, writing_feedback, photo_readings, essay_markings, quiz_sets) values
  ('admin', 50, 100, 50, 10),
  ('teacher', 25, 50, 25, 5),
  ('guest_teacher', 3, 5, 3, 1),
  ('student', 50, 50, 0, 0)
on conflict (role) do nothing;

-- Teachers' first limits were lower before guest teachers existed: raise them (unless changed since).
update public.role_limits
  set writing_feedback = 25, photo_readings = 50, essay_markings = 25, quiz_sets = 5
  where role = 'teacher' and writing_feedback = 10 and photo_readings = 20
    and essay_markings = 10 and quiz_sets = 2;

alter table public.role_limits enable row level security;
revoke all on public.role_limits from anon, authenticated;
grant select on public.role_limits to authenticated;
grant update (writing_feedback, photo_readings, essay_markings, quiz_sets, updated_at) on public.role_limits to authenticated;

drop policy if exists "Anyone signed in can read the limits" on public.role_limits;
create policy "Anyone signed in can read the limits"
  on public.role_limits for select to authenticated using (true);

drop policy if exists "Admins can change the limits" on public.role_limits;
create policy "Admins can change the limits"
  on public.role_limits for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---- Changing someone's role ---------------------------------------------------

-- An admin sets a teacher account's role. There is always at least one admin.
create or replace function public.set_teacher_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change roles.' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'teacher', 'guest_teacher', 'student') then
    raise exception 'Unknown role.' using errcode = '22023';
  end if;
  if p_role <> 'admin'
     and exists (select 1 from public.teachers where user_id = p_user_id and role = 'admin')
     and (select count(*) from public.teachers where role = 'admin') <= 1 then
    raise exception 'There must always be at least one admin.' using errcode = '22023';
  end if;
  update public.teachers set role = p_role where user_id = p_user_id;
end;
$$;

revoke all on function public.set_teacher_role(uuid, text) from public, anon;
grant execute on function public.set_teacher_role(uuid, text) to authenticated;

-- How many student accounts (code + PIN) there are, for the Users page.
create or replace function public.student_account_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_admin() then (select count(*)::integer from public.students) else 0 end;
$$;

grant execute on function public.student_account_count() to authenticated;
