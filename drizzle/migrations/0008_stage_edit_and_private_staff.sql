DROP POLICY IF EXISTS authenticated_read_profiles ON public.profiles;
CREATE POLICY authenticated_read_profiles ON public.profiles FOR SELECT TO authenticated
USING (id = (select auth.uid()) OR (select public.has_full_access((select auth.uid()))));

DROP POLICY IF EXISTS "youth update" ON public.youth;
CREATE POLICY "youth update" ON public.youth FOR UPDATE TO authenticated
USING ((select public.has_full_access((select auth.uid()))) OR grade::text = (select public.my_stage()))
WITH CHECK ((select public.has_full_access((select auth.uid()))) OR grade::text = (select public.my_stage()));

CREATE OR REPLACE FUNCTION public.youth_servant_names()
RETURNS TABLE(youth_id uuid, full_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT y.id, p.full_name FROM public.youth y JOIN public.profiles p ON p.id=y.servant_id
WHERE auth.uid() IS NOT NULL AND (public.has_full_access(auth.uid()) OR y.grade::text=public.my_stage()) $$;
REVOKE EXECUTE ON FUNCTION public.youth_servant_names() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.youth_servant_names() TO authenticated, service_role;

DROP POLICY IF EXISTS "admins insert roles" ON public.user_roles;
DROP POLICY IF EXISTS "admins delete roles" ON public.user_roles;
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM authenticated;

CREATE OR REPLACE FUNCTION public.protect_profile_grade()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$ BEGIN
IF NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'لا يمكن تغيير بيانات حساب الدخول'; END IF;
IF (NEW.assigned_grade IS DISTINCT FROM OLD.assigned_grade OR NEW.stage IS DISTINCT FROM OLD.stage) AND NOT public.has_full_access(auth.uid()) THEN RAISE EXCEPTION 'تغيير المرحلة متاح لأمين الخدمة فقط'; END IF;
IF NEW.assigned_grade IS DISTINCT FROM OLD.assigned_grade THEN NEW.stage := CASE WHEN NEW.assigned_grade IN ('1st','2nd','3rd') THEN NEW.assigned_grade ELSE NULL END; END IF;
RETURN NEW; END $$;