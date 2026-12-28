import { Loader2, RefreshCw, ScrollText } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";

const typeLabels = {
  attendance: "حضور حصة",
  center_check_in: "دخول المركز",
  center_check_out: "خروج المركز",
  lookup: "استعلام",
} as const;
const resultLabels = {
  success: "نجاح",
  rejected: "مرفوض",
  duplicate: "تكرار",
} as const;
const cairoTime = (value: Date | string) =>
  new Intl.DateTimeFormat("ar-EG", {
    timeZone: "Africa/Cairo",
    dateStyle: "medium",
    timeStyle: "short",
    hour12: true,
  }).format(new Date(value));

export default function ScanLogs() {
  const query = trpc.scanAttendance.logs.list.useQuery(
    { limit: 200 },
    { refetchInterval: 5000 }
  );
  return (
    <DashboardLayout>
      <div
        dir="rtl"
        className="edu-page mx-auto max-w-7xl space-y-5 sm:space-y-6"
      >
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-primary">
              Edu Hub / سجل المسح
            </p>
            <h1 className="edu-page-title mt-1 font-bold">سجل عمليات QR</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              سجل غير قابل للتعديل لمحاولات الحضور ودخول وخروج المركز، بما في
              ذلك حالات الرفض والتكرار.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            <RefreshCw
              className={`ml-2 h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`}
            />
            تحديث
          </Button>
        </header>
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="flex items-center gap-2">
              <ScrollText className="h-5 w-5 text-primary" />
              آخر 200 عملية
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            {query.isLoading ? (
              <div className="flex justify-center p-10">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : !query.data?.length ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                لا توجد عمليات مسح مسجلة.
              </p>
            ) : (
              <>
                <div className="space-y-3 md:hidden">
                  {query.data.map(({ log, student }) => (
                    <article key={log.id} className="rounded-2xl border p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">
                            {student?.fullName ||
                              log.studentId ||
                              "طالب غير معروف"}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {typeLabels[log.scanType]}
                          </p>
                        </div>
                        <ResultBadge result={log.result} />
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                        <span>الوقت: {cairoTime(log.timestamp)}</span>
                        <span>الموظف: {log.scannedBy}</span>
                        <span>الفرع: {log.branchId || "—"}</span>
                        <span>السبب: {log.failureReason || "—"}</span>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[800px] text-right text-sm">
                    <thead className="border-b text-xs text-muted-foreground">
                      <tr>
                        <th className="p-3 font-medium">الطالب</th>
                        <th className="p-3 font-medium">العملية</th>
                        <th className="p-3 font-medium">النتيجة</th>
                        <th className="p-3 font-medium">السبب</th>
                        <th className="p-3 font-medium">الفرع / القاعة</th>
                        <th className="p-3 font-medium">الموظف</th>
                        <th className="p-3 font-medium">الوقت</th>
                      </tr>
                    </thead>
                    <tbody>
                      {query.data.map(({ log, student }) => (
                        <tr key={log.id} className="border-b last:border-0">
                          <td className="p-3 font-semibold">
                            {student?.fullName || log.studentId || "غير معروف"}
                          </td>
                          <td className="p-3">{typeLabels[log.scanType]}</td>
                          <td className="p-3">
                            <ResultBadge result={log.result} />
                          </td>
                          <td className="p-3 text-muted-foreground">
                            {log.failureReason || "—"}
                          </td>
                          <td className="p-3 text-muted-foreground">
                            {log.branchId || "—"} / {log.roomId || "—"}
                          </td>
                          <td className="p-3 text-muted-foreground">
                            {log.scannedBy}
                          </td>
                          <td className="p-3 text-muted-foreground">
                            {cairoTime(log.timestamp)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
function ResultBadge({ result }: { result: keyof typeof resultLabels }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs ${result === "success" ? "bg-emerald-500/10 text-emerald-700" : result === "duplicate" ? "bg-amber-500/10 text-amber-700" : "bg-rose-500/10 text-rose-700"}`}
    >
      {resultLabels[result]}
    </span>
  );
}
