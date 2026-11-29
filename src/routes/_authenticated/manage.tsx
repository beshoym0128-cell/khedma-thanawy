import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Upload, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ROLE_LABEL, servantsQuery, useMe, useYouth, type Role } from "@/lib/queries";
import { GRADE_LABEL, GRADES, type Grade } from "@/lib/attendance";

export const Route = createFileRoute("/_authenticated/manage")({
  head: () => ({ meta: [{ title: "إدارة الخدمة — خدمة ثانوي" }, { name: "description", content: "إدارة الشباب والخدام" }] }),
  component: ManagePage,
});

const selectCls = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

function ManagePage() {
  const { data: me } = useMe();
  if (me && !me.hasFullAccess) return <p className="text-muted-foreground">الصفحة دي لأمين الخدمة والمشرفين بس.</p>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">إدارة الخدمة</h1>
      <Tabs defaultValue="youth">
        <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="youth">الشباب</TabsTrigger><TabsTrigger value="servants">الخدام</TabsTrigger></TabsList>
        <TabsContent value="youth"><YouthAdmin /></TabsContent>
        <TabsContent value="servants"><ServantsAdmin canEditRoles={!!me?.isAdmin} /></TabsContent>
      </Tabs>
    </div>
  );
}

function YouthAdmin() {
  const { data: youth = [] } = useYouth();
  const { data: servants = [] } = useQuery(servantsQuery);
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["youth"] });

  async function assign(id: string, servant_id: string) {
    const { error } = await supabase.from("youth").update({ servant_id: servant_id || null }).eq("id", id);
    if (error) toast.error(error.message); else refresh();
  }

  return (
    <div className="space-y-3 pt-2">
      <div className="grid grid-cols-2 gap-2">
        <AddYouth servants={servants} onDone={refresh} />
        <ImportYouth servants={servants} onDone={refresh} />
      </div>
      <p className="text-sm text-muted-foreground">{youth.length} شاب</p>
      <ul className="space-y-2">
        {youth.map((y) => (
          <li key={y.id} className="rounded-2xl bg-card p-3">
            <Link to="/youth/$id" params={{ id: y.id }} className="font-bold">{y.full_name}</Link>
            <p className="mb-2 text-xs text-muted-foreground">{GRADE_LABEL[y.grade]}</p>
            <select aria-label="الخادم" className={selectCls} value={y.servant_id ?? ""} onChange={(e) => assign(y.id, e.target.value)}>
              <option value="">— بدون خادم —</option>
              {servants.map((s) => <option key={s.id} value={s.id}>{s.full_name || s.email}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}

type ServantLite = { id: string; full_name: string; email: string | null };

function AddYouth({ servants, onDone }: { servants: ServantLite[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ full_name: "", phone: "", parent_phone: "", grade: "1st" as Grade, servant_id: "", birth_date: "" });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("youth").insert({ ...f, servant_id: f.servant_id || null, phone: f.phone || null, parent_phone: f.parent_phone || null, birth_date: f.birth_date || null });
    if (error) { toast.error(error.message); return; }
    toast.success("تمت الإضافة");
    setF({ ...f, full_name: "", phone: "", parent_phone: "", birth_date: "" });
    setOpen(false); onDone();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="hero"><Plus className="size-4" /> إضافة شاب</Button></DialogTrigger>
      <DialogContent dir="rtl">
        <DialogHeader><DialogTitle>شاب جديد</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div className="space-y-1"><Label>الاسم</Label><Input required value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1"><Label>موبايله</Label><Input dir="ltr" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
            <div className="space-y-1"><Label>ولي الأمر</Label><Input dir="ltr" value={f.parent_phone} onChange={(e) => setF({ ...f, parent_phone: e.target.value })} /></div>
          </div>
          <div className="space-y-1"><Label>تاريخ الميلاد (اختياري)</Label><Input type="date" dir="ltr" value={f.birth_date} onChange={(e) => setF({ ...f, birth_date: e.target.value })} /></div>
          <div className="space-y-1"><Label>السنة</Label>
            <select className={selectCls} value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value as Grade })}>{GRADES.map((g) => <option key={g} value={g}>{GRADE_LABEL[g]}</option>)}</select>
          </div>
          <div className="space-y-1"><Label>الخادم</Label>
            <select className={selectCls} value={f.servant_id} onChange={(e) => setF({ ...f, servant_id: e.target.value })}>
              <option value="">— بدون —</option>{servants.map((s) => <option key={s.id} value={s.id}>{s.full_name || s.email}</option>)}
            </select>
          </div>
          <Button type="submit" variant="hero" className="w-full">حفظ</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const gradeMap: Record<string, Grade> = { "1": "1st", "1st": "1st", "أولى": "1st", "اولى": "1st", "2": "2nd", "2nd": "2nd", "تانية": "2nd", "ثانية": "2nd", "3": "3rd", "3rd": "3rd", "تالتة": "3rd", "ثالثة": "3rd" };

function ImportYouth({ servants, onDone }: { servants: ServantLite[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  async function run() {
    const rows = text.split(/\r?\n/).map((l) => l.split(/[,\t،]/).map((c) => c.trim())).filter((c) => c[0]);
    const items = rows.map(([full_name, phone, parent_phone, g, servantEmail]) => ({
      full_name: full_name!,
      phone: phone || null,
      parent_phone: parent_phone || null,
      grade: gradeMap[g ?? ""] ?? ("1st" as Grade),
      servant_id: servants.find((s) => s.email && s.email === servantEmail)?.id ?? null,
    }));
    if (!items.length) { toast.error("مفيش بيانات"); return; }
    const { error } = await supabase.from("youth").insert(items);
    if (error) { toast.error(error.message); return; }
    toast.success(`تم استيراد ${items.length} شاب`);
    setText(""); setOpen(false); onDone();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="secondary"><Upload className="size-4" /> استيراد</Button></DialogTrigger>
      <DialogContent dir="rtl">
        <DialogHeader><DialogTitle>استيراد من Excel</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">انسخ الأعمدة من Excel والصقها هنا، سطر لكل شاب: الاسم، الموبايل، موبايل ولي الأمر، السنة (1/2/3)، إيميل الخادم (اختياري)</p>
        <Textarea rows={8} dir="auto" value={text} onChange={(e) => setText(e.target.value)} placeholder={"مينا عادل, 01012345678, 01198765432, 2"} />
        <Button variant="hero" onClick={run}>استيراد</Button>
      </DialogContent>
    </Dialog>
  );
}

function ServantsAdmin({ canEditRoles }: { canEditRoles: boolean }) {
  const { data: servants = [] } = useQuery(servantsQuery);
  const { data: me } = useMe();
  const meId = me?.id;
  const qc = useQueryClient();
  async function setGrade(id: string, assigned_grade: string) {
    const { error } = await supabase.from("profiles").update({ assigned_grade }).eq("id", id);
    if (error) toast.error(error.message); else qc.invalidateQueries({ queryKey: ["servants"] });
  }
  async function setRole(id: string, role: Role) {
    const del = await supabase.from("user_roles").delete().eq("user_id", id).in("role", ["admin", "supervisor"]);
    if (del.error) { toast.error(del.error.message); return; }
    if (role !== "servant") {
      const { error } = await supabase.from("user_roles").insert({ user_id: id, role });
      if (error) { toast.error(error.message); return; }
    }
    toast.success(`أصبح ${ROLE_LABEL[role]}`);
    qc.invalidateQueries({ queryKey: ["servants"] });
  }
  return (
    <div className="space-y-2 pt-2">
      <p className="text-sm text-muted-foreground">الخدام بيسجلوا حساب من صفحة الدخول، وبعدها توزع عليهم الشباب من تبويب الشباب.</p>
      {servants.map((s) => (
        <div key={s.id} className="rounded-2xl bg-card p-3">
          <div className="flex items-center justify-between">
            <div><p className="font-bold">{s.full_name || "—"}</p><p className="text-xs text-muted-foreground" dir="ltr">{s.email}</p></div>
            {canEditRoles && s.id !== meId ? (
              <select aria-label="الصلاحية" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={s.role} onChange={(e) => setRole(s.id, e.target.value as Role)}>
                <option value="servant">خادم</option>
                <option value="supervisor">مشرف عام</option>
                <option value="admin">أمين الخدمة</option>
              </select>
            ) : (
              <span className="flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary"><ShieldCheck className="size-3.5" /> {ROLE_LABEL[s.role]}</span>
            )}
          </div>
          <select aria-label="سنة الخادم" className={`${selectCls} mt-2`} disabled={!canEditRoles} value={s.assigned_grade} onChange={(e) => setGrade(s.id, e.target.value)}>
            <option value="all">كل السنين</option>{GRADES.map((g) => <option key={g} value={g}>{GRADE_LABEL[g]}</option>)}
          </select>
        </div>
      ))}
    </div>
  );
}
