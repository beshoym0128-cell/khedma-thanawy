DROP POLICY IF EXISTS authenticated_read_profiles ON public.profiles;
DROP FUNCTION IF EXISTS public.has_full_access(uuid);

CREATE OR REPLACE FUNCTION public.has_full_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.has_role((select auth.uid()), 'admin'::public.app_role),
    false
  );
$$;

REVOKE EXECUTE ON FUNCTION public.has_full_access() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_full_access() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.my_stage()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT stage FROM public.profiles WHERE id = (select auth.uid())
$$;

REVOKE EXECUTE ON FUNCTION public.my_stage() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_stage() TO authenticated, service_role;

CREATE POLICY authenticated_read_profiles ON public.profiles
FOR SELECT TO authenticated
USING (
  id = (select auth.uid())
  OR (select public.has_full_access())
  OR (stage IS NOT NULL AND stage = (select public.my_stage()))
);
