-- Organizations (28 Nov 2026). Every teacher account and student account
-- belongs to one. Everyone there was on this day is in "First school"; new
-- accounts start in "Guest users". Admins move people and add organizations
-- on the Users page. (Nothing is shared or hidden by organization yet.)
-- Safe to run more than once.

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

insert into public.organizations (name) values ('First school'), ('Guest users')
on conflict (name) do nothing;

alter table public.organizations enable row level security;
revoke all on public.organizations from anon, authenticated;
grant select on public.organizations to authenticated;

drop policy if exists "Anyone signed in can read organizations" on public.organizations;
create policy "Anyone signed in can read organizations"
  on public.organizations for select to authenticated using (true);

-- The organization new accounts start in.
create or replace function public.guest_organization_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.organizations where name = 'Guest users';
$$;

-- Teachers and students: add the column, put everyone already there in
-- First school (only the first time), then new rows go to Guest users.
do $$
declare
  first_school uuid := (select id from public.organizations where name = 'First school');
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'teachers' and column_name = 'organization_id') then
    alter table public.teachers add column organization_id uuid references public.organizations (id);
    update public.teachers set organization_id = first_school;
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'students' and column_name = 'organization_id') then
    alter table public.students add column organization_id uuid references public.organizations (id);
    update public.students set organization_id = first_school;
  end if;
end;
$$;

alter table public.teachers alter column organization_id set default public.guest_organization_id();
alter table public.students alter column organization_id set default public.guest_organization_id();

-- ---- Admins: add organizations, move people --------------------------------

create or replace function public.add_organization(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Only admins can add organizations.' using errcode = '42501';
  end if;
  insert into public.organizations (name) values (trim(p_name)) returning id into new_id;
  return new_id;
end;
$$;

-- p_kind: 'teacher' (p_id = the teacher's user id) or 'student' (p_id = the student's id).
create or replace function public.set_organization(p_kind text, p_id uuid, p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can move people.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organizations where id = p_organization_id) then
    raise exception 'Unknown organization.' using errcode = '22023';
  end if;
  if p_kind = 'teacher' then
    update public.teachers set organization_id = p_organization_id where user_id = p_id;
  elsif p_kind = 'student' then
    update public.students set organization_id = p_organization_id where id = p_id;
  else
    raise exception 'Unknown kind.' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.add_organization(text) from public, anon;
revoke all on function public.set_organization(text, uuid, uuid) from public, anon;
grant execute on function public.add_organization(text) to authenticated;
grant execute on function public.set_organization(text, uuid, uuid) to authenticated;

-- The student accounts for the Users page, now with their id and organization.
drop function if exists public.student_accounts();
create function public.student_accounts()
returns table (id uuid, display_name text, student_code text, created_at timestamptz, organization_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.display_name, s.student_code, s.created_at, s.organization_id
  from public.students s
  where public.is_admin()
  order by s.display_name;
$$;

revoke all on function public.student_accounts() from public, anon;
grant execute on function public.student_accounts() to authenticated;
