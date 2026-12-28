import { useEffect, useMemo, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { useLocation } from "wouter";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Download, Loader2, QrCode, ScanLine, UserPlus, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { ACADEMIC_OPTIONS, normalizeStudentId } from "../../../shared/eduHub";
import { isValidEgyptianPhone, isValidStudentFullName, normalizeEgyptianPhone } from "../../../shared/validation";
import DashboardLayout from "@/components/DashboardLayout";

const initialForm = { studentId: "", fullName: "", phone: "", parentPhone: "", educationalStage: "", grade: "", educationSystem: "", academicTrack: "" };
type FormState = typeof initialForm;

export default function StudentRegistration() {
  const [, setLocation] = useLocation();
  const [form, setForm] = useState<FormState>(initialForm);
  const [idScanData, setIdScanData] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [issuedQr, setIssuedQr] = useState<{ studentId: string; image: string } | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const createStudent = trpc.management.students.create.useMutation();

  const grades = useMemo(() => {
    if (form.educationalStage === "ابتدائي") return [...ACADEMIC_OPTIONS.primaryGrades];
    if (form.educationalStage === "إعدادي") return [...ACADEMIC_OPTIONS.preparatoryGrades];
    if (form.educationalStage === "ثانوي" && form.educationSystem === "بكالوريا") return [...ACADEMIC_OPTIONS.baccalaureateGrades];
    if (form.educationalStage === "ثانوي" && form.educationSystem === "ثانوي عام") return [...ACADEMIC_OPTIONS.generalSecondaryGrades];
    return [];
  }, [form.educationalStage, form.educationSystem]);

  const tracks = useMemo(() => {
    if (form.educationalStage !== "ثانوي" || !form.grade) return [];
    if (form.educationSystem === "بكالوريا") return [...ACADEMIC_OPTIONS.baccalaureateTracks];
    if (form.grade === "الصف الأول الثانوي") return [...ACADEMIC_OPTIONS.firstSecondaryTracks];
    if (form.grade === "الصف الثاني الثانوي") return [...ACADEMIC_OPTIONS.secondSecondaryTracks];
    if (form.grade === "الصف الثالث الثانوي") return [...ACADEMIC_OPTIONS.thirdSecondaryTracks];
    return [];
  }, [form.educationalStage, form.educationSystem, form.grade]);

  useEffect(() => () => { void stopScanner(); }, []);

  async function stopScanner() {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (!scanner) return;
    try { await scanner.stop(); } catch { /* scanner may already be stopped */ }
    try { scanner.clear(); } catch { /* DOM may already be unmounted */ }
  }

  async function startScanner() {
    setScannerOpen(true);
    setScannerError(null);
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      const cameras = await Html5Qrcode.getCameras();
      if (!cameras.length) throw new Error("No camera found");
      const scanner = new Html5Qrcode("student-id-reader");
      scannerRef.current = scanner;
      await scanner.start(cameras[0].id, { fps: 10, qrbox: { width: 180, height: 180 } }, async (decodedText) => {
        setForm((current) => ({ ...current, studentId: normalizeStudentId(decodedText) }));
        setIdScanData(decodedText);
        toast.success("Student ID scanned successfully");
        await stopScanner();
        setScannerOpen(false);
      }, () => undefined);
    } catch (error) {
      setScannerError(error instanceof Error ? error.message : "Camera could not be started. Enter the ID manually.");
      await stopScanner();
    }
  }

  function updateField(field: keyof FormState, value: string) {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === "educationalStage") return { ...next, grade: "", educationSystem: "", academicTrack: "" };
      if (field === "educationSystem") return { ...next, grade: "", academicTrack: "" };
      if (field === "grade") return { ...next, academicTrack: "" };
      return next;
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.studentId || !form.fullName || !form.parentPhone || !form.educationalStage || !form.grade || !form.educationSystem || !form.academicTrack) {
      toast.error("برجاء استكمال الحقول المطلوبة والتسلسل التعليمي.");
      return;
    }
    if (!isValidStudentFullName(form.fullName)) { toast.error("برجاء إدخال الاسم رباعي بدون أرقام أو رموز"); return; }
    if (form.phone && !isValidEgyptianPhone(form.phone)) { toast.error("رقم هاتف الطالب غير صحيح"); return; }
    if (!isValidEgyptianPhone(form.parentPhone)) { toast.error("رقم هاتف ولي الأمر غير صحيح"); return; }
    try {
      const result = await createStudent.mutateAsync({ ...form, studentId: normalizeStudentId(form.studentId), phone: form.phone ? normalizeEgyptianPhone(form.phone) : undefined, parentPhone: normalizeEgyptianPhone(form.parentPhone), idScanData: idScanData || undefined });
      const student = "student" in result ? result.student : result;
      if (!student) throw new Error("لم يتم إرجاع بيانات الطالب بعد الإنشاء");
      const image = "qrToken" in result && result.qrToken ? await QRCode.toDataURL(result.qrToken, { width: 280, margin: 2, errorCorrectionLevel: "H" }) : "";
      toast.success("تم تسجيل الطالب وإصدار QR آمن");
      setIssuedQr({ studentId: student.studentId, image });
      setForm(initialForm);
      setIdScanData("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Student registration failed");
    }
  }

  const printIssuedQr = () => { if (!issuedQr) return; const popup = window.open("", "_blank", "width=420,height=600"); if (!popup) return; popup.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>QR الطالب</title></head><body style="font-family:Arial;text-align:center;padding:24px"><h1>Edu Hub</h1><p>${issuedQr.studentId}</p><img src="${issuedQr.image}" style="width:280px" alt="QR الطالب"/><script>window.onload=()=>window.print()</script></body></html>`); popup.document.close(); };

  return (
    <DashboardLayout>
      <div dir="rtl" className="edu-page mx-auto max-w-5xl space-y-5 sm:space-y-6">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0"><p className="text-sm font-semibold text-primary">Edu Hub</p><h1 className="edu-page-title mt-1 font-bold">تسجيل طالب جديد</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">أدخل بيانات الطالب مع الالتزام بالتسلسل التعليمي الديناميكي.</p></div>
          <UserPlus className="h-9 w-9 shrink-0 text-primary sm:h-10 sm:w-10" />
        </div>
        {issuedQr && <Card className="border-emerald-500/30 bg-emerald-500/[0.04] shadow-lg"><CardHeader><CardTitle className="flex items-center gap-2"><QrCode className="h-5 w-5 text-emerald-600" />تم إصدار QR الآمن</CardTitle></CardHeader><CardContent className="flex flex-col items-center gap-4 p-5 text-center sm:flex-row sm:text-right"><img src={issuedQr.image} alt={`QR للطالب ${issuedQr.studentId}`} className="h-52 w-52 rounded-xl bg-white p-2" /><div className="space-y-3"><p className="font-semibold">Student ID: <span dir="ltr" className="font-mono">{issuedQr.studentId}</span></p><p className="text-sm leading-6 text-muted-foreground">هذا الرمز لا يحتوي بيانات شخصية حساسة. اطبع البطاقة أو نزّل الصورة واحتفظ بها مع الطالب.</p><div className="flex flex-col gap-2 sm:flex-row"><a href={issuedQr.image} download={`eduhub-${issuedQr.studentId}-qr.png`}><Button type="button" variant="outline" className="w-full sm:w-auto"><Download className="ml-2 h-4 w-4" />تنزيل QR</Button></a><Button type="button" variant="outline" onClick={printIssuedQr}><QrCode className="ml-2 h-4 w-4" />طباعة</Button><Button type="button" onClick={() => setLocation("/students")}>عرض الطلاب</Button></div></div></CardContent></Card>}
        <Card className="min-w-0 overflow-hidden border-primary/20 shadow-lg">
          <CardHeader className="p-4 sm:p-6"><CardTitle className="text-lg sm:text-xl">بيانات الطالب</CardTitle></CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0"><form onSubmit={submit} className="space-y-5 sm:space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2"><Label>اسم الطالب رباعي *</Label><Input className="w-full" value={form.fullName} onChange={(e) => updateField("fullName", e.target.value)} placeholder="الاسم الكامل" /></div>
              <div className="space-y-2"><Label>رقم هاتف الطالب</Label><Input className="w-full" inputMode="tel" value={form.phone} onChange={(e) => updateField("phone", e.target.value)} placeholder="01xxxxxxxxx" /></div>
              <div className="space-y-2"><Label>رقم هاتف ولي الأمر *</Label><Input className="w-full" inputMode="tel" value={form.parentPhone} onChange={(e) => updateField("parentPhone", e.target.value)} placeholder="01xxxxxxxxx" /></div>
            </div>
            <div className="space-y-4 rounded-2xl bg-muted/40 p-4 sm:p-5"><h2 className="font-semibold">المسار التعليمي</h2><div className="grid gap-4 md:grid-cols-2">
              <FieldSelect label="المرحلة الدراسية *" value={form.educationalStage} onChange={(value) => updateField("educationalStage", value)} options={[...ACADEMIC_OPTIONS.stages]} placeholder="اختر المرحلة" />
              <FieldSelect label="نظام التعليم *" value={form.educationSystem} onChange={(value) => updateField("educationSystem", value)} options={form.educationalStage === "ثانوي" ? [...ACADEMIC_OPTIONS.secondarySystems] : [form.educationalStage ? "تعليم عام" : ""]} disabled={!form.educationalStage} placeholder="اختر النظام" />
              <FieldSelect label="الصف الدراسي *" value={form.grade} onChange={(value) => updateField("grade", value)} options={grades} disabled={!form.educationSystem} placeholder={form.educationSystem ? "اختر الصف" : "اختر النظام أولاً"} />
              <FieldSelect label="التخصص *" value={form.academicTrack} onChange={(value) => updateField("academicTrack", value)} options={tracks.length ? tracks : form.educationSystem === "تعليم عام" ? ["عام / بدون تخصص"] : []} disabled={!form.grade || !form.educationSystem} placeholder="اختر التخصص" />
            </div></div>
            <div className="space-y-3 rounded-2xl border border-dashed p-4 sm:p-5"><div className="flex min-w-0 items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-semibold">Student ID *</h2><p className="text-sm leading-6 text-muted-foreground">أدخل الرقم يدويًا أو استخدم الكاميرا لقراءة QR/Barcode.</p></div><ScanLine className="h-5 w-5 shrink-0 text-primary" /></div><div className="flex min-w-0 flex-col gap-2 sm:flex-row"><Input className="min-w-0 flex-1" dir="ltr" value={form.studentId} onChange={(e) => updateField("studentId", e.target.value)} placeholder="Student ID" /><Button type="button" variant="outline" className="w-full shrink-0 sm:w-auto" onClick={() => void startScanner()}><ScanLine className="ml-2 h-4 w-4" />Scan ID</Button></div>{scannerOpen && <div className="space-y-2"><div id="student-id-reader" className="min-h-48 w-full max-w-full overflow-hidden rounded-xl bg-slate-950" /><Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={() => { void stopScanner(); setScannerOpen(false); }}><X className="ml-2 h-4 w-4" />إغلاق الماسح</Button></div>}{scannerError && <p className="break-words text-sm leading-6 text-destructive">تعذر تشغيل الكاميرا: {scannerError}. يمكنك إدخال الرقم يدويًا.</p>}</div>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setLocation("/students")}>إلغاء</Button><Button type="submit" className="w-full sm:w-auto" disabled={createStudent.isPending}>{createStudent.isPending && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}حفظ الطالب</Button></div>
          </form></CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

function FieldSelect({ label, value, onChange, options, disabled, placeholder }: { label: string; value: string; onChange: (value: string) => void; options: readonly string[]; disabled?: boolean; placeholder: string }) {
  return <div className="min-w-0 space-y-2"><Label>{label}</Label><select className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}><option value="">{placeholder}</option>{options.filter(Boolean).map((option) => <option key={option} value={option}>{option}</option>)}</select></div>;
}
