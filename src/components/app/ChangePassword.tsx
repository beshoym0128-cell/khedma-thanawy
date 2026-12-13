import { useId, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Changes the password of the signed-in account only. Not a <form>, so it can sit next to other forms. */
export function ChangePassword() {
  const prefix = useId();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setError("");
    if (password.length < 8) { setError("الباسورد 8 حروف أو أرقام على الأقل"); return; }
    if (password !== confirm) { setError("الباسوردين مش متطابقين"); return; }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) { setError(updateError.message); return; }
    setPassword(""); setConfirm("");
    toast.success("تم تغيير الباسورد");
  }

  return (
    <div className="mt-4 space-y-3 rounded-lg border p-3">
      <p className="text-sm font-bold">تغيير الباسورد</p>
      <div className="space-y-1"><Label htmlFor={`${prefix}-p`}>الباسورد الجديد</Label><Input id={`${prefix}-p`} type="password" dir="ltr" autoComplete="new-password" disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      <div className="space-y-1"><Label htmlFor={`${prefix}-c`}>تأكيد الباسورد</Label><Input id={`${prefix}-c`} type="password" dir="ltr" autoComplete="new-password" disabled={busy} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="button" variant="secondary" className="w-full" disabled={busy || !password} onClick={() => void save()}>
        {busy && <LoaderCircle className="size-4 animate-spin" />}تغيير الباسورد
      </Button>
    </div>
  );
}
