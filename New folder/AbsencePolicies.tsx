import { useEffect, useState } from "react";
import { ShieldCheck, Save, Loader2 } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

const POLICY_KEY = "SCHEDULED_LESSON_ABSENCE";
const EXPIRED_SUBSCRIPTION_FLAG = "ALLOW_EXPIRED_SUBSCRIPTION_ATTENDANCE";

export default function AbsencePolicies() {
  const policies = trpc.education.absencePolicies.list.useQuery();
  const featureFlags = trpc.education.featureFlags.list.useQuery();
  const setFeatureFlag = trpc.education.featureFlags.set.useMutation({ onSuccess: () => { toast.success("تم تحديث سياسة الاشتراك المنتهي"); void featureFlags.refetch(); }, onError: (error) => toast.error(error.message) });
  const upsert = trpc.education.absencePolicies.upsert.useMutation({
    onSuccess: () => { toast.success("تم حفظ سياسة الغياب وتسجيل التعديل في سجل العمليات"); void policies.refetch(); },
    onError: (error) => toast.error(error.message),
  });
  const policy = policies.data?.find((item) => item.policyKey === POLICY_KEY);
  const allowExpiredSubscription = featureFlags.data?.find((item) => item.featureKey === EXPIRED_SUBSCRIPTION_FLAG)?.enabled ?? false;
  const [lateThresholdMinutes, setLateThresholdMinutes] = useState(15);
  const [autoMarkAbsent, setAutoMarkAbsent] = useState(false);
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!policy) return;
    setLateThresholdMinutes(policy.lateThresholdMinutes);
    setAutoMarkAbsent(policy.autoMarkAbsent);
    setActive(policy.active);
  }, [policy]);

  const save = () => upsert.mutate({ policyKey: POLICY_KEY, lateThresholdMinutes, autoMarkAbsent, active });

  return <DashboardLayout><main dir="rtl" className="edu-page mx-auto max-w-4xl space-y-5">
    <header><p className="text-sm font-semibold text-primary">Edu Hub / إعدادات الحضور</p><h1 className="edu-page-title mt-1 font-bold">سياسة الغياب للحصص المجدولة</h1><p className="mt-2 text-sm text-muted-foreground">حدد متى تُعتبر الحصة متأخرة، وهل يتم إنشاء سجل غياب تلقائيًا بعد انتهاء موعدها.</p></header>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" />سياسة الحصة المجدولة</CardTitle></CardHeader><CardContent className="space-y-6">
      <div className="flex items-center justify-between gap-4 rounded-2xl border p-4"><div><Label htmlFor="active">تفعيل السياسة</Label><p className="mt-1 text-sm text-muted-foreground">عند التعطيل لن تطبق القاعدة على الحصص المجدولة.</p></div><Switch id="active" checked={active} onCheckedChange={setActive} /></div>
      <div className="flex items-center justify-between gap-4 rounded-2xl border p-4"><div><Label htmlFor="auto-absent">إنشاء الغياب تلقائيًا</Label><p className="mt-1 text-sm text-muted-foreground">السماح للنظام بإنشاء سجل غياب للطالب الذي لم يسجل حضوره.</p></div><Switch id="auto-absent" checked={autoMarkAbsent} onCheckedChange={setAutoMarkAbsent} /></div>
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4"><div><Label htmlFor="expired-subscription">السماح بالحضور مع اشتراك منتهي</Label><p className="mt-1 text-sm text-muted-foreground">عند التعطيل يمنع النظام تسجيل الحضور ويظهر تنبيهًا للموظف. عند التفعيل يسمح بالتسجيل مع حفظ حالة الاشتراك.</p></div><Switch id="expired-subscription" checked={allowExpiredSubscription} disabled={setFeatureFlag.isPending} onCheckedChange={(enabled) => setFeatureFlag.mutate({ featureKey: EXPIRED_SUBSCRIPTION_FLAG, enabled })} /></div>
      <div className="max-w-sm space-y-2"><Label htmlFor="late-threshold">حد التأخر بالدقائق</Label><Input id="late-threshold" type="number" min={0} max={1440} value={lateThresholdMinutes} onChange={(event) => setLateThresholdMinutes(Math.max(0, Number(event.target.value) || 0))} /><p className="text-xs text-muted-foreground">بعد هذا الحد يُصنف الحضور كمتأخر بدلًا من حاضر.</p></div>
      <Button onClick={save} disabled={upsert.isPending}>{upsert.isPending ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Save className="ml-2 h-4 w-4" />}حفظ السياسة</Button>
    </CardContent></Card>
  </main></DashboardLayout>;
}
