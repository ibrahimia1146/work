import { ShieldAlert, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";

export default function AuditLogs() {
  const logs = trpc.management.audit.list.useQuery();
  const items = logs.data ?? [];
  const formatTime = (value: Date | string) => new Date(value).toLocaleString("ar-EG", { hour: "numeric", minute: "2-digit", hour12: true });

  return (
    <DashboardLayout>
      <div dir="rtl" className="edu-page mx-auto max-w-7xl space-y-5 sm:space-y-6">
        <div className="min-w-0"><p className="text-sm font-semibold text-primary">Edu Hub</p><h1 className="edu-page-title mt-1 font-bold">سجل العمليات</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">تتبّع تغييرات الطلاب والحسابات والصلاحيات.</p></div>
        <Card className="min-w-0 overflow-hidden"><CardHeader className="p-4 sm:p-6"><CardTitle className="flex items-center gap-2 text-lg sm:text-xl"><ShieldAlert className="h-5 w-5 shrink-0 text-primary" />آخر العمليات الإدارية</CardTitle></CardHeader><CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">{logs.isLoading ? <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : logs.error ? <p className="rounded-xl bg-destructive/10 p-4 text-sm leading-6 text-destructive">{logs.error.message}</p> : <>
          <div className="space-y-3 md:hidden">{items.map((log) => <article key={log.id} className="rounded-2xl border p-4"><div className="flex min-w-0 items-start justify-between gap-3"><div className="min-w-0"><p className="break-words font-semibold">{log.action}</p><p className="mt-1 break-words text-sm text-muted-foreground">{log.actorName || "—"}</p></div><time className="shrink-0 text-left text-xs text-muted-foreground">{formatTime(log.createdAt)}</time></div><dl className="mt-4 grid gap-3 text-sm"><div><dt className="text-xs text-muted-foreground">الكيان</dt><dd className="mt-1 break-words">{log.entityType} {log.entityId ? `#${log.entityId}` : ""}</dd></div><div><dt className="text-xs text-muted-foreground">التفاصيل</dt><dd className="mt-1 break-words text-muted-foreground">{log.details || "—"}</dd></div></dl></article>)}</div>
          <div className="edu-table-scroll hidden md:block"><table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b text-right text-muted-foreground"><th className="p-3">الوقت</th><th className="p-3">المستخدم</th><th className="p-3">العملية</th><th className="p-3">الكيان</th><th className="p-3">التفاصيل</th></tr></thead><tbody>{items.map((log) => <tr key={log.id} className="border-b last:border-0"><td className="whitespace-nowrap p-3">{formatTime(log.createdAt)}</td><td className="max-w-[180px] break-words p-3">{log.actorName || "—"}</td><td className="p-3 font-medium">{log.action}</td><td className="p-3">{log.entityType} {log.entityId ? `#${log.entityId}` : ""}</td><td className="max-w-[300px] break-words p-3 text-muted-foreground">{log.details || "—"}</td></tr>)}</tbody></table></div>
          {!items.length && <p className="p-10 text-center text-sm text-muted-foreground">لا توجد عمليات مسجلة بعد.</p>}
        </>}</CardContent></Card>
      </div>
    </DashboardLayout>
  );
}
