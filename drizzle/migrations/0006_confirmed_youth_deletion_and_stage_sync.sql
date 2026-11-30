CREATE OR REPLACE FUNCTION public.require_open_attendance_session() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ DECLARE sid uuid; opened boolean; BEGIN
IF TG_OP='DELETE' AND TG_TABLE_NAME='attendance_records' THEN
IF current_setting('app.deleting_youth',true)=OLD.youth_id::text AND public.has_full_access(auth.uid()) THEN RETURN OLD; END IF;
END IF;
sid:=CASE WHEN TG_OP='DELETE' THEN OLD.session_id ELSE NEW.session_id END;
SELECT is_open INTO opened FROM public.attendance_sessions WHERE id=sid FOR SHARE;
IF opened IS DISTINCT FROM true THEN RAISE EXCEPTION 'اليوم مغلق؛ يجب أن يفتحه أمين الخدمة أولاً'; END IF;
IF TG_OP='UPDATE' AND NEW.session_id IS DISTINCT FROM OLD.session_id THEN RAISE EXCEPTION 'لا يمكن نقل سجل الحضور إلى يوم آخر'; END IF;
IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.delete_youth_confirmed(_id uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE path text; BEGIN
IF auth.uid() IS NULL OR NOT public.has_full_access(auth.uid()) THEN RAISE EXCEPTION 'حذف الشباب متاح للمسؤولين فقط'; END IF;
SELECT photo_path INTO path FROM public.youth WHERE id=_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'الشاب غير موجود'; END IF;
PERFORM set_config('app.deleting_youth',_id::text,true);
DELETE FROM public.attendance_records WHERE youth_id=_id;
DELETE FROM public.youth WHERE id=_id;
PERFORM set_config('app.deleting_youth','',true);
RETURN path; END $$;
REVOKE EXECUTE ON FUNCTION public.delete_youth_confirmed(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.delete_youth_confirmed(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.edit_staff_profile(_id uuid,_full_name text,_assigned_grade text DEFAULT NULL,_role public.app_role DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE caller uuid:=auth.uid(); BEGIN
IF caller IS NULL THEN RAISE EXCEPTION 'يجب تسجيل الدخول'; END IF;
LOCK TABLE public.user_roles IN SHARE ROW EXCLUSIVE MODE;
IF _id<>caller AND NOT public.has_full_access(caller) THEN RAISE EXCEPTION 'غير مسموح بتعديل هذا الخادم'; END IF;
IF nullif(trim(_full_name),'') IS NULL THEN RAISE EXCEPTION 'اكتب اسم الخادم'; END IF;
IF _assigned_grade IS NOT NULL AND (_assigned_grade NOT IN ('all','1st','2nd','3rd') OR NOT public.has_full_access(caller)) THEN RAISE EXCEPTION 'غير مسموح بتغيير المرحلة'; END IF;
IF _role IS NOT NULL THEN
IF NOT public.has_full_access(caller) OR _id=caller THEN RAISE EXCEPTION 'غير مسموح بتغيير هذه الصلاحية'; END IF;
IF public.has_role(_id,'admin') AND _role<>'admin' AND (select count(*) from public.user_roles where role='admin')<=1 THEN RAISE EXCEPTION 'لا يمكن إزالة آخر أمين خدمة'; END IF; END IF;
UPDATE public.profiles SET full_name=trim(_full_name),assigned_grade=coalesce(_assigned_grade,assigned_grade),stage=CASE WHEN _assigned_grade IS NULL THEN stage WHEN _assigned_grade='all' THEN NULL ELSE _assigned_grade END WHERE id=_id;
IF NOT FOUND THEN RAISE EXCEPTION 'الخادم غير موجود'; END IF;
IF _role IS NOT NULL THEN DELETE FROM public.user_roles WHERE user_id=_id; INSERT INTO public.user_roles(user_id,role) VALUES(_id,_role); END IF; END $$;