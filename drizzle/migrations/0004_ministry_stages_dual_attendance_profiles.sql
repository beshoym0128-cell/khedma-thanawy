ALTER TABLE public.profiles ADD COLUMN stage text;
UPDATE public.profiles SET stage=assigned_grade WHERE assigned_grade IN ('1st','2nd','3rd');
ALTER TABLE public.profiles ADD CONSTRAINT profiles_stage_valid CHECK (stage IN ('1st','2nd','3rd'));
ALTER TABLE public.youth ADD COLUMN national_id text, ADD COLUMN confession_father text, ADD COLUMN address text, ADD COLUMN photo_path text;
CREATE OR REPLACE FUNCTION public.validate_youth_details() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
IF NEW.national_id IS NOT NULL THEN
NEW.national_id := regexp_replace(translate(NEW.national_id,'٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹','01234567890123456789'),'[[:space:]]','','g');
IF NEW.national_id='' THEN NEW.national_id:=NULL;
ELSIF NEW.national_id !~ '^[0-9]{14}$' THEN RAISE EXCEPTION 'الرقم القومي يجب أن يتكوّن من 14 رقماً بالضبط دون حروف'; END IF;
END IF;
IF TG_OP='UPDATE' AND auth.uid() IS NOT NULL AND NOT public.has_full_access(auth.uid()) THEN
IF NEW.grade IS DISTINCT FROM OLD.grade OR NEW.servant_id IS DISTINCT FROM OLD.servant_id OR NEW.id IS DISTINCT FROM OLD.id OR NEW.qr_code_value IS DISTINCT FROM OLD.qr_code_value OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'لا يمكن تغيير مرحلة الشاب أو الخادم أو هوية الحضور'; END IF;
END IF;
RETURN NEW; END $$;
CREATE TRIGGER youth_validate_details BEFORE INSERT OR UPDATE ON public.youth FOR EACH ROW EXECUTE FUNCTION public.validate_youth_details();
CREATE OR REPLACE FUNCTION public.protect_profile_grade() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'لا يمكن تغيير بيانات حساب الدخول'; END IF;
IF (NEW.assigned_grade IS DISTINCT FROM OLD.assigned_grade OR NEW.stage IS DISTINCT FROM OLD.stage) AND NOT public.has_full_access(auth.uid()) THEN RAISE EXCEPTION 'تغيير المرحلة متاح لأمين الخدمة والمشرف العام فقط'; END IF;
IF NEW.assigned_grade IS DISTINCT FROM OLD.assigned_grade THEN NEW.stage := CASE WHEN NEW.assigned_grade IN ('1st','2nd','3rd') THEN NEW.assigned_grade ELSE NULL END; END IF;
RETURN NEW; END $$;
CREATE INDEX profiles_stage_idx ON public.profiles(stage);
CREATE INDEX youth_grade_idx ON public.youth(grade);
DROP POLICY "youth select" ON public.youth;
CREATE POLICY "youth select" ON public.youth FOR SELECT TO authenticated USING ((select public.has_full_access((select auth.uid()))) OR grade::text=(select stage from public.profiles where id=(select auth.uid())));
ALTER TABLE public.attendance_sessions ADD COLUMN attendance_kind text NOT NULL DEFAULT 'meeting', ADD COLUMN is_open boolean NOT NULL DEFAULT false;
ALTER TABLE public.attendance_sessions ADD CONSTRAINT sessions_kind_valid CHECK (attendance_kind IN ('mass','meeting'));
CREATE INDEX sessions_date_kind_idx ON public.attendance_sessions(session_date,attendance_kind);
DROP POLICY "sessions insert" ON public.attendance_sessions;
CREATE POLICY "sessions insert" ON public.attendance_sessions FOR INSERT TO authenticated WITH CHECK (created_by=(select auth.uid()) AND (select public.has_role((select auth.uid()),'admin')));
DROP POLICY "sessions update" ON public.attendance_sessions;
CREATE POLICY "sessions update" ON public.attendance_sessions FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE OR REPLACE FUNCTION public.require_open_attendance_session() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ DECLARE sid uuid; opened boolean; BEGIN
sid:=CASE WHEN TG_OP='DELETE' THEN OLD.session_id ELSE NEW.session_id END;
SELECT is_open INTO opened FROM public.attendance_sessions WHERE id=sid FOR SHARE;
IF opened IS DISTINCT FROM true THEN RAISE EXCEPTION 'اليوم مغلق؛ يجب أن يفتحه أمين الخدمة أولاً'; END IF;
IF TG_OP='UPDATE' AND NEW.session_id IS DISTINCT FROM OLD.session_id THEN RAISE EXCEPTION 'لا يمكن نقل سجل الحضور إلى يوم آخر'; END IF;
IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW; END $$;
CREATE TRIGGER records_open_session BEFORE INSERT OR UPDATE OR DELETE ON public.attendance_records FOR EACH ROW EXECUTE FUNCTION public.require_open_attendance_session();
DROP POLICY "records select" ON public.attendance_records;
CREATE POLICY "records select" ON public.attendance_records FOR SELECT TO authenticated USING (youth_id IN (select id from public.youth));
DROP POLICY "records insert" ON public.attendance_records;
CREATE POLICY "records insert" ON public.attendance_records FOR INSERT TO authenticated WITH CHECK (recorded_by=(select auth.uid()) AND youth_id IN (select id from public.youth));
DROP POLICY "records update" ON public.attendance_records;
CREATE POLICY "records update" ON public.attendance_records FOR UPDATE TO authenticated USING (youth_id IN (select id from public.youth)) WITH CHECK (recorded_by=(select auth.uid()) AND youth_id IN (select id from public.youth));
DROP POLICY "records delete" ON public.attendance_records;
CREATE POLICY "records delete" ON public.attendance_records FOR DELETE TO authenticated USING (youth_id IN (select id from public.youth));
CREATE TABLE public.staff_attendance_records (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),session_id uuid NOT NULL REFERENCES public.attendance_sessions(id),staff_id uuid NOT NULL REFERENCES public.profiles(id), status public.attendance_status NOT NULL DEFAULT 'present',recorded_by uuid NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now(), UNIQUE(session_id,staff_id));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.staff_attendance_records TO authenticated;
GRANT ALL ON public.staff_attendance_records TO service_role;
ALTER TABLE public.staff_attendance_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin staff select" ON public.staff_attendance_records FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY "admin staff insert" ON public.staff_attendance_records FOR INSERT TO authenticated WITH CHECK (recorded_by=(select auth.uid()) AND (select public.has_role((select auth.uid()),'admin')));
CREATE POLICY "admin staff update" ON public.staff_attendance_records FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK (recorded_by=(select auth.uid()) AND (select public.has_role((select auth.uid()),'admin')));
CREATE POLICY "admin staff delete" ON public.staff_attendance_records FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE INDEX staff_attendance_staff_idx ON public.staff_attendance_records(staff_id);
CREATE INDEX staff_attendance_recorder_idx ON public.staff_attendance_records(recorded_by);
CREATE TRIGGER staff_records_open_session BEFORE INSERT OR UPDATE OR DELETE ON public.staff_attendance_records FOR EACH ROW EXECUTE FUNCTION public.require_open_attendance_session();
CREATE OR REPLACE FUNCTION public.check_in_by_qr(_session_id uuid,_code text) RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE y record; existing uuid; opened boolean; BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'يجب تسجيل الدخول'; END IF;
SELECT is_open INTO opened FROM public.attendance_sessions WHERE id=_session_id FOR SHARE;
IF opened IS DISTINCT FROM true THEN RAISE EXCEPTION 'اليوم مغلق؛ يجب أن يفتحه أمين الخدمة أولاً'; END IF;
SELECT yo.id,yo.full_name,yo.grade,p.full_name AS servant_name INTO y FROM public.youth yo LEFT JOIN public.profiles p ON p.id=yo.servant_id WHERE yo.qr_code_value=_code AND (public.has_full_access(auth.uid()) OR yo.grade::text=(select stage from public.profiles where id=auth.uid()));
IF y.id IS NULL THEN RETURN json_build_object('result','not_found'); END IF;
SELECT id INTO existing FROM public.attendance_records WHERE session_id=_session_id AND youth_id=y.id AND status='present';
IF existing IS NOT NULL THEN RETURN json_build_object('result','duplicate','name',y.full_name,'grade',y.grade,'servant',y.servant_name); END IF;
INSERT INTO public.attendance_records(session_id,youth_id,status,check_in_method,recorded_by) VALUES(_session_id,y.id,'present','qr',auth.uid()) ON CONFLICT(session_id,youth_id) DO UPDATE SET status='present',check_in_method='qr',recorded_by=auth.uid(),timestamp=now();
RETURN json_build_object('result','ok','name',y.full_name,'grade',y.grade,'servant',y.servant_name); END $$;
REVOKE EXECUTE ON FUNCTION public.check_in_by_qr(uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.check_in_by_qr(uuid,text) TO authenticated,service_role;
CREATE POLICY "youth photos read" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='youth-photos' AND (storage.foldername(name))[1] IN (select id::text from public.youth));
CREATE POLICY "youth photos insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='youth-photos' AND ((select public.has_full_access((select auth.uid()))) OR (storage.foldername(name))[1] IN (select id::text from public.youth where servant_id=(select auth.uid()))));
CREATE POLICY "youth photos delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id='youth-photos' AND ((select public.has_full_access((select auth.uid()))) OR (storage.foldername(name))[1] IN (select id::text from public.youth where servant_id=(select auth.uid()))));