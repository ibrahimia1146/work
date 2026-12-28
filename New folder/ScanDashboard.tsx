import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  DoorClosed,
  DoorOpen,
  Loader2,
  Play,
  QrCode,
  Square,
  UserRound,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import {
  classifyScanOutcome,
  scanOutcomeLabels,
  scanStatusLabel,
} from "../../../shared/scanFeedback";
import { playScanTone } from "@/lib/scanAudio";
import { cameraErrorMessage } from "@/lib/camera";

const cairo = "Africa/Cairo";
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: cairo,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const timeText = (value: Date | string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat("ar-EG", {
        timeZone: cairo,
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(new Date(value))
    : "—";
const statusText = {
  present: "حاضر",
  late: "متأخر",
  absent: "غائب",
  excused: "غياب بعذر",
} as const;
const statusClass = (status?: keyof typeof statusText) =>
  status === "present"
    ? "bg-emerald-500/10 text-emerald-700"
    : status === "late"
      ? "bg-amber-500/10 text-amber-700"
      : status === "excused"
        ? "bg-sky-500/10 text-sky-700"
        : "bg-rose-500/10 text-rose-700";

type Mode = "attendance" | "entry" | "exit";
type ScanFeedback = {
  kind: "success" | "duplicate" | "error";
  message: string;
  studentName?: string;
  status?: string;
  time?: Date | string | null;
};

export default function ScanDashboard() {
  const [mode, setMode] = useState<Mode>("attendance");
  const [branchId, setBranchId] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [credential, setCredential] = useState("");
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const cameraRef = useRef<Html5Qrcode | null>(null);
  const feedbackTimer = useRef<number | null>(null);
  const lastScanRef = useRef({ value: "", timestamp: 0 });
  const date = useMemo(() => today(), []);
  const branches = trpc.scanAttendance.branches.list.useQuery();
  const lessons = trpc.scanAttendance.lessons.list.useQuery({
    date,
    branchId: branchId ? Number(branchId) : undefined,
  });
  const sessions = trpc.scanAttendance.sessions.list.useQuery({ date });
  const selectedLesson = lessons.data?.find(
    row => row.lesson.id === Number(lessonId)
  );
  const selectedSession = sessions.data?.find(
    row => row.session.id === Number(sessionId)
  );
  const roster = trpc.scanAttendance.sessions.roster.useQuery(
    { id: Number(sessionId) },
    { enabled: Boolean(sessionId) }
  );
  const utils = trpc.useUtils();

  useEffect(() => {
    if (!branchId && branches.data?.[0])
      setBranchId(String(branches.data[0].id));
  }, [branches.data, branchId]);
  useEffect(() => {
    if (
      lessonId &&
      !lessons.data?.some(row => row.lesson.id === Number(lessonId))
    )
      setLessonId("");
  }, [lessons.data, lessonId]);
  useEffect(() => {
    const open = sessions.data?.find(
      row =>
        row.session.status === "open" &&
        (!lessonId || row.lesson.id === Number(lessonId))
    );
    if (open && !sessionId) setSessionId(String(open.session.id));
  }, [sessions.data, lessonId, sessionId]);
  useEffect(
    () => () => {
      if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
      void stopCamera();
    },
    []
  );

  const start = trpc.scanAttendance.sessions.start.useMutation({
    onSuccess: row => {
      if (row?.session) {
        setSessionId(String(row.session.id));
        toast.success("تم فتح جلسة الحضور");
        void sessions.refetch();
      }
    },
    onError: error => toast.error(error.message),
  });
  const end = trpc.scanAttendance.sessions.end.useMutation({
    onSuccess: () => {
      toast.success("تم إغلاق الحضور وإنشاء سجلات الغياب");
      setSessionId("");
      void sessions.refetch();
      void roster.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const attendance = trpc.management.attendance.checkIn.useMutation({
    onSuccess: row => {
      const kind = classifyScanOutcome(row.status);
      showFeedback({
        kind,
        message: row.message,
        studentName: row.student?.fullName,
        status: row.attendanceStatus,
        time: row.serverTimestamp,
      });
      void roster.refetch();
      void sessions.refetch();
      void utils.scanAttendance.logs.list.invalidate({ limit: 200 });
      void utils.management.attendance.stats.invalidate();
      void utils.management.attendance.breakdowns.invalidate();
    },
    onError: error => showFeedback({ kind: "error", message: error.message }),
  });
  const entry = trpc.scanAttendance.center.checkIn.useMutation({
    onSuccess: row => {
      showFeedback({
        kind: row.status === "success" ? "success" : "duplicate",
        message: row.message,
        studentName: row.student.fullName,
        time: row.entry?.checkInTime,
      });
      void utils.scanAttendance.logs.list.invalidate({ limit: 200 });
    },
    onError: error => showFeedback({ kind: "error", message: error.message }),
  });
  const exit = trpc.scanAttendance.center.checkOut.useMutation({
    onSuccess: row => {
      showFeedback({
        kind: row.status === "success" ? "success" : "duplicate",
        message: row.message,
        studentName: row.student.fullName,
        time: row.entry?.checkOutTime,
      });
      void utils.scanAttendance.logs.list.invalidate({ limit: 200 });
    },
    onError: error => showFeedback({ kind: "error", message: error.message }),
  });

  function showFeedback(next: ScanFeedback) {
    setFeedback(next);
    setCredential("");
    if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => setFeedback(null), 2600);
    if (soundEnabled) playScanTone(next.kind);
    if (next.kind === "success") toast.success(next.message);
    else if (next.kind === "duplicate") toast.warning(next.message);
    else toast.error(next.message);
  }
  async function stopCamera() {
    const scanner = cameraRef.current;
    cameraRef.current = null;
    setCameraOpen(false);
    if (!scanner) return;
    try {
      await scanner.stop();
    } catch {
      /* already stopped */
    }
    try {
      scanner.clear();
    } catch {
      /* camera DOM was cleared */
    }
  }
  async function startCamera() {
    await stopCamera();
    setCameraError(null);
    try {
      const cameras = await Html5Qrcode.getCameras();
      if (!cameras.length) throw new Error("لم يتم العثور على كاميرا");
      const ordered = [...cameras].sort(
        (a, b) =>
          Number(/back|rear|environment|خلفية/i.test(b.label)) -
          Number(/back|rear|environment|خلفية/i.test(a.label))
      );
      let lastError: unknown;
      for (const camera of ordered) {
        const scanner = new Html5Qrcode("scan-camera");
        try {
          await scanner.start(
            camera.id,
            { fps: 10, qrbox: { width: 240, height: 240 }, aspectRatio: 1 },
            value => {
              void submitCredential(value, "camera");
            },
            () => undefined
          );
          cameraRef.current = scanner;
          setCameraOpen(true);
          return;
        } catch (error) {
          lastError = error;
          try {
            scanner.clear();
          } catch {
            /* keep trying another camera */
          }
        }
      }
      throw lastError instanceof Error
        ? lastError
        : new Error("تعذر تشغيل أي كاميرا متاحة");
    } catch (error) {
      await stopCamera();
      setCameraError(cameraErrorMessage(error));
    }
  }
  async function submitCredential(
    value: string,
    method: "camera" | "usb" | "manual" = "manual"
  ) {
    const next = value.trim();
    if (!next) return;
    const now = Date.now();
    if (
      lastScanRef.current.value === next &&
      now - lastScanRef.current.timestamp < 1500
    )
      return;
    lastScanRef.current = { value: next, timestamp: now };
    setCredential(next);
    if (mode === "attendance") {
      if (
        !sessionId ||
        !selectedSession ||
        selectedSession.session.status !== "open"
      ) {
        toast.error("افتح جلسة الحضور أولًا");
        return;
      }
      attendance.mutate({
        studentId: next,
        source: method === "usb" ? "hardware" : method,
        lessonId: selectedSession.lesson.id,
        attendanceSessionId: Number(sessionId),
      });
    } else if (!branchId) toast.error("اختر الفرع أولًا");
    else if (mode === "entry")
      entry.mutate({ credential: next, branchId: Number(branchId), method });
    else exit.mutate({ credential: next, branchId: Number(branchId), method });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void submitCredential(credential, "manual");
  }
  const busy = attendance.isPending || entry.isPending || exit.isPending;
  const currentRows = roster.data ?? [];
  const counts = currentRows.reduce(
    (acc, row) => {
      const status = row.attendance?.status;
      if (status === "present") acc.present += 1;
      else if (status === "late") acc.late += 1;
      else if (status === "excused") acc.excused += 1;
      else acc.absent += 1;
      return acc;
    },
    { present: 0, late: 0, absent: 0, excused: 0 }
  );
  const remaining = currentRows.filter(row => !row.attendance).length;

  return (
    <DashboardLayout>
      <div
        dir="rtl"
        className="edu-page mx-auto max-w-7xl space-y-5 sm:space-y-6"
      >
        <header className="rounded-3xl bg-gradient-to-l from-slate-950 via-slate-900 to-primary/80 p-5 text-white shadow-xl sm:p-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-semibold text-cyan-200">
                Edu Hub / Scan & Attendance
              </p>
              <h1 className="edu-page-title mt-2 font-bold">
                لوحة المسح والحضور
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-200">
                اختر الفرع والحصة، افتح جلسة الحضور، ثم امسح QR الطالب دون تسجيل
                الحضور من الواجهة مباشرة.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-slate-200">
              <span className="rounded-full bg-white/10 px-3 py-1.5">
                تاريخ مصر: {date}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1.5">
                وقت الخادم محفوظ
              </span>
            </div>
          </div>
        </header>
        <Card className="border-primary/20 shadow-lg">
          <CardContent className="grid gap-4 p-4 md:grid-cols-4 md:p-6">
            <label className="space-y-1 text-sm font-semibold">
              <span>الفرع</span>
              <select
                className="h-11 w-full rounded-md border bg-background px-3 font-normal"
                value={branchId}
                onChange={event => {
                  setBranchId(event.target.value);
                  setLessonId("");
                  setSessionId("");
                }}
              >
                {branches.data?.map(branch => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm font-semibold md:col-span-2">
              <span>حصة اليوم</span>
              <select
                className="h-11 w-full rounded-md border bg-background px-3 font-normal"
                value={lessonId}
                onChange={event => {
                  setLessonId(event.target.value);
                  const found = sessions.data?.find(
                    row =>
                      row.lesson.id === Number(event.target.value) &&
                      row.session.status === "open"
                  );
                  setSessionId(found ? String(found.session.id) : "");
                }}
              >
                {lessons.data?.map(row => (
                  <option key={row.lesson.id} value={row.lesson.id}>
                    {row.course.name} · {row.teacher.fullName} ·{" "}
                    {row.lesson.startTime}–{row.lesson.endTime}
                    {row.lesson.roomId ? ` · قاعة ${row.lesson.roomId}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end">
              <Button
                className="h-11 w-full"
                disabled={
                  !lessonId ||
                  start.isPending ||
                  Boolean(
                    selectedSession && selectedSession.session.status === "open"
                  )
                }
                onClick={() =>
                  start.mutate({
                    lessonId: Number(lessonId),
                    deviceInfo: navigator.userAgent,
                  })
                }
              >
                <Play className="ml-2 h-4 w-4" />
                {start.isPending ? "جارٍ الفتح..." : "فتح جلسة الحضور"}
              </Button>
            </div>
          </CardContent>
        </Card>
        <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)]">
          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="flex-row items-center justify-between gap-3 p-4 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <QrCode className="h-5 w-5 text-primary" />
                  المسح السريع
                </CardTitle>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="gap-2"
                  onClick={() => setSoundEnabled(current => !current)}
                  aria-pressed={soundEnabled}
                  aria-label={
                    soundEnabled
                      ? "كتم صوت نتائج المسح"
                      : "تشغيل صوت نتائج المسح"
                  }
                >
                  {soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-primary" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-muted-foreground" />
                  )}
                  {soundEnabled ? "الصوت مفعل" : "الصوت مكتوم"}
                </Button>
              </div>
              {selectedSession?.session.status === "open" && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => end.mutate({ id: Number(sessionId) })}
                  disabled={end.isPending}
                >
                  <Square className="ml-2 h-4 w-4" />
                  إغلاق الجلسة
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-5 p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-muted/50 p-1">
                <Button
                  variant={mode === "attendance" ? "default" : "ghost"}
                  onClick={() => setMode("attendance")}
                >
                  <ClipboardCheck className="ml-1 h-4 w-4" />
                  الحصة
                </Button>
                <Button
                  variant={mode === "entry" ? "default" : "ghost"}
                  onClick={() => setMode("entry")}
                >
                  <DoorOpen className="ml-1 h-4 w-4" />
                  دخول
                </Button>
                <Button
                  variant={mode === "exit" ? "default" : "ghost"}
                  onClick={() => setMode("exit")}
                >
                  <DoorClosed className="ml-1 h-4 w-4" />
                  خروج
                </Button>
              </div>
              <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-4">
                <p className="font-semibold">
                  {mode === "attendance"
                    ? selectedSession
                      ? `${selectedSession.course.name} · ${selectedSession.teacher.fullName}`
                      : "اختر حصة وافتح جلسة"
                    : mode === "entry"
                      ? "تسجيل دخول المركز"
                      : "تسجيل خروج المركز"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {mode === "attendance"
                    ? "يتم التحقق من QR والطالب والتسجيل والجلسة والتاريخ والوقت والاشتراك ومنع التكرار."
                    : "الدخول والخروج مستقلان عن حضور الحصة ويحفظان الفرع والموظف والجهاز ووقت الخادم."}
                </p>
              </div>
              <form className="space-y-3" onSubmit={submit}>
                <label
                  htmlFor="scan-credential"
                  className="text-sm font-semibold"
                >
                  Student ID أو QR Token
                </label>
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                  <Input
                    id="scan-credential"
                    dir="ltr"
                    autoFocus
                    value={credential}
                    onChange={event => setCredential(event.target.value)}
                    placeholder="Scan or enter Student ID"
                    autoComplete="off"
                    className="h-12 min-w-0 flex-1 text-lg"
                  />
                  <Button
                    type="submit"
                    className="h-12 w-full sm:w-auto"
                    disabled={busy || !credential.trim()}
                  >
                    <QrCode className="ml-2 h-5 w-5" />
                    تسجيل
                  </Button>
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  USB Scanner يعمل كلوحة مفاتيح؛ وجّه المؤشر إلى الحقل ثم امسح
                  QR أو Barcode.
                </p>
              </form>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => void startCamera()}
                  disabled={cameraOpen || busy}
                >
                  <Camera className="ml-2 h-4 w-4" />
                  {cameraOpen ? "الكاميرا تعمل" : "فتح الكاميرا"}
                </Button>
                {cameraOpen && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => void stopCamera()}
                  >
                    <Square className="ml-2 h-4 w-4" />
                    إيقاف الكاميرا
                  </Button>
                )}
              </div>
              <div
                className={`relative overflow-hidden rounded-2xl bg-slate-950 ${cameraOpen ? "p-2" : "hidden"}`}
              >
                <div id="scan-camera" className="min-h-4 overflow-hidden" />
                {cameraOpen && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  >
                    <div className="h-44 w-44 rounded-3xl border-2 border-cyan-300/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.2)] sm:h-52 sm:w-52" />
                  </div>
                )}
                <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-slate-950/70 px-3 py-1 text-xs text-slate-200">
                  ضع رمز الطالب داخل الإطار
                </p>
              </div>
              {cameraError && (
                <div className="rounded-xl bg-amber-500/10 p-3 text-sm leading-6 text-amber-800">
                  <p>{cameraError}</p>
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
              )}
              {feedback && (
                <div
                  role="status"
                  aria-live="assertive"
                  className={`motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 duration-200 rounded-2xl border-2 p-4 shadow-sm ${feedback.kind === "success" ? "border-emerald-500/40 bg-emerald-500/10" : feedback.kind === "duplicate" ? "border-amber-500/40 bg-amber-500/10" : "border-rose-500/40 bg-rose-500/10"}`}
                >
                  <div className="flex items-start gap-3">
                    {feedback.kind === "success" ? (
                      <CheckCircle2 className="mt-0.5 h-8 w-8 shrink-0 text-emerald-600" />
                    ) : feedback.kind === "duplicate" ? (
                      <AlertTriangle className="mt-0.5 h-8 w-8 shrink-0 text-amber-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-8 w-8 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                        {scanOutcomeLabels[feedback.kind].title}
                      </p>
                      <p className="mt-1 text-lg font-bold leading-7">
                        {feedback.message}
                      </p>
                      {feedback.studentName && (
                        <p className="mt-1 text-base font-semibold">
                          {feedback.studentName}
                          {feedback.status
                            ? ` · ${scanStatusLabel(feedback.status)}`
                            : ""}
                        </p>
                      )}
                      <p className="mt-2 text-sm text-muted-foreground">
                        وقت الخادم:{" "}
                        <span dir="ltr">{timeText(feedback.time)}</span>
                      </p>
                      <p className="mt-2 text-xs font-medium text-muted-foreground">
                        {scanOutcomeLabels[feedback.kind].guidance}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          <div className="space-y-5">
            <Card className="border-primary/20">
              <CardHeader className="p-4 sm:p-6">
                <CardTitle>الجلسة الحالية</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
                {selectedSession ? (
                  <>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-muted-foreground">المادة</p>
                        <p className="mt-1 font-semibold">
                          {selectedSession.course.name}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">المدرس</p>
                        <p className="mt-1 font-semibold">
                          {selectedSession.teacher.fullName}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">الفرع</p>
                        <p className="mt-1">
                          {selectedSession.lesson.branchId || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">القاعة</p>
                        <p className="mt-1">
                          {selectedSession.room?.name || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">الوقت</p>
                        <p className="mt-1" dir="ltr">
                          {selectedSession.lesson.startTime}–
                          {selectedSession.lesson.endTime}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">الحالة</p>
                        <p
                          className={`mt-1 font-semibold ${selectedSession.session.status === "open" ? "text-emerald-700" : "text-muted-foreground"}`}
                        >
                          {selectedSession.session.status === "open"
                            ? "مفتوحة"
                            : "مغلقة"}
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm leading-6 text-muted-foreground">
                    لا توجد جلسة مفتوحة. اختر حصة ثم اضغط فتح جلسة الحضور.
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="p-4 sm:p-6">
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-primary" />
                  إحصائيات مباشرة
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 p-4 pt-0 sm:grid-cols-3 lg:grid-cols-6 sm:p-6 sm:pt-0">
                <Metric label="الإجمالي" value={currentRows.length} />
                <Metric
                  label="حاضر"
                  value={counts.present}
                  tone="text-emerald-700"
                />
                <Metric
                  label="متأخر"
                  value={counts.late}
                  tone="text-amber-700"
                />
                <Metric
                  label="غائب"
                  value={counts.absent}
                  tone="text-rose-700"
                />
                <Metric
                  label="بعذر"
                  value={counts.excused}
                  tone="text-sky-700"
                />
                <Metric label="متبقٍ" value={remaining} tone="text-slate-700" />
              </CardContent>
            </Card>
          </div>
        </div>
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="flex items-center gap-2">
              <UserRound className="h-5 w-5 text-primary" />
              طلاب الحصة{" "}
              {selectedSession ? `· ${selectedSession.course.name}` : ""}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            {!sessionId ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                افتح جلسة لعرض roster الطلاب وحالتهم.
              </p>
            ) : roster.isLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : currentRows.length ? (
              <>
                <div className="space-y-3 md:hidden">
                  {currentRows.map(row => (
                    <article
                      key={row.enrollment.id}
                      className="rounded-2xl border p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">
                            {row.student.fullName}
                          </p>
                          <p
                            className="mt-1 font-mono text-xs text-muted-foreground"
                            dir="ltr"
                          >
                            {row.student.studentId}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs ${statusClass(row.attendance?.status as keyof typeof statusText | undefined)}`}
                        >
                          {row.attendance?.status
                            ? statusText[
                                row.attendance.status as keyof typeof statusText
                              ]
                            : "لم يسجل"}
                        </span>
                      </div>
                      <p className="mt-3 text-sm text-muted-foreground">
                        وقت الدخول: {timeText(row.attendance?.checkInTime)}
                      </p>
                    </article>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[620px] text-right text-sm">
                    <thead className="border-b text-xs text-muted-foreground">
                      <tr>
                        <th className="p-3 font-medium">الطالب</th>
                        <th className="p-3 font-medium">Student ID</th>
                        <th className="p-3 font-medium">الحالة</th>
                        <th className="p-3 font-medium">وقت الدخول</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentRows.map(row => (
                        <tr
                          key={row.enrollment.id}
                          className="border-b last:border-0"
                        >
                          <td className="p-3 font-semibold">
                            {row.student.fullName}
                          </td>
                          <td className="p-3 font-mono" dir="ltr">
                            {row.student.studentId}
                          </td>
                          <td className="p-3">
                            <span
                              className={`rounded-full px-2.5 py-1 text-xs ${statusClass(row.attendance?.status as keyof typeof statusText | undefined)}`}
                            >
                              {row.attendance?.status
                                ? statusText[
                                    row.attendance
                                      .status as keyof typeof statusText
                                  ]
                                : "لم يسجل"}
                            </span>
                          </td>
                          <td className="p-3 text-muted-foreground">
                            {timeText(row.attendance?.checkInTime)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                لا يوجد طلاب مسجلون في الحصة.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

function Metric({
  label,
  value,
  tone = "",
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-3 text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}
