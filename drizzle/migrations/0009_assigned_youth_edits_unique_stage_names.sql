DROP POLICY IF EXISTS "youth update" ON public.youth;
CREATE POLICY "youth update" ON public.youth FOR UPDATE TO authenticated
USING ((select public.has_full_access((select auth.uid()))) OR (servant_id = (select auth.uid()) AND grade::text = (select public.my_stage())))
WITH CHECK ((select public.has_full_access((select auth.uid()))) OR (servant_id = (select auth.uid()) AND grade::text = (select public.my_stage())));

CREATE OR REPLACE FUNCTION public.normalized_youth_name(_name text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path = public
AS $$ SELECT lower(regexp_replace(btrim(regexp_replace(_name, '[ـًٌٍَُِّْ]', '', 'g')), '[[:space:]]+', ' ', 'g')) $$;
CREATE UNIQUE INDEX youth_unique_name_per_grade ON public.youth (grade, public.normalized_youth_name(full_name));

CREATE OR REPLACE FUNCTION public.prevent_duplicate_youth_name()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$ DECLARE n text := public.normalized_youth_name(NEW.full_name); BEGIN
IF n = '' THEN RAISE EXCEPTION 'اكتب اسم الشاب'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(NEW.grade::text || ':' || n, 0));
IF EXISTS (SELECT 1 FROM public.youth y WHERE y.grade=NEW.grade AND public.normalized_youth_name(y.full_name)=n AND y.id<>NEW.id) THEN
RAISE EXCEPTION 'الاسم مسجل بالفعل في نفس المرحلة؛ راجع الشاب الموجود قبل الإضافة'; END IF;
RETURN NEW;
END $$;
CREATE TRIGGER prevent_duplicate_youth_name BEFORE INSERT OR UPDATE OF full_name, grade ON public.youth FOR EACH ROW EXECUTE FUNCTION public.prevent_duplicate_youth_name();