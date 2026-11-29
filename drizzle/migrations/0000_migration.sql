create type public.app_role as enum ('admin','servant');
create type public.grade_level as enum ('1st','2nd','3rd');
create type public.attendance_status as enum ('present','absent','excused');
create type public.check_in_method as enum ('qr','manual');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  assigned_grade text not null default 'all' check (assigned_grade in ('1st','2nd','3rd','all')),
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "read roles" on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "admins insert roles" on public.user_roles for insert to authenticated
with check ((select public.has_role((select auth.uid()),'admin')));
create policy "admins delete roles" on public.user_roles for delete to authenticated
using ((select public.has_role((select auth.uid()),'admin')));
grant insert, delete on public.user_roles to authenticated;

create policy "staff read profiles" on public.profiles for select to authenticated using (true);
create policy "update own or admin" on public.profiles for update to authenticated
using (id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')))
with check (id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));

-- only admins may change assigned_grade
create or replace function public.protect_profile_grade()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.assigned_grade is distinct from old.assigned_grade and not public.has_role(auth.uid(),'admin') then
    new.assigned_grade := old.assigned_grade;
  end if;
  return new;
end $$;
create trigger profiles_protect_grade before update on public.profiles
for each row execute function public.protect_profile_grade();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare is_first boolean;
begin
  select not exists (select 1 from public.user_roles) into is_first;
  insert into public.profiles (id, full_name, email, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), new.email, new.raw_user_meta_data->>'phone');
  insert into public.user_roles (user_id, role) values (new.id, case when is_first then 'admin'::public.app_role else 'servant'::public.app_role end);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create table public.youth (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  parent_phone text,
  grade public.grade_level not null,
  servant_id uuid references public.profiles(id) on delete set null,
  qr_code_value text not null unique default replace(gen_random_uuid()::text,'-',''),
  notes text,
  created_at timestamptz not null default now()
);
create index youth_servant_idx on public.youth (servant_id);
grant select, insert, update, delete on public.youth to authenticated;
grant all on public.youth to service_role;
alter table public.youth enable row level security;
create policy "youth select" on public.youth for select to authenticated
using (servant_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "youth insert" on public.youth for insert to authenticated
with check ((select public.has_role((select auth.uid()),'admin')));
create policy "youth update" on public.youth for update to authenticated
using (servant_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')))
with check (servant_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "youth delete" on public.youth for delete to authenticated
using ((select public.has_role((select auth.uid()),'admin')));

create table public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  session_date date not null default current_date,
  title text not null default 'اجتماع الجمعة',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index sessions_date_idx on public.attendance_sessions (session_date desc);
grant select, insert, update, delete on public.attendance_sessions to authenticated;
grant all on public.attendance_sessions to service_role;
alter table public.attendance_sessions enable row level security;
create policy "sessions read" on public.attendance_sessions for select to authenticated using (true);
create policy "sessions insert" on public.attendance_sessions for insert to authenticated
with check (created_by = (select auth.uid()));
create policy "sessions update" on public.attendance_sessions for update to authenticated
using ((select public.has_role((select auth.uid()),'admin')));
create policy "sessions delete" on public.attendance_sessions for delete to authenticated
using ((select public.has_role((select auth.uid()),'admin')));

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.attendance_sessions(id) on delete cascade,
  youth_id uuid not null references public.youth(id) on delete cascade,
  status public.attendance_status not null default 'present',
  check_in_method public.check_in_method not null default 'manual',
  recorded_by uuid references public.profiles(id) on delete set null,
  "timestamp" timestamptz not null default now(),
  unique (session_id, youth_id)
);
create index records_youth_idx on public.attendance_records (youth_id);
grant select, insert, update, delete on public.attendance_records to authenticated;
grant all on public.attendance_records to service_role;
alter table public.attendance_records enable row level security;
create policy "records select" on public.attendance_records for select to authenticated
using (youth_id in (select id from public.youth where servant_id = (select auth.uid())) or (select public.has_role((select auth.uid()),'admin')));
create policy "records insert" on public.attendance_records for insert to authenticated
with check (recorded_by = (select auth.uid()) and (youth_id in (select id from public.youth where servant_id = (select auth.uid())) or (select public.has_role((select auth.uid()),'admin'))));
create policy "records update" on public.attendance_records for update to authenticated
using (youth_id in (select id from public.youth where servant_id = (select auth.uid())) or (select public.has_role((select auth.uid()),'admin')));
create policy "records delete" on public.attendance_records for delete to authenticated
using (youth_id in (select id from public.youth where servant_id = (select auth.uid())) or (select public.has_role((select auth.uid()),'admin')));

-- door check-in by QR: any staff member can check in any youth at the door, returns minimal info
create or replace function public.check_in_by_qr(_session_id uuid, _code text)
returns json language plpgsql security definer set search_path = public as $$
declare y record; existing uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select yo.id, yo.full_name, yo.grade, p.full_name as servant_name into y
  from public.youth yo left join public.profiles p on p.id = yo.servant_id
  where yo.qr_code_value = _code;
  if y.id is null then return json_build_object('result','not_found'); end if;
  select id into existing from public.attendance_records where session_id = _session_id and youth_id = y.id and status = 'present';
  if existing is not null then
    return json_build_object('result','duplicate','name',y.full_name,'grade',y.grade,'servant',y.servant_name);
  end if;
  insert into public.attendance_records (session_id, youth_id, status, check_in_method, recorded_by)
  values (_session_id, y.id, 'present', 'qr', auth.uid())
  on conflict (session_id, youth_id) do update set status='present', check_in_method='qr', recorded_by=auth.uid(), "timestamp"=now();
  return json_build_object('result','ok','name',y.full_name,'grade',y.grade,'servant',y.servant_name);
end $$;
revoke execute on function public.check_in_by_qr(uuid, text) from public, anon;
grant execute on function public.check_in_by_qr(uuid, text) to authenticated;