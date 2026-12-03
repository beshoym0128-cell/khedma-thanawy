CREATE OR REPLACE FUNCTION public.has_full_access(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.has_role(_user_id, 'admin'::public.app_role) $$;

CREATE OR REPLACE FUNCTION public.my_stage()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT stage FROM public.profiles WHERE id = auth.uid() $$;
REVOKE EXECUTE ON FUNCTION public.my_stage() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_stage() TO authenticated, service_role;

DROP POLICY IF EXISTS authenticated_read_profiles ON public.profiles;
CREATE POLICY authenticated_read_profiles ON public.profiles FOR SELECT TO authenticated
USING (id = (select auth.uid()) OR (select public.has_full_access((select auth.uid()))) OR (stage IS NOT NULL AND stage = (select public.my_stage())));