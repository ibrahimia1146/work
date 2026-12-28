import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { toast } from "sonner";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  ScanLine,
  Search,
  ShieldAlert,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import {
  isRapidScanDuplicate,
  normalizeStudentId,
} from "../../../shared/eduHub";
import { playScanTone } from "@/lib/scanAudio";
import { cameraErrorMessage } from "@/lib/camera";

type ScanSource = "camera" | "hardware" | "manual";
type CameraState = "idle" | "starting" | "active" | "error";
type StudentProfile = {
  studentId: string;
  fullName: string;
  phone: string | null;
  parentPhone: string | null;
  educationalStage: string | null;
  grade: string | null;
  educationSystem: string | null;
  academicTrack: string | null;
};
type LookupFeedback = {
  kind: "success" | "error";
  title: string;
  message: string;
  studentName?: string;
};

function sourceLabel(source: ScanSource) {
  return source === "camera"
    ? "الكاميرا"
    : source === "hardware"
      ? "USB Scanner"
      : "إدخال يدوي";
}

export default function Scanner() {
  const [studentId, setStudentId] = useState("");
  const [source, setSource] = useState<ScanSource | null>(null);
  const [cameraState, setCameraState] = useState<CameraState>("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [flashError, setFlashError] = useState<string | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<LookupFeedback | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const usbBufferRef = useRef("");
  const lastScanRef = useRef({ value: "", at: 0 });
  const lookup = trpc.management.scanner.lookup.useMutation({
    onSuccess: result => {
      if (result.found && result.student) {
        const student = result.student as StudentProfile;
        setProfile(student);
        setLookupMessage("تم العثور على بيانات الطالب");
        setFeedback({
          kind: "success",
          title: "تم العثور على الطالب",
          message: "تم التحقق من الرمز وجلب ملف الطالب بنجاح.",
          studentName: student.fullName,
        });
        if (soundEnabled) playScanTone("success");
        toast.success("تم العثور على الطالب");
      } else {
        setProfile(null);
        const message =
          "لم يتم العثور على طالب بهذا الرقم. راجع الرمز أو سجّل الطالب أولاً.";
        setLookupMessage(message);
        setFeedback({ kind: "error", title: "لم ينجح المسح", message });
        if (soundEnabled) playScanTone("error");
        toast.error("لم يتم العثور على الطالب");
      }
    },
    onError: error => {
      setProfile(null);
      const denied = error.message.includes("Missing permission");
      const message = denied
        ? "هذا الحساب لا يملك صلاحية المسح."
        : error.message;
      setLookupMessage(message);
      setFeedback({ kind: "error", title: "لم ينجح المسح", message });
      if (soundEnabled) playScanTone("error");
      toast.error(denied ? "لا تملك صلاحية المسح" : "تعذر جلب بيانات الطالب");
    },
  });

  async function stopCamera() {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setTorchEnabled(false);
    if (!scanner) return;
    try {
      await scanner.stop();
    } catch {
      /* already stopped */
    }
    try {
      scanner.clear();
    } catch {
      /* DOM may already be unmounted */
    }
    setCameraState("idle");
  }
  async function toggleTorch() {
    const scanner = scannerRef.current;
    if (!scanner) return;
    const nextValue = !torchEnabled;
    try {
      await scanner.applyVideoConstraints({
        advanced: [{ torch: nextValue }],
      } as unknown as MediaTrackConstraints);
      setTorchEnabled(nextValue);
      setFlashError(null);
    } catch {
      const message =
        "الفلاش غير مدعوم في كاميرا هذا الجهاز. يمكنك متابعة المسح بالكاميرا أو استخدام USB Scanner.";
      setFlashError(message);
      toast.error("الفلاش غير مدعوم على هذا الجهاز");
    }
  }
  async function startCamera() {
    await stopCamera();
    setCameraError(null);
    setCameraState("starting");
    await new Promise(resolve => setTimeout(resolve, 60));
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error("المتصفح لا يدعم الوصول إلى الكاميرا");
      const cameras = await Html5Qrcode.getCameras();
      if (!cameras.length) throw new Error("لم يتم العثور على كاميرا");
      const config = {
        fps: 10,
        qrbox: { width: 220, height: 220 },
        aspectRatio: 1,
      };
      let lastError: unknown = null;
      for (const camera of cameras) {
        const scanner = new Html5Qrcode("edu-hub-scanner");
        scannerRef.current = scanner;
        try {
          await scanner.start(
            camera.id,
            config,
            decodedText => {
              void handleScan(decodedText, "camera");
              void stopCamera();
            },
            () => undefined
          );
          setCameraState("active");
          return;
        } catch (error) {
          lastError = error;
          scannerRef.current = null;
          try {
            await scanner.stop();
          } catch {
            /* camera was not started */
          }
          try {
            scanner.clear();
          } catch {
            /* container may already be empty */
          }
        }
      }
      throw lastError instanceof Error
        ? lastError
        : new Error("تعذر تشغيل أي كاميرا متاحة");
    } catch (error) {
      await stopCamera();
      setCameraState("error");
      setCameraError(cameraErrorMessage(error));
    }
  }
  function handleScan(rawValue: string, scanSource: ScanSource) {
    const normalized = normalizeStudentId(rawValue);
    if (!normalized) return;
    const now = Date.now();
    if (isRapidScanDuplicate(lastScanRef.current, normalized, now, 4000))
      return;
    lastScanRef.current = { value: normalized, at: now };
    setStudentId(normalized);
    setSource(scanSource);
    setProfile(null);
    setFeedback(null);
    setLookupMessage("جارٍ البحث عن بيانات الطالب...");
    lookup.mutate({ studentId: normalized });
  }
  function submitManual(event: React.FormEvent) {
    event.preventDefault();
    handleScan(studentId, "manual");
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";
      if (isEditable) return;
      if (event.key === "Enter") {
        if (usbBufferRef.current) {
          handleScan(usbBufferRef.current, "hardware");
          usbBufferRef.current = "";
        }
        return;
      }
      if (event.key.length === 1) usbBufferRef.current += event.key;
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
  useEffect(
    () => () => {
      void stopCamera();
    },
    []
  );

  return (
    <DashboardLayout>
      <div
        dir="rtl"
        className="edu-page mx-auto max-w-6xl space-y-5 sm:space-y-6"
      >
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary">Edu Hub</p>
            <h1 className="edu-page-title mt-1 font-bold">ماسح الطلاب</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              امسح QR أو Barcode بالكاميرا، أو استخدم USB Scanner، وسيتم جلب ملف
              الطالب مباشرة.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex shrink-0 items-center gap-2 rounded-full bg-primary/10 px-3 py-2 text-sm text-primary">
              <ScanLine className="h-4 w-4" />
              جاهز للمسح
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => setSoundEnabled(current => !current)}
              aria-pressed={soundEnabled}
              aria-label={
                soundEnabled ? "كتم صوت نتائج المسح" : "تشغيل صوت نتائج المسح"
              }
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-primary" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
              {soundEnabled ? "الصوت مفعل" : "الصوت مكتوم"}
            </Button>
          </div>
        </div>
        <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <Card className="min-w-0 overflow-hidden border-primary/20 shadow-lg">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <Camera className="h-5 w-5 text-primary" />
                مصدر المسح
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="rounded-2xl border border-dashed border-primary/30 bg-primary/[0.03] p-4">
                <div className="flex items-start gap-3">
                  <ScanLine className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="font-semibold">USB / Keyboard Scanner</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      وجّه المؤشر إلى الصفحة وامسح الباركود. سيتم التعرف على
                      الإدخال عند ضغط Enter تلقائيًا.
                    </p>
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">كاميرا الجهاز</p>
                  {cameraState === "active" && (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-600">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      متصلة
                    </span>
                  )}
                </div>
                <div className="relative overflow-hidden rounded-2xl bg-slate-950">
                  <div
                    id="edu-hub-scanner"
                    className="flex min-h-56 w-full max-w-full items-center justify-center text-center text-sm text-slate-400 sm:min-h-72"
                  >
                    {cameraState === "starting" ? (
                      <Loader2 className="h-7 w-7 animate-spin" />
                    ) : cameraState !== "active" ? (
                      <p className="px-5">
                        اضغط تشغيل الكاميرا لبدء قراءة QR/Barcode
                      </p>
                    ) : null}
                  </div>
                  {cameraState === "active" && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center"
                    >
                      <div className="h-44 w-44 rounded-3xl border-2 border-cyan-300/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.2)] sm:h-52 sm:w-52" />
                    </div>
                  )}
                  <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-slate-950/70 px-3 py-1 text-xs text-slate-200">
                    ضع رمز QR داخل الإطار
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    className="w-full sm:w-auto"
                    onClick={() => void startCamera()}
                    disabled={cameraState === "starting"}
                  >
                    {cameraState === "starting" && (
                      <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    )}
                    {cameraState === "active"
                      ? "إعادة تشغيل الكاميرا"
                      : "تشغيل الكاميرا"}
                  </Button>
                  {cameraState === "active" && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full sm:w-auto"
                        onClick={() => void toggleTorch()}
                      >
                        {torchEnabled ? "إيقاف الفلاش" : "تشغيل الفلاش"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full sm:w-auto"
                        onClick={() => void stopCamera()}
                      >
                        <X className="ml-2 h-4 w-4" />
                        إيقاف
                      </Button>
                    </>
                  )}
                </div>{" "}
                {cameraError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl bg-amber-500/10 p-3 text-sm leading-6 text-amber-800"
                  >
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold">
                        تعذر استخدام كاميرا الجهاز
                      </p>
                      <p className="mt-1 break-words">{cameraError}</p>
                      <p className="mt-1 text-xs leading-5">
                        يمكنك استخدام USB Scanner أو إدخال رقم الطالب يدويًا
                        بدلًا من الكاميرا.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={() => void startCamera()}
                      >
                        حاول مرة أخرى
                      </Button>
                    </div>
                  </div>
                )}
                {flashError && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl bg-sky-500/10 p-3 text-sm leading-6 text-sky-800"
                  >
                    <Camera className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold">الفلاش غير متاح</p>
                      <p className="mt-1 break-words">{flashError}</p>
                    </div>
                  </div>
                )}
              </div>
              <form onSubmit={submitManual} className="space-y-2 border-t pt-4">
                <label htmlFor="student-id-input" className="font-semibold">
                  رقم الطالب
                </label>
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                  <Input
                    id="student-id-input"
                    dir="ltr"
                    className="min-w-0 flex-1"
                    value={studentId}
                    onChange={event => setStudentId(event.target.value)}
                    placeholder="Student ID"
                    autoComplete="off"
                  />
                  <Button
                    type="submit"
                    className="w-full shrink-0 sm:w-auto"
                    disabled={lookup.isPending || !studentId.trim()}
                  >
                    {lookup.isPending ? (
                      <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="ml-2 h-4 w-4" />
                    )}
                    بحث
                  </Button>
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  يمكنك أيضًا الضغط على Enter بعد إدخال الرقم.
                </p>
              </form>
            </CardContent>
          </Card>
          <Card className="min-w-0 overflow-hidden border-primary/20 shadow-lg">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <UserRound className="h-5 w-5 text-primary" />
                ملف الطالب
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              {feedback && (
                <div
                  role="status"
                  aria-live="assertive"
                  className={`mb-5 rounded-2xl border-2 p-4 shadow-sm motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 ${feedback.kind === "success" ? "border-emerald-500/40 bg-emerald-500/10" : "border-rose-500/40 bg-rose-500/10"}`}
                >
                  <div className="flex items-start gap-3">
                    {feedback.kind === "success" ? (
                      <CheckCircle2 className="mt-0.5 h-8 w-8 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-8 w-8 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-muted-foreground">
                        {feedback.title}
                      </p>
                      <p className="mt-1 text-base font-semibold leading-7">
                        {feedback.message}
                      </p>
                      {feedback.studentName && (
                        <p className="mt-1 font-semibold">
                          {feedback.studentName}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {lookup.isPending ? (
                <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-muted-foreground">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p>جارٍ جلب البيانات...</p>
                </div>
              ) : profile ? (
                <div className="space-y-5">
                  <div className="rounded-2xl bg-primary/5 p-4">
                    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-sm text-muted-foreground">
                          اسم الطالب
                        </p>
                        <h2 className="mt-1 break-words text-2xl font-bold">
                          {profile.fullName}
                        </h2>
                      </div>
                      <span className="w-fit rounded-full bg-emerald-500/10 px-3 py-1 text-sm text-emerald-700">
                        تم العثور على الطالب
                      </span>
                    </div>
                    <p className="mt-3 font-mono text-sm" dir="ltr">
                      {profile.studentId}
                    </p>
                  </div>
                  <dl className="grid gap-4 sm:grid-cols-2">
                    {[
                      ["المرحلة", profile.educationalStage],
                      ["الصف", profile.grade],
                      ["نظام التعليم", profile.educationSystem],
                      ["التخصص", profile.academicTrack],
                      ["هاتف الطالب", profile.phone],
                      ["هاتف ولي الأمر", profile.parentPhone],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="min-w-0 rounded-xl border p-3"
                      >
                        <dt className="text-xs text-muted-foreground">
                          {label}
                        </dt>
                        <dd className="mt-1 break-words font-medium">
                          {value || "غير مسجل"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                    <span className="rounded-full bg-muted px-3 py-1">
                      المصدر: {source ? sourceLabel(source) : "—"}
                    </span>
                    <span className="rounded-full bg-muted px-3 py-1">
                      آخر بحث:{" "}
                      {new Date().toLocaleTimeString("ar-EG", {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex min-h-64 flex-col items-center justify-center text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                    <ScanLine className="h-7 w-7" />
                  </div>
                  <p className="mt-4 font-semibold">لم يتم تحميل ملف بعد</p>
                  <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                    استخدم الكاميرا أو USB Scanner أو أدخل رقم الطالب يدويًا
                    لعرض البيانات.
                  </p>
                  {lookupMessage && (
                    <p className="mt-4 max-w-md break-words rounded-xl bg-destructive/10 p-3 text-sm leading-6 text-destructive">
                      {lookupMessage}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
