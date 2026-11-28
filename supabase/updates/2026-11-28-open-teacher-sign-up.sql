-- Anyone who signs in with Google becomes a teacher (28 Nov 2026), so:
-- the owner (is_owner) is the only one who sees every teacher and the
-- contact messages; other teachers see only their own teacher row.

alter table public.teachers
  add column if not exists is_owner boolean not null default false;

update public.teachers set is_owner = true where username = 'gregory';

-- True when the signed-in user is the owner.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.teachers where user_id = auth.uid() and is_owner);
$$;

grant execute on function public.is_owner() to anon, authenticated;

drop policy if exists "Teachers can see the teachers" on public.teachers;
create policy "Teachers see themselves; the owner sees everyone"
  on public.teachers for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_owner()));

drop policy if exists "Teachers can read messages" on public.contact_messages;
create policy "The owner can read messages"
  on public.contact_messages for select to authenticated
  using ((select public.is_owner()));
