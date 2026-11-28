-- Admins see the student accounts (code + PIN) on the Users page (28 Nov 2026).
create or replace function public.student_accounts()
returns table (display_name text, student_code text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.display_name, s.student_code, s.created_at
  from public.students s
  where public.is_admin()
  order by s.display_name;
$$;

revoke all on function public.student_accounts() from public, anon;
grant execute on function public.student_accounts() to authenticated;
