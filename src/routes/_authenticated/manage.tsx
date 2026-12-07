type ServantLite = { id: string; full_name: string; email: string | null };

function AddYouth({
  servants,
  defaultSector,
  onDone,
}: {
  servants: ServantLite[];
  defaultSector: SectorKey;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const emptyRow = (): YouthRow => ({
    id: "",
    full_name: "",
    phone: null,
    parent_phone: null,
    grade: "1st",
    sector: defaultSector,
    servant_id: null,
    birth_date: null,
    notes: null,
    qr_code_value: "",
    created_at: "",
    servant: null,
  });
  const empty = (): YouthForm => youthForm(emptyRow());
  const [f, setF] = useState<YouthForm>(empty);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const id = crypto.randomUUID();
      const payload = youthUpdate(f, { ...emptyRow(), id }, true);
      const { error } = await supabase.from("youth").insert({ id, ...payload } as never);
      if (error) throw error;
      toast.success("تمت الإضافة");
      setF(empty());
      setOpen(false);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذرت الإضافة");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) {
          if (value) setF(empty());
          setOpen(value);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="hero">
          <Plus className="size-4" />
          إضافة مخدوم
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>مخدوم جديد</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <fieldset disabled={busy}>
            <YouthFields form={f} onChange={setF} servants={servants} fullAccess />
          </fieldset>
          <Button type="submit" variant="hero" disabled={busy} className="w-full">
            حفظ
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const gradeMap: Record<string, Grade> = {
  "1": "1st",
  "1st": "1st",
  أولى: "1st",
  اولى: "1st",
  "2": "2nd",
  "2nd": "2nd",
  تانية: "2nd",
  ثانية: "2nd",
  "3": "3rd",
  "3rd": "3rd",
  تالتة: "3rd",
  ثالثة: "3rd",
};

const sectorMap: Record<string, SectorKey> = {
  prep_boys: "prep_boys",
  "إعدادي أولاد": "prep_boys",
  "اعدادي اولاد": "prep_boys",
  prep_girls: "prep_girls",
  "إعدادي بنات": "prep_girls",
  "اعدادي بنات": "prep_girls",
  sec_boys: "sec_boys",
  "ثانوي أولاد": "sec_boys",
  "ثانوي اولاد": "sec_boys",
  sec_girls: "sec_girls",
  "ثانوي بنات": "sec_girls",
};

function ImportYouth({
  servants,
  defaultSector,
  onDone,
}: {
  servants: ServantLite[];
  defaultSector: SectorKey;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [sector, setSector] = useState<SectorKey>(defaultSector);
  const [text, setText] = useState("");

  async function run() {
    const rows = text
      .split(/\r?\n/)
      .map((l) => l.split(/[,\t،]/).map((c) => c.trim()))
      .filter((c) => c[0]);

    const items = rows.map(([full_name, phone, parent_phone, g, servantEmail, sec]) => {
      const rowSector = (sec && sectorMap[sec]) || sector;
      return {
        full_name: full_name ?? "",
        phone: phone || null,
        parent_phone: parent_phone || null,
        grade: gradeMap[g ?? ""] ?? ("1st" as Grade),
        sector: rowSector,
        servant_id: servants.find((s) => s.email && s.email === servantEmail)?.id ?? null,
      };
    });

    const duplicate = findDuplicateYouthName(items);
    if (duplicate) {
      toast.error(`الاسم مكرر في نفس القطاع والمرحلة: ${duplicate}`);
      return;
    }
    if (!items.length) {
      toast.error("مفيش بيانات");
      return;
    }
    const { error } = await supabase.from("youth").insert(items as never);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`تم استيراد ${items.length} مخدوم`);
    setText("");
    setOpen(false);
    onDone();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (value) setSector(defaultSector);
        setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Upload className="size-4" /> استيراد
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl">
        <DialogHeader>
          <DialogTitle>استيراد من Excel</DialogTitle>
        </DialogHeader>
        <div className="space-y-1">
          <Label>القطاع الافتراضي للاستيراد</Label>
          <select
            className={selectCls}
            value={sector}
            onChange={(e) => setSector(e.target.value as SectorKey)}
          >
            {SECTORS.map((s) => (
              <option key={s} value={s}>
                {SECTOR_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <p className="text-sm text-muted-foreground">
          انسخ الأعمدة من Excel والصقها هنا، سطر لكل مخدوم: الاسم، الموبايل، موبايل ولي الأمر، السنة (1/2/3)، إيميل الخادم (اختياري)
        </p>
        <Textarea
          rows={8}
          dir="auto"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"مينا عادل, 01012345678, 01198765432, 2"}
        />
        <Button variant="hero" onClick={run}>
          استيراد
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function ServantsAdmin({ sectorFilter }: { sectorFilter: SelectedSector }) {
  const { data: all = [] } = useQuery(servantsQuery);
  const [q, setQ] = useState("");
  const servants = all
    .filter((s) => {
      if (sectorFilter === "all") return true;
      const sectorKey = (s as { sector?: SectorKey | null }).sector ?? null;
      return !sectorKey || sectorKey === sectorFilter;
    })
    .filter((s) => matchesSearch(q, s.full_name, s.email, s.phone));

  return (
    <div className="space-y-2 pt-2">
      <SearchBox value={q} onChange={setQ} placeholder="ابحث باسم الخادم أو البريد…" />
      <p className="text-sm text-muted-foreground">
        الخدام بيسجلوا حساب من صفحة الدخول، وبعدها توزع عليهم المخدومين من تبويب المخدومين.
      </p>
      {servants.map((s) => {
        const sectorKey = (s as { sector?: SectorKey | null }).sector ?? null;
        return (
          <div key={s.id} className="rounded-2xl bg-card p-3">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <Link to="/staff/$id" params={{ id: s.id }} className="break-words font-bold text-primary">
                  {s.full_name || "—"}
                </Link>
                <p className="break-all text-xs text-muted-foreground" dir="ltr">
                  {s.email}
                </p>
              </div>
              <EditStaff staff={s} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1 font-bold text-primary">
                <ShieldCheck className="size-3.5" />
                {ROLE_LABEL[s.role]}
              </span>
              {sectorKey && <span>{SECTOR_LABEL[sectorKey]}</span>}
              <span>
                {s.stage && s.stage !== "all"
                  ? gradeLabelForSector(s.stage as Grade, sectorKey)
                  : "لم تحدد مرحلة"}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
