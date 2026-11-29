alter type public.app_role add value if not exists 'supervisor';

create or replace function public.has_full_access(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role::text in ('admin','supervisor'))
$$;
revoke execute on function public.has_full_access(uuid) from public, anon;
grant execute on function public.has_full_access(uuid) to authenticated, service_role;

drop policy "youth select" on public.youth;
drop policy "youth insert" on public.youth;
drop policy "youth update" on public.youth;
drop policy "youth delete" on public.youth;
create policy "youth select" on public.youth for select to authenticated
using (servant_id = (select auth.uid()) or (select public.has_full_access((select auth.uid()))));
create policy "youth insert" on public.youth for insert to authenticated
with check ((select public.has_full_access((select auth.uid()))));
create policy "youth update" on public.youth for update to authenticated
using (servant_id = (select auth.uid()) or (select public.has_full_access((select auth.uid()))))
with check (servant_id = (select auth.uid()) or (select public.has_full_access((select auth.uid()))));
create policy "youth delete" on public.youth for delete to authenticated
using ((select public.has_full_access((select auth.uid()))));

drop policy "records select" on public.attendance_records;
drop policy "records insert" on public.attendance_records;
drop policy "records update" on public.attendance_records;
drop policy "records delete" on public.attendance_records;
create policy "records select" on public.attendance_records for select to authenticated
using (youth_id in (select id from public.youth where servant_id = (select auth.uid())) or (select public.has_full_access((select auth.uid()))));
create policy "records insert" on public.attendance_records for insert to authenticated
with check (recorded_by = (select auth.uid()) and (youth_id in (select id from public.youth where servant_id = (select auth.uid())) or (select public.has_full_access((select auth.uid())))));
create policy "records update" on public.attendance_records for update to authenticated
using (youth_id in (select id from public.youth where servant_id = (select auth.uid())) or (select public.has_full_access((select auth.uid()))));
create policy "records delete" on public.attendance_records for delete to authenticated
using (youth_id in (select id from public.youth where servant_id = (select auth.uid())) or (select public.has_full_access((select auth.uid()))));

drop policy "sessions update" on public.attendance_sessions;
drop policy "sessions delete" on public.attendance_sessions;
create policy "sessions update" on public.attendance_sessions for update to authenticated
using ((select public.has_full_access((select auth.uid()))));
create policy "sessions delete" on public.attendance_sessions for delete to authenticated
using ((select public.has_full_access((select auth.uid()))));

-- admins can read all role rows; supervisors also need to see roles list for the UI
drop policy "read roles" on public.user_roles;
create policy "read roles" on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or (select public.has_full_access((select auth.uid()))));