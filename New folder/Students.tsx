import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { Search, UserPlus, Users, Loader2, CreditCard, QrCode as QrCodeIcon } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";

export default function Students() {
  const [search, setSearch] = useState("");
  const query = trpc.management.students.list.useQuery({ search, limit: 50, offset: 0 });
  const students = query.data ?? [];
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const selectedStudent = students.find((student) => student.studentId === selectedStudentId);
  const [studentQr, setStudentQr] = useState("");
  const [secureQrImage, setSecureQrImage] = useState("");
  const { user } = useAuth();
  const permissions = trpc.auth.permissions.useQuery(undefined, { enabled: Boolean(user) });
  const qrDetails = trpc.scanAttendance.qr.view.useQuery({ studentId: selectedStudentId }, { enabled: Boolean(selectedStudentId) });
  const canManageQr = user?.role === "admin" || permissions.data?.permissions.includes("MANAGE_STUDENT_QR");
  const issueQr = trpc.scanAttendance.qr.issue.useMutation({ onSuccess: async (result) => { const image = await QRCode.toDataURL(result.token, { width: 260, margin: 2, errorCorrectionLevel: "H" }); setSecureQrImage(image); toast.success("تم تجديد QR الآمن وإلغاء الرمز السابق"); void qrDetails.refetch(); }, onError: (error) => toast.error(error.message) });
  const setQrStatus = trpc.scanAttendance.qr.setStatus.useMutation({ onSuccess: () => { toast.success("تم تحديث حالة QR"); void qrDetails.refetch(); }, onError: (error) => toast.error(error.message) });
  useEffect(() => {
    if (!selectedStudent) { setStudentQr(""); setSecureQrImage(""); return; }
    setSecureQrImage("");
    void QRCode.toDataURL(selectedStudent.studentId, { width: 220, margin: 2, errorCorrectionLevel: "M" }).then(setStudentQr).catch(() => setStudentQr(""));
  }, [selectedStudent]);
  const printCard = () => {
    if (!selectedStudent || !(secureQrImage || studentQr)) return;
    const popup = window.open("", "_blank", "width=420,height=600");
    if (!popup) return;
    popup.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>بطاقة الطالب</title><style>body{font-family:Arial,sans-serif;padding:24px;text-align:center}img{width:220px} .card{border:2px solid #1d4ed8;border-radius:18px;padding:20px}</style></head><body><div class="card"><h1>Edu Hub</h1><h2>${selectedStudent.fullName}</h2><p>${selectedStudent.studentId}</p><img src="${secureQrImage || studentQr}" alt="QR"></div><script>window.onload=()=>window.print()</script></body></html>`);
    popup.document.close();
  };

  return (
    <DashboardLayout>
      <div dir="rtl" className="edu-page mx-auto max-w-7xl space-y-5 sm:space-y-6">
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary">Edu Hub</p>
            <h1 className="edu-page-title mt-1 font-bold">إدارة الطلاب</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">البحث في سجل الطلاب ومراجعة بيانات التسجيل.</p>
          </div>
          <Link href="/students/new" className="w-full shrink-0 sm:w-auto">
            <Button className="w-full sm:w-auto"><UserPlus className="ml-2 h-4 w-4" />تسجيل طالب جديد</Button>
          </Link>
        </div>

        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="space-y-4 p-4 sm:p-6">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-lg"><Users className="h-5 w-5 shrink-0 text-primary" />سجل الطلاب</CardTitle>
              <div className="relative w-full sm:max-w-sm">
                <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input className="w-full pr-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث بالاسم أو الرقم أو الهاتف" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            {query.isLoading ? <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : query.error ? <p className="rounded-xl bg-destructive/10 p-4 text-sm leading-6 text-destructive">{query.error.message}</p> : <>
              <div className="space-y-3 md:hidden">
                {students.map((student) => (
                  <article key={student.studentId} className="rounded-2xl border bg-card p-4 shadow-sm">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="break-words font-semibold">{student.fullName}</h2>
                        <p className="mt-1 break-all font-mono text-xs text-muted-foreground" dir="ltr">{student.studentId}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2"><span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-700">{student.registrationStatus === "active" ? "نشط" : "غير نشط"}</span><Button type="button" variant="outline" size="sm" onClick={() => setSelectedStudentId(student.studentId)}><CreditCard className="ml-1 h-3.5 w-3.5" />البطاقة</Button></div>
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                      <div><dt className="text-xs text-muted-foreground">المرحلة</dt><dd className="mt-1 break-words">{student.educationalStage || "—"}</dd></div>
                      <div><dt className="text-xs text-muted-foreground">الصف</dt><dd className="mt-1 break-words">{student.grade || "—"}</dd></div>
                      <div className="col-span-2"><dt className="text-xs text-muted-foreground">النظام</dt><dd className="mt-1 break-words">{student.educationSystem || "—"}</dd></div>
                    </dl>
                  </article>
                ))}
              </div>
              <div className="edu-table-scroll hidden md:block">
                <table className="w-full min-w-[720px] text-sm">
                  <thead><tr className="border-b text-right text-muted-foreground"><th className="p-3">الاسم</th><th className="p-3">رقم الطالب</th><th className="p-3">المرحلة</th><th className="p-3">الصف</th><th className="p-3">النظام</th><th className="p-3">الحالة</th><th className="p-3">البطاقة</th></tr></thead>
                  <tbody>{students.map((student) => <tr key={student.studentId} className="border-b last:border-0 hover:bg-muted/40"><td className="max-w-[220px] break-words p-3 font-medium">{student.fullName}</td><td className="p-3 font-mono" dir="ltr">{student.studentId}</td><td className="p-3">{student.educationalStage || "—"}</td><td className="p-3">{student.grade || "—"}</td><td className="p-3">{student.educationSystem || "—"}</td><td className="p-3"><span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-700">{student.registrationStatus === "active" ? "نشط" : "غير نشط"}</span></td><td className="p-3"><Button type="button" variant="outline" size="sm" onClick={() => setSelectedStudentId(student.studentId)}><CreditCard className="ml-1 h-4 w-4" />عرض</Button></td></tr>)}</tbody>
                </table>
              </div>
              {!students.length && <p className="p-10 text-center text-sm text-muted-foreground">لا توجد نتائج مطابقة.</p>}
            </>}
          </CardContent>
        </Card>
        {selectedStudent && <Card className="border-primary/20 shadow-lg"><CardHeader><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><CardTitle>البطاقة الرقمية للطالب</CardTitle><p className="mt-1 text-xs text-muted-foreground">{qrDetails.data?.qr?.status === "active" ? `QR آمن فعال · آخر 4 رموز: ${qrDetails.data.qr.tokenLast4}` : "لم يتم إصدار QR آمن لهذا الطالب بعد"}</p></div><div className="flex flex-col gap-2 sm:flex-row">{canManageQr && <><Button type="button" variant="outline" onClick={() => issueQr.mutate({ studentId: selectedStudent.studentId })} disabled={issueQr.isPending || setQrStatus.isPending}>{issueQr.isPending ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <QrCodeIcon className="ml-2 h-4 w-4" />}تجديد QR آمن</Button>{qrDetails.data?.qr && qrDetails.data.qr.status !== "active" && <Button type="button" variant="outline" onClick={() => setQrStatus.mutate({ id: qrDetails.data!.qr!.id, status: "active" })} disabled={setQrStatus.isPending}>تفعيل</Button>}{qrDetails.data?.qr?.status === "active" && <Button type="button" variant="outline" onClick={() => setQrStatus.mutate({ id: qrDetails.data!.qr!.id, status: "inactive" })} disabled={setQrStatus.isPending}>تعطيل</Button>}{qrDetails.data?.qr && qrDetails.data.qr.status !== "revoked" && <Button type="button" variant="ghost" className="text-destructive" onClick={() => setQrStatus.mutate({ id: qrDetails.data!.qr!.id, status: "revoked" })} disabled={setQrStatus.isPending}>إلغاء</Button>}</>}<Button type="button" variant="outline" onClick={printCard} disabled={!studentQr && !secureQrImage}>طباعة البطاقة</Button></div></div></CardHeader><CardContent><div className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-3xl border-2 border-primary/20 bg-gradient-to-br from-primary/[0.06] to-background p-6 text-center sm:flex-row sm:text-right"><div className="flex-1"><p className="text-sm font-semibold text-primary">Edu Hub · Student Digital Card</p><h2 className="mt-2 text-xl font-bold">{selectedStudent.fullName}</h2><p className="mt-2 font-mono text-sm" dir="ltr">{selectedStudent.studentId}</p><p className="mt-2 text-sm text-muted-foreground">{selectedStudent.educationalStage || "—"} · {selectedStudent.grade || "—"}</p><p className="mt-3 text-xs leading-5 text-muted-foreground">يتم حفظ بصمة QR فقط على الخادم. بعد التجديد، اطبع البطاقة الجديدة وألغِ البطاقة القديمة تلقائيًا.</p></div>{(secureQrImage || studentQr) && <img src={secureQrImage || studentQr} alt={`QR للطالب ${selectedStudent.studentId}`} className="h-44 w-44 rounded-xl bg-white p-2" />}</div></CardContent></Card>}
      </div>
    </DashboardLayout>
  );
}
