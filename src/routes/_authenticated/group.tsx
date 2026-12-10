function AddGroupYouth({
  me,
  defaultSector,
  defaultGrade,
  onAdded,
}: {
  me: NonNullable<ReturnType<typeof useMe>["data"]>;
  defaultSector: SectorKey;
  defaultGrade: Grade;
  onAdded: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const { data: allServants = [] } = useQuery({
    ...servantsQuery,
    enabled: !!me.isAdmin,
  });

  const canChangeSector = !!me.hasFullAccess;
  const canChangeGrade = !!me.hasFullAccess || !!me.isAdmin || !me.stage || me.stage === "all";

  const emptyRow = (): YouthRow => ({
    id: "",
    full_name: "",
    phone: null,
    parent_phone: null,
    grade: defaultGrade,
    sector: defaultSector,
    servant_id: me.isAdmin ? null : me.id,
    birth_date: null,
    notes: null,
    qr_code_value: "",
    created_at: "",
    servant: null,
  });

  const [f, setF] = useState<YouthForm>(() => youthForm(emptyRow()));

  const stageServants = useMemo(() => {
    if (!me.isAdmin) return [];
    const targetSector = (f.sector as SectorKey) || defaultSector;
    const targetGrade = (f.grade as Grade) || defaultGrade;
    return allServants.filter((s) => {
      if (s.is_active === false) return false;
      if (targetSector && s.sector && s.sector !== targetSector) return false;
      if (s.stage && s.stage !== "all" && s.stage !== targetGrade) return false;
      return true;
    });
  }, [me.isAdmin, allServants, f.sector, f.grade, defaultSector, defaultGrade]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.full_name.trim()) {
      toast.error("اكتب اسم المخدوم الأول");
      return;
    }
    setBusy(true);
    try {
      const id = crypto.randomUUID();
      const base = emptyRow();
      const payload = youthUpdate(f, { ...base, id }, canChangeGrade, canChangeSector);
      const servantId = me.isAdmin ? (payload.servant_id ?? null) : me.id;
      const sectorVal = canChangeSector ? payload.sector : (me.sector ?? defaultSector);

      const chosenServant = me.isAdmin
        ? allServants.find((s) => s.id === servantId)?.full_name || ""
        : me.full_name || "";

      const newRow: YouthRow = {
        ...base,
        id,
        ...payload,
        sector: sectorVal,
        servant_id: servantId,
        servant: servantId ? { full_name: chosenServant } : null,
      };

      const { error } = await supabase.from("youth").insert({
        id,
        ...payload,
        sector: sectorVal,
        servant_id: servantId,
      } as never);
      if (error) throw error;

      qc.setQueryData<YouthRow[]>(["youth"], (prev = []) => {
        const next = prev.filter((item) => item.id !== id);
        next.push(newRow);
        return next.sort((a, b) => a.full_name.localeCompare(b.full_name, "ar") || a.id.localeCompare(b.id));
      });

      toast.success("تمت إضافة المخدوم لمجموعتك");
      onAdded();
      setOpen(false);

      await Promise.all([
        qc.invalidateQueries({ queryKey: ["youth"] }),
        qc.invalidateQueries({ queryKey: ["follow-up"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذرت الإضافة");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (!busy) {
          if (val) setF(youthForm(emptyRow()));
          setOpen(val);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="hero">
          <Plus className="size-4" />
          إضافة مخدوم
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>إضافة مخدوم جديد</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <fieldset disabled={busy}>
            <YouthFields
              form={f}
              onChange={setF}
              servants={stageServants}
              fullAccess={!!me.isAdmin}
              canChangeSector={canChangeSector}
              canChangeGrade={canChangeGrade}
            />
          </fieldset>
          <Button type="submit" variant="hero" disabled={busy} className="w-full">
            حفظ
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
