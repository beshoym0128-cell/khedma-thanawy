ALTER POLICY "update own or admin" ON public.profiles USING (id = (select auth.uid()) OR (select public.has_full_access((select auth.uid())))) WITH CHECK (id = (select auth.uid()) OR (select public.has_full_access((select auth.uid()))));
CREATE OR REPLACE FUNCTION public.protect_profile_grade() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if new.id is distinct from old.id or new.email is distinct from old.email or new.created_at is distinct from old.created_at then
    raise exception 'لا يمكن تغيير بيانات حساب الدخول';
  end if;
  if new.assigned_grade is distinct from old.assigned_grade and not public.has_full_access(auth.uid()) then
    raise exception 'تغيير السنة متاح لأمين الخدمة والمشرف العام فقط';
  end if;
  return new;
end $$;
CREATE OR REPLACE FUNCTION public.edit_staff_profile(_id uuid, _full_name text, _assigned_grade text DEFAULT NULL, _role public.app_role DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare caller uuid := auth.uid();
begin
  if caller is null then raise exception 'يجب تسجيل الدخول'; end if;
  LOCK TABLE public.user_roles IN SHARE ROW EXCLUSIVE MODE;
  if _id <> caller and not public.has_full_access(caller) then raise exception 'غير مسموح بتعديل هذا الخادم'; end if;
  if nullif(trim(_full_name),'') is null then raise exception 'اكتب اسم الخادم'; end if;
  if _assigned_grade is not null and (_assigned_grade not in ('all','1st','2nd','3rd') or not public.has_full_access(caller)) then raise exception 'غير مسموح بتغيير السنة'; end if;
  if _role is not null then
    if not public.has_full_access(caller) or _id = caller then raise exception 'غير مسموح بتغيير هذه الصلاحية'; end if;
    if public.has_role(_id,'admin') and _role <> 'admin' and (select count(*) from public.user_roles where role='admin') <= 1 then raise exception 'لا يمكن إزالة آخر أمين خدمة'; end if;
  end if;
  update public.profiles set full_name=trim(_full_name), assigned_grade=coalesce(_assigned_grade, assigned_grade) where id=_id;
  if not found then raise exception 'الخادم غير موجود'; end if;
  if _role is not null then
    delete from public.user_roles where user_id=_id;
    insert into public.user_roles(user_id,role) values (_id,_role);
  end if;
end $$;
REVOKE ALL ON FUNCTION public.edit_staff_profile(uuid,text,text,public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edit_staff_profile(uuid,text,text,public.app_role) TO authenticated, service_role;
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM authenticated;
COMMENT ON FUNCTION public.edit_staff_profile(uuid,text,text,public.app_role) IS 'Authorized atomic staff edits; preserves auth identity and last coordinator. All application role writes use this function.';