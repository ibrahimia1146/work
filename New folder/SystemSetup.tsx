import { useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Building2, CheckCircle2, DoorOpen, Loader2, MapPin, Plus } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export default function SystemSetup() {
  const [organization, setOrganization] = useState({ name: "", code: "" });
  const [branch, setBranch] = useState({ organizationId: "", name: "", code: "" });
  const [room, setRoom] = useState({ branchId: "", name: "", capacity: "30" });
  const organizations = trpc.platform.organizations.list.useQuery(undefined, { retry: false });
  const branches = trpc.platform.branches.list.useQuery({ organizationId: branch.organizationId ? Number(branch.organizationId) : undefined }, { retry: false });
  const rooms = trpc.platform.rooms.list.useQuery({ branchId: room.branchId ? Number(room.branchId) : undefined }, { retry: false });
  const createOrganization = trpc.platform.organizations.create.useMutation({
    onSuccess: async (created) => { toast.success("تم إنشاء المؤسسة"); setOrganization({ name: "", code: "" }); await organizations.refetch(); if (created?.id) setBranch((current) => ({ ...current, organizationId: String(created.id) })); },
    onError: (error) => toast.error(error.message),
  });
  const createBranch = trpc.platform.branches.create.useMutation({
    onSuccess: async (created) => { toast.success("تم إنشاء الفرع"); setBranch((current) => ({ ...current, name: "", code: "" })); await branches.refetch(); if (created?.id) setRoom((current) => ({ ...current, branchId: String(created.id) })); },
    onError: (error) => toast.error(error.message),
  });
  const createRoom = trpc.platform.rooms.create.useMutation({
    onSuccess: async () => { toast.success("تم إنشاء القاعة"); setRoom((current) => ({ ...current, name: "", capacity: "30" })); await rooms.refetch(); },
    onError: (error) => toast.error(error.message),
  });
  return <DashboardLayout><main dir="rtl" className="edu-page mx-auto max-w-6xl space-y-6">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-sm font-semibold text-primary">Edu Hub / البدء من الصفر</p><h1 className="edu-page-title mt-2 font-bold">إعداد السنتر لأول مرة</h1><p className="mt-2 max-w-2xl leading-7 text-muted-foreground">أنشئ الهيكل الأساسي للنظام الفارغ بالترتيب: مؤسسة، فرع، ثم قاعة. لا توجد بيانات تجريبية أو سجلات مسبقة.</p></div>
      <Link href="/dashboard"><Button variant="outline"><ArrowLeft className="ml-2 h-4 w-4" />العودة للوحة التحكم</Button></Link>
    </header>
    <div className="grid gap-4 md:grid-cols-3">
      <StepCard number="١" icon={Building2} title="المؤسسة" done={Boolean(organizations.data?.length)} count={organizations.data?.length ?? 0} />
      <StepCard number="٢" icon={MapPin} title="الفروع" done={Boolean(branches.data?.length)} count={branches.data?.length ?? 0} />
      <StepCard number="٣" icon={DoorOpen} title="القاعات" done={Boolean(rooms.data?.length)} count={rooms.data?.length ?? 0} />
    </div>
    <div className="grid gap-5 lg:grid-cols-3">
      <SetupCard icon={Building2} title="إنشاء المؤسسة" description="الكيان الرئيسي الذي يجمع فروع السنتر." onSubmit={(event) => { event.preventDefault(); createOrganization.mutate(organization); }} pending={createOrganization.isPending}>
        <Field label="اسم المؤسسة"><Input required value={organization.name} onChange={(event) => setOrganization({ ...organization, name: event.target.value })} placeholder="مثال: Edu Hub Academy" /></Field>
        <Field label="الكود"><Input required dir="ltr" value={organization.code} onChange={(event) => setOrganization({ ...organization, code: event.target.value })} pattern="[A-Za-z0-9_-]+" placeholder="EDU_HUB" /></Field>
        <Button type="submit" disabled={createOrganization.isPending}>{createOrganization.isPending ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Plus className="ml-2 h-4 w-4" />}حفظ المؤسسة</Button>
      </SetupCard>
      <SetupCard icon={MapPin} title="إضافة فرع" description="اربط الفرع بالمؤسسة وحدد كوده التشغيلي." onSubmit={(event) => { event.preventDefault(); createBranch.mutate({ organizationId: Number(branch.organizationId), name: branch.name, code: branch.code }); }} pending={createBranch.isPending}>
        <Field label="المؤسسة"><select required value={branch.organizationId} onChange={(event) => setBranch({ ...branch, organizationId: event.target.value })} className="h-10 w-full rounded-xl border bg-background px-3 text-sm"><option value="">اختر المؤسسة</option>{organizations.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="اسم الفرع"><Input required value={branch.name} onChange={(event) => setBranch({ ...branch, name: event.target.value })} placeholder="فرع مدينة نصر" /></Field>
        <Field label="الكود"><Input required dir="ltr" value={branch.code} onChange={(event) => setBranch({ ...branch, code: event.target.value })} pattern="[A-Za-z0-9_-]+" placeholder="NASR" /></Field>
        <Button type="submit" disabled={!branch.organizationId || createBranch.isPending}>{createBranch.isPending ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Plus className="ml-2 h-4 w-4" />}حفظ الفرع</Button>
      </SetupCard>
      <SetupCard icon={DoorOpen} title="إضافة قاعة" description="حدد سعة القاعة لاستخدامها في الحصص والحضور." onSubmit={(event) => { event.preventDefault(); createRoom.mutate({ branchId: Number(room.branchId), name: room.name, capacity: Number(room.capacity) }); }} pending={createRoom.isPending}>
        <Field label="الفرع"><select required value={room.branchId} onChange={(event) => setRoom({ ...room, branchId: event.target.value })} className="h-10 w-full rounded-xl border bg-background px-3 text-sm"><option value="">اختر الفرع</option>{branches.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="اسم القاعة"><Input required value={room.name} onChange={(event) => setRoom({ ...room, name: event.target.value })} placeholder="قاعة 1" /></Field>
        <Field label="السعة"><Input required min="1" max="10000" type="number" value={room.capacity} onChange={(event) => setRoom({ ...room, capacity: event.target.value })} /></Field>
        <Button type="submit" disabled={!room.branchId || createRoom.isPending}>{createRoom.isPending ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Plus className="ml-2 h-4 w-4" />}حفظ القاعة</Button>
      </SetupCard>
    </div>
    <Card className="border-primary/15 bg-primary/[0.03]"><CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold">بعد إكمال الهيكل</p><p className="mt-1 text-sm text-muted-foreground">انتقل إلى الطلاب والمدرسين والحصص لإنشاء أول مسار حضور حقيقي.</p></div><Link href="/students/new"><Button>تسجيل أول طالب <ArrowLeft className="mr-2 h-4 w-4" /></Button></Link></CardContent></Card>
  </main></DashboardLayout>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <div className="space-y-2"><Label>{label}</Label>{children}</div>; }
function SetupCard({ icon: Icon, title, description, onSubmit, pending, children }: { icon: typeof Building2; title: string; description: string; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; pending: boolean; children: React.ReactNode }) { return <Card className="overflow-hidden"><CardHeader className="border-b bg-muted/20"><CardTitle className="flex items-center gap-2 text-lg"><Icon className="h-5 w-5 text-primary" />{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader><CardContent><form className="space-y-4 pt-5" onSubmit={onSubmit}>{children}</form></CardContent></Card>; }
function StepCard({ number, icon: Icon, title, done, count }: { number: string; icon: typeof Building2; title: string; done: boolean; count: number }) { return <Card className={done ? "border-emerald-200 bg-emerald-50/50" : "border-border"}><CardContent className="flex items-center gap-3 p-4"><div className={done ? "flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white" : "flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary"}>{done ? <CheckCircle2 className="h-5 w-5" /> : <span className="font-bold">{number}</span>}</div><div className="min-w-0"><p className="font-semibold">{title}</p><p className="text-sm text-muted-foreground">{count} مسجل</p></div></CardContent></Card>; }
