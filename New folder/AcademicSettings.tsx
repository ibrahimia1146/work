import { useState } from "react";
import { Settings2, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";

const categories = [
  ["stage", "مرحلة"], ["system", "نظام"], ["grade", "صف"], ["track", "تخصص"], ["section", "شعبة"],
] as const;

export default function AcademicSettings() {
  const [category, setCategory] = useState<(typeof categories)[number][0]>("stage");
  const [parentKey, setParentKey] = useState("");
  const [optionKey, setOptionKey] = useState("");
  const [label, setLabel] = useState("");
  const options = trpc.education.academicOptions.list.useQuery({ category });
  const rules = trpc.education.duplicateRules.list.useQuery();
  const upsertOption = trpc.education.academicOptions.upsert.useMutation({ onSuccess: () => { toast.success("تم حفظ الخيار الأكاديمي"); setOptionKey(""); setLabel(""); void options.refetch(); }, onError: (error) => toast.error(error.message) });
  const upsertRules = trpc.education.duplicateRules.upsert.useMutation({ onSuccess: () => { toast.success("تم حفظ قواعد منع التكرار"); void rules.refetch(); }, onError: (error) => toast.error(error.message) });
  const current = rules.data?.[0] ?? { policyKey: "DEFAULT", enforceAccountEmailUnique: true, enforceEmployeePhoneUnique: false, enforceTeacherEmailUnique: false, enforceTeacherPhoneUnique: false };
  return <DashboardLayout><main dir="rtl" className="edu-page mx-auto max-w-7xl space-y-5"><header><p className="text-sm font-semibold text-primary">Edu Hub / إعدادات التعليم</p><h1 className="edu-page-title mt-1 font-bold">الهيكل الأكاديمي وقواعد التكرار</h1><p className="mt-2 text-sm text-muted-foreground">إدارة الخيارات المستخدمة في تسجيل الطلاب والمدرسين والحصص، مع حفظ قواعد البيانات ومنع التكرار.</p></header><Card><CardHeader><CardTitle className="flex items-center gap-2"><Settings2 className="h-5 w-5 text-primary" />الخيارات الأكاديمية</CardTitle></CardHeader><CardContent><div className="grid gap-3 sm:grid-cols-4"><div className="space-y-2"><Label>نوع الخيار</Label><select className="h-10 w-full rounded-xl border bg-background px-3 text-sm" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>{categories.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></div><div className="space-y-2"><Label>المفتاح الأب اختياري</Label><Input dir="ltr" value={parentKey} onChange={(e) => setParentKey(e.target.value)} placeholder="secondary" /></div><div className="space-y-2"><Label>المفتاح</Label><Input dir="ltr" value={optionKey} onChange={(e) => setOptionKey(e.target.value)} placeholder="primary" /></div><div className="space-y-2"><Label>الاسم الظاهر</Label><div className="flex gap-2"><Input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="ابتدائي" /><Button type="button" size="icon" disabled={upsertOption.isPending || !optionKey || !label} onClick={() => upsertOption.mutate({ category, parentKey: parentKey || null, optionKey, label, active: true, sortOrder: 0 })}>{upsertOption.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}</Button></div></div></div><div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{options.data?.map((option) => <div key={option.id} className="rounded-xl border p-3"><p className="font-semibold">{option.label}</p><p dir="ltr" className="text-xs text-muted-foreground">{option.optionKey}{option.parentKey ? ` / ${option.parentKey}` : ""}</p></div>)}{!options.data?.length && <p className="text-sm text-muted-foreground">لا توجد خيارات محفوظة لهذا النوع بعد.</p>}</div></CardContent></Card><Card><CardHeader><CardTitle>قواعد منع التكرار</CardTitle></CardHeader><CardContent><div className="grid gap-3 sm:grid-cols-2">{(["enforceAccountEmailUnique", "enforceEmployeePhoneUnique", "enforceTeacherEmailUnique", "enforceTeacherPhoneUnique"] as const).map((key) => <label key={key} className="flex items-center gap-2 rounded-xl border p-3 text-sm"><input type="checkbox" checked={Boolean(current[key])} onChange={(e) => upsertRules.mutate({ ...current, [key]: e.target.checked })} />{key === "enforceAccountEmailUnique" ? "منع تكرار بريد الحسابات" : key === "enforceEmployeePhoneUnique" ? "منع تكرار هاتف الموظفين" : key === "enforceTeacherEmailUnique" ? "منع تكرار بريد المدرسين" : "منع تكرار هاتف المدرسين"}</label>)}</div><p className="mt-3 text-xs text-muted-foreground">تطبق القواعد على الخادم قبل الحفظ، وتدعمها قيود قاعدة البيانات المتاحة دون تعديل السجلات القديمة المتعارضة.</p></CardContent></Card></main></DashboardLayout>;
}
