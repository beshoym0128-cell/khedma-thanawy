CREATE OR REPLACE FUNCTION public.open_attendance_session(_date date,_kind text,_title text) RETURNS public.attendance_sessions LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE s public.attendance_sessions; BEGIN
IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'فتح اليوم متاح لأمين الخدمة فقط'; END IF;
IF _kind NOT IN ('mass','meeting') OR nullif(trim(_title),'') IS NULL THEN RAISE EXCEPTION 'اختر نوع الحضور واكتب اسم اليوم'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(_date::text || ':' || _kind,0));
SELECT * INTO s FROM public.attendance_sessions WHERE session_date=_date AND attendance_kind=_kind ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
IF s.id IS NULL THEN INSERT INTO public.attendance_sessions(session_date,attendance_kind,title,is_open,created_by) VALUES(_date,_kind,trim(_title),true,auth.uid()) RETURNING * INTO s;
ELSE UPDATE public.attendance_sessions SET is_open=true WHERE id=s.id RETURNING * INTO s; END IF;
RETURN s; END $$;
REVOKE EXECUTE ON FUNCTION public.open_attendance_session(date,text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.open_attendance_session(date,text,text) TO authenticated,service_role;