import { FormEvent, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { toast } from "sonner";
import {
  Camera,
  CheckCircle2,
  Clock3,
  Keyboard,
  Loader2,
  ScanLine,
  Search,
  ShieldAlert,
  UserRound,
  XCircle,
  WifiOff,
} from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import {
  isRapidScanDuplicate,
  normalizeStudentId,
} from "../../../shared/eduHub";
import { cameraErrorMessage } from "@/lib/camera";

type ScanSource = "camera" | "hardware" | "manual";
type CameraState = "idle" | "starting" | "active" | "error";
type AttendanceStatus = "success" | "rejected" | "already_registered";
type StudentSummary = {
  studentId: string;
  fullName: string;
  educationalStage: string | null;
  grade: string | null;
};
type AttendanceSelection = {
  student?: StudentSummary & {
    educationSystem: string | null;
    academicTrack: string | null;
  };
  subjects: Array<{ id: number; name: string }>;
  teachers: Array<{ id: number; fullName: string; courseId: number }>;
  schedules: Array<{
    id: number;
    teacherId: number;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    active: boolean;
  }>;
  lessons: Array<{
    id: number;
    teacherId: number;
    courseId: number;
    lessonDate: Date | string;
    startTime: string;
    endTime: string;
    section: string | null;
    status: string;
    teacher: { id: number; fullName: string };
    course: { id: number; name: string };
  }>;
};
type AttendanceResult = {
  status: AttendanceStatus;
  attendanceStatus?: "present" | "late";
  message: string;
  student: StudentSummary | null;
  attendance: { checkInTime: Date | string } | null;
  serverTimestamp: Date | string;
  date: string;
  day: string;
};

const CAIRO_TIME_ZONE = "Africa/Cairo";

function formatTime(value: Date | string | null | undefined) {
  return value
    ? new Intl.DateTimeFormat("ar-EG", {
        timeZone: CAIRO_TIME_ZONE,
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(new Date(value))
    : "—";
}
function formatDate(value: string) {
  return new Intl.DateTimeFormat("ar-EG", {
    timeZone: CAIRO_TIME_ZONE,
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(`${value}T12:00:00Z`));
}

function playFeedback(status: AttendanceStatus) {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const patterns: Record<AttendanceStatus, Array<[number, number]>> = {
      success: [
        [880, 0],
        [1320, 130],
      ],
      rejected: [
        [220, 0],
        [180, 180],
      ],
      already_registered: [
        [440, 0],
        [660, 150],
      ],
    };
    patterns[status].forEach(([frequency, delay]) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = status === "rejected" ? "sawtooth" : "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, context.currentTime + delay / 1000);
      gain.gain.exponentialRampToValueAtTime(
        0.16,
        context.currentTime + delay / 1000 + 0.02
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        context.currentTime + delay / 1000 + 0.18
      );
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(context.currentTime + delay / 1000);
      oscillator.stop(context.currentTime + delay / 1000 + 0.2);
    });
    window.setTimeout(() => {
      void context.close();
    }, 650);
  } catch {
    /* audio is optional feedback and must never block check-in */
  }
}

export default function Attendance() {
  const [studentId, setStudentId] = useState("");
  const [source, setSource] = useState<ScanSource>("manual");
  const [result, setResult] = useState<AttendanceResult | null>(null);
  const [selectionData, setSelectionData] =
    useState<AttendanceSelection | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedLessonId, setSelectedLessonId] = useState("");
  const [cameraState, setCameraState] = useState<CameraState>("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [flashError, setFlashError] = useState<string | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<
    Array<{
      idempotencyKey: string;
      studentId: string;
      source: ScanSource;
      queuedAt: string;
    }>
  >(() => {
    try {
      return JSON.parse(
        localStorage.getItem("edu-hub-offline-attendance") || "[]"
      );
    } catch {
      return [];
    }
  });
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const usbBufferRef = useRef("");
  const lastScanRef = useRef({ value: "", at: 0 });
  const resetTimerRef = useRef<number | null>(null);
  const selectionLookup = trpc.management.attendance.selection.useMutation({
    onSuccess: payload => {
      const next = payload as AttendanceSelection;
      if (!next.student) {
        setSelectionData(null);
        toast.error("الطالب غير مسجل");
        return;
      }
      setSelectionData(next);
      const firstSubject = next.subjects[0];
      const firstTeacher = next.teachers.find(
        teacher => !firstSubject || teacher.courseId === firstSubject.id
      );
      setSelectedCourseId(firstSubject ? String(firstSubject.id) : "");
      setSelectedTeacherId(firstTeacher ? String(firstTeacher.id) : "");
      setSelectedLessonId("");
      if (!next.lessons.length)
        toast.warning("لا توجد حصة متاحة لهذا الطالب في اليوم الحالي");
    },
    onError: error => {
      setSelectionData(null);
      toast.error(error.message);
    },
  });
  const selectedTeachers =
    selectionData?.teachers.filter(
      teacher =>
        !selectedCourseId || teacher.courseId === Number(selectedCourseId)
    ) ?? [];
  const selectedLessons =
    selectionData?.lessons.filter(
      lesson =>
        (!selectedCourseId || lesson.courseId === Number(selectedCourseId)) &&
        (!selectedTeacherId || lesson.teacherId === Number(selectedTeacherId))
    ) ?? [];
  const selectedSchedule = selectionData?.schedules.find(
    schedule => schedule.teacherId === Number(selectedTeacherId)
  );
  function persistOfflineQueue(
    queue: Array<{
      idempotencyKey: string;
      studentId: string;
      source: ScanSource;
      queuedAt: string;
    }>
  ) {
    setOfflineQueue(queue);
    localStorage.setItem("edu-hub-offline-attendance", JSON.stringify(queue));
  }
  function queueOffline(studentId: string, scanSource: ScanSource) {
    const queue = [
      ...offlineQueue,
      {
        idempotencyKey: `${studentId}:${new Date().toISOString()}:${crypto.randomUUID ? crypto.randomUUID() : Date.now()}`,
        studentId,
        source: scanSource,
        queuedAt: new Date().toISOString(),
      },
    ];
    persistOfflineQueue(queue);
    toast.warning("تم حفظ الحضور مؤقتًا وسيتم مزامنته عند عودة الاتصال");
  }
  const checkIn = trpc.management.attendance.checkIn.useMutation({
    onSuccess: payload => {
      const nextResult = payload as AttendanceResult;
      setResult(nextResult);
      playFeedback(nextResult.status);
      if (nextResult.status === "success") {
        toast.success(
          nextResult.attendanceStatus === "late"
            ? "تم تسجيل الحضور متأخرًا"
            : "تم تسجيل الحضور بنجاح"
        );
        resetTimerRef.current = window.setTimeout(() => resetScreen(), 2600);
      } else if (nextResult.status === "already_registered")
        toast.warning("تم تسجيل الحضور مسبقًا");
      else toast.error("الطالب غير مسجل");
    },
    onError: error => {
      const pendingId = lastScanRef.current.value;
      if (!navigator.onLine && pendingId) queueOffline(pendingId, source);
      setResult(null);
      toast.error(
        navigator.onLine
          ? error.message
          : "انقطع الاتصال؛ تم حفظ العملية للمزامنة"
      );
      inputRef.current?.focus();
    },
  });

  async function stopCamera() {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setTorchEnabled(false);
    if (!scanner) {
      setCameraState("idle");
      return;
    }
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
    setFlashError(null);
    setCameraState("starting");
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error("المتصفح لا يدعم الوصول إلى الكاميرا");
      const cameras = await Html5Qrcode.getCameras();
      if (!cameras.length) throw new Error("لم يتم العثور على كاميرا");
      const scanner = new Html5Qrcode("attendance-camera");
      scannerRef.current = scanner;
      await scanner.start(
        cameras[0].id,
        { fps: 10, qrbox: { width: 220, height: 220 }, aspectRatio: 1 },
        decoded => {
          void checkInByValue(decoded, "camera");
          void stopCamera();
        },
        () => undefined
      );
      setCameraState("active");
    } catch (error) {
      await stopCamera();
      setCameraState("error");
      setCameraError(cameraErrorMessage(error));
    }
  }
  function resetScreen() {
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = null;
    setStudentId("");
    setResult(null);
    setSelectionData(null);
    setSelectedCourseId("");
    setSelectedTeacherId("");
    setSelectedLessonId("");
    setSource("manual");
    inputRef.current?.focus();
  }
  function checkInByValue(rawValue: string, scanSource: ScanSource) {
    const normalized = normalizeStudentId(rawValue);
    if (!normalized) return;
    const now = Date.now();
    if (isRapidScanDuplicate(lastScanRef.current, normalized, now, 3000))
      return;
    lastScanRef.current = { value: normalized, at: now };
    setStudentId(normalized);
    setSource(scanSource);
    setResult(null);
    if (!navigator.onLine) {
      queueOffline(normalized, scanSource);
      return;
    }
    selectionLookup.mutate({ studentId: normalized });
  }
  function confirmAttendance() {
    if (!studentId || !selectedLessonId) {
      toast.error("اختر المادة والمدرس والحصة أولًا");
      return;
    }
    checkIn.mutate({
      studentId,
      source,
      lessonId: Number(selectedLessonId),
      teacherId: Number(selectedTeacherId),
      courseId: Number(selectedCourseId),
    });
  }
  async function flushOfflineQueue() {
    if (!navigator.onLine || !offlineQueue.length) return;
    const remaining = [...offlineQueue];
    for (const item of [...remaining]) {
      try {
        await checkIn.mutateAsync({
          studentId: item.studentId,
          source: item.source,
          idempotencyKey: item.idempotencyKey,
        });
        remaining.splice(
          remaining.findIndex(
            entry => entry.idempotencyKey === item.idempotencyKey
          ),
          1
        );
        persistOfflineQueue(remaining);
      } catch {
        break;
      }
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    checkInByValue(studentId, "manual");
  }

  useEffect(() => {
    const onOnline = () => {
      void flushOfflineQueue();
    };
    window.addEventListener("online", onOnline);
    void flushOfflineQueue();
    return () => window.removeEventListener("online", onOnline);
  }, [offlineQueue]);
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
          checkInByValue(usbBufferRef.current, "hardware");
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
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      void stopCamera();
    },
    []
  );

  const displayTime =
    result?.status === "already_registered"
      ? result.attendance?.checkInTime
      : result?.serverTimestamp;
  return (
    <DashboardLayout>
      <div
        dir="rtl"
        className="edu-page mx-auto max-w-6xl space-y-5 sm:space-y-6"
      >
        <header className="flex min-w-0 flex-col gap-4 rounded-3xl bg-gradient-to-l from-slate-950 via-slate-900 to-primary/80 p-5 text-white shadow-xl sm:p-7">
          <div className="flex min-w-0 items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-cyan-200">
                Edu Hub / الحضور
              </p>
              <h1 className="edu-page-title mt-2 font-bold">
                تسجيل حضور الطلاب
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">
                أدخل Student ID أو امسحه بالكاميرا أو USB Scanner لتسجيل الحضور
                فورًا.
              </p>
            </div>
            <ClipboardIcon />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
            <span className="rounded-full bg-white/10 px-3 py-1.5">
              وقت الخادم: Africa/Cairo
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">
              لا يسمح بالتكرار في اليوم نفسه
            </span>
            {offlineQueue.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-3 py-1.5 text-amber-100">
                <WifiOff className="h-3.5 w-3.5" />
                معلّق للمزامنة: {offlineQueue.length}
              </span>
            )}
          </div>
        </header>
        <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
          <Card className="min-w-0 overflow-hidden border-primary/20 shadow-lg">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <ScanLine className="h-5 w-5 text-primary" />
                Student ID
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 p-4 pt-0 sm:p-6 sm:pt-0">
              <form onSubmit={submit} className="space-y-3">
                <label
                  htmlFor="attendance-student-id"
                  className="text-sm font-semibold"
                >
                  رقم الطالب
                </label>
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                  <Input
                    ref={inputRef}
                    id="attendance-student-id"
                    dir="ltr"
                    autoFocus
                    value={studentId}
                    onChange={event => setStudentId(event.target.value)}
                    placeholder="Scan or enter Student ID"
                    autoComplete="off"
                    className="h-12 min-w-0 flex-1 text-lg"
                  />
                  <Button
                    type="submit"
                    className="h-12 w-full shrink-0 sm:w-auto"
                    disabled={
                      checkIn.isPending ||
                      selectionLookup.isPending ||
                      !studentId.trim()
                    }
                  >
                    {checkIn.isPending || selectionLookup.isPending ? (
                      <Loader2 className="ml-2 h-5 w-5 animate-spin" />
                    ) : (
                      <Search className="ml-2 h-5 w-5" />
                    )}
                    بحث واختيار الحصة
                  </Button>
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  USB Scanner يعمل كلوحة مفاتيح ويرسل Enter تلقائيًا بعد اكتمال
                  المسح.
                </p>
              </form>
              {selectionData?.student && (
                <div className="space-y-4 rounded-2xl border border-primary/20 bg-primary/[0.03] p-4">
                  <div>
                    <p className="text-sm font-semibold">
                      اختيار الحصة والمدرس
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      تم العثور على {selectionData.student.fullName}. اختر
                      المادة ثم المدرس والحصة المطابقة للجدول قبل التسجيل.
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="min-w-0 space-y-1 text-sm">
                      <span>المادة</span>
                      <select
                        className="h-10 w-full min-w-0 rounded-md border bg-background px-2"
                        value={selectedCourseId}
                        onChange={event => {
                          setSelectedCourseId(event.target.value);
                          setSelectedTeacherId("");
                          setSelectedLessonId("");
                        }}
                      >
                        <option value="">اختر المادة</option>
                        {selectionData.subjects.map(subject => (
                          <option key={subject.id} value={subject.id}>
                            {subject.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="min-w-0 space-y-1 text-sm">
                      <span>المدرس</span>
                      <select
                        className="h-10 w-full min-w-0 rounded-md border bg-background px-2"
                        value={selectedTeacherId}
                        onChange={event => {
                          setSelectedTeacherId(event.target.value);
                          setSelectedLessonId("");
                        }}
                      >
                        <option value="">اختر المدرس</option>
                        {selectedTeachers.map(teacher => (
                          <option
                            key={`${teacher.id}-${teacher.courseId}`}
                            value={teacher.id}
                          >
                            {teacher.fullName}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="min-w-0 space-y-1 text-sm">
                      <span>الحصة</span>
                      <select
                        className="h-10 w-full min-w-0 rounded-md border bg-background px-2"
                        value={selectedLessonId}
                        onChange={event =>
                          setSelectedLessonId(event.target.value)
                        }
                      >
                        <option value="">اختر الحصة</option>
                        {selectedLessons.map(lesson => (
                          <option key={lesson.id} value={lesson.id}>
                            {lesson.startTime} – {lesson.endTime} ·{" "}
                            {lesson.course.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {selectedSchedule ? (
                      <span className="rounded-full bg-emerald-500/10 px-3 py-1.5 text-emerald-700">
                        متاح اليوم {selectedSchedule.startTime} –{" "}
                        {selectedSchedule.endTime}
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-500/10 px-3 py-1.5 text-amber-700">
                        لا يوجد توافر مسجل لهذا المدرس اليوم
                      </span>
                    )}
                    <span className="rounded-full bg-muted px-3 py-1.5">
                      الحصص المطابقة: {selectedLessons.length}
                    </span>
                  </div>
                  <Button
                    type="button"
                    className="w-full"
                    disabled={checkIn.isPending || !selectedLessonId}
                    onClick={confirmAttendance}
                  >
                    {checkIn.isPending && (
                      <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    )}
                    تأكيد تسجيل الحضور
                  </Button>
                </div>
              )}
              <div className="rounded-2xl border border-dashed border-primary/30 bg-primary/[0.03] p-4">
                <div className="flex items-start gap-3">
                  <Keyboard className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-semibold">دعم USB / Keyboard Scanner</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      اترك المؤشر على الصفحة وامسح بطاقة الطالب. سيتم إرسال
                      الطلب تلقائيًا عند Enter.
                    </p>
                  </div>
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">الكاميرا</p>
                  {cameraState === "active" && (
                    <span className="text-xs text-emerald-600">متصلة</span>
                  )}
                </div>
                <div className="relative overflow-hidden rounded-2xl bg-slate-950">
                  <div
                    id="attendance-camera"
                    className="flex min-h-52 items-center justify-center text-center text-sm text-slate-400 sm:min-h-64"
                  >
                    {cameraState === "starting" ? (
                      <Loader2 className="h-7 w-7 animate-spin" />
                    ) : cameraState !== "active" ? (
                      <p className="px-5">
                        اضغط Scan ID لاستخدام كاميرا الجهاز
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
                    ضع رمز الطالب داخل الإطار
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    className="w-full sm:w-auto"
                    onClick={() => void startCamera()}
                    disabled={cameraState === "starting"}
                  >
                    <Camera className="ml-2 h-4 w-4" />
                    Scan ID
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
                        إيقاف الكاميرا
                      </Button>
                    </>
                  )}
                </div>
                {cameraError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-amber-500/10 p-3 text-sm leading-6 text-amber-800"
                  >
                    <p className="font-semibold">تعذر استخدام كاميرا الجهاز</p>
                    <p className="mt-1">{cameraError}</p>
                    <p className="mt-1 text-xs">
                      يمكنك استخدام USB Scanner أو إدخال رقم الطالب يدويًا بدلًا
                      من الكاميرا.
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
                )}
                {flashError && (
                  <div
                    role="status"
                    className="rounded-xl bg-sky-500/10 p-3 text-sm leading-6 text-sky-800"
                  >
                    <p className="font-semibold">الفلاش غير متاح</p>
                    <p className="mt-1">{flashError}</p>
                  </div>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={resetScreen}
              >
                <XCircle className="ml-2 h-4 w-4" />
                مسح الشاشة والاستعداد للطالب التالي
              </Button>
            </CardContent>
          </Card>
          <Card className="min-w-0 overflow-hidden border-primary/20 shadow-lg">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <Clock3 className="h-5 w-5 text-primary" />
                نتيجة الحضور
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              {checkIn.isPending ? (
                <div className="flex min-h-72 flex-col items-center justify-center gap-3 text-muted-foreground">
                  <Loader2 className="h-9 w-9 animate-spin text-primary" />
                  <p>جارٍ التحقق من الطالب وتسجيل وقت الخادم...</p>
                </div>
              ) : result ? (
                <ResultCard
                  result={result}
                  source={source}
                  displayTime={displayTime}
                />
              ) : (
                <div className="flex min-h-72 flex-col items-center justify-center text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <ScanLine className="h-8 w-8" />
                  </div>
                  <p className="mt-4 text-lg font-semibold">
                    جاهز لتسجيل الحضور
                  </p>
                  <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                    ستظهر هنا نتيجة البحث مع اسم الطالب والتاريخ واليوم والوقت
                    الصادر من الخادم.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}

function ResultCard({
  result,
  source,
  displayTime,
}: {
  result: AttendanceResult;
  source: ScanSource;
  displayTime: Date | string | null | undefined;
}) {
  const success = result.status === "success";
  const duplicate = result.status === "already_registered";
  const tone = success ? "emerald" : duplicate ? "amber" : "rose";
  return (
    <div className="space-y-5">
      <div
        className={`rounded-2xl p-5 ${tone === "emerald" ? "bg-emerald-500/10 text-emerald-800" : tone === "amber" ? "bg-amber-500/10 text-amber-800" : "bg-rose-500/10 text-rose-800"}`}
      >
        <div className="flex items-start gap-3">
          {success ? (
            <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0" />
          ) : duplicate ? (
            <Clock3 className="mt-0.5 h-7 w-7 shrink-0" />
          ) : (
            <ShieldAlert className="mt-0.5 h-7 w-7 shrink-0" />
          )}
          <div>
            <h2 className="text-xl font-bold">{result.message}</h2>
            <p className="mt-2 text-sm leading-6">
              {success
                ? "تم حفظ سجل الحضور من الخادم بنجاح."
                : duplicate
                  ? "لا يمكن إنشاء سجل حضور آخر لهذا الطالب اليوم."
                  : "رقم الـ ID غير موجود في النظام، ولم يتم إنشاء سجل حضور."}
            </p>
          </div>
        </div>
      </div>
      {result.student && (
        <>
          <div className="rounded-2xl border bg-muted/30 p-4">
            <div className="flex min-w-0 items-start gap-3">
              <UserRound className="mt-1 h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">الطالب</p>
                <h3 className="mt-1 break-words text-2xl font-bold">
                  {result.student.fullName}
                </h3>
                <p className="mt-2 break-all font-mono text-sm" dir="ltr">
                  {result.student.studentId}
                </p>
              </div>
            </div>
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border p-3">
              <dt className="text-xs text-muted-foreground">
                المرحلة الدراسية
              </dt>
              <dd className="mt-1 break-words font-semibold">
                {result.student.educationalStage || "—"}
              </dd>
            </div>
            <div className="rounded-xl border p-3">
              <dt className="text-xs text-muted-foreground">الصف الدراسي</dt>
              <dd className="mt-1 break-words font-semibold">
                {result.student.grade || "—"}
              </dd>
            </div>
            <div className="rounded-xl border p-3">
              <dt className="text-xs text-muted-foreground">التاريخ</dt>
              <dd className="mt-1 break-words font-semibold">
                {formatDate(result.date)}
              </dd>
            </div>
            <div className="rounded-xl border p-3">
              <dt className="text-xs text-muted-foreground">اليوم</dt>
              <dd className="mt-1 break-words font-semibold">{result.day}</dd>
            </div>
            <div className="rounded-xl border p-3 sm:col-span-2">
              <dt className="text-xs text-muted-foreground">
                وقت الحضور بتوقيت مصر
              </dt>
              <dd className="mt-1 text-2xl font-bold" dir="ltr">
                {formatTime(displayTime)}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span className="rounded-full bg-muted px-3 py-1.5">
              المصدر:{" "}
              {source === "camera"
                ? "الكاميرا"
                : source === "hardware"
                  ? "USB Scanner"
                  : "إدخال يدوي"}
            </span>
            <span className="rounded-full bg-muted px-3 py-1.5">
              الحالة: {success || duplicate ? "حاضر" : "مرفوض"}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function ClipboardIcon() {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 sm:h-14 sm:w-14">
      <CheckCircle2 className="h-7 w-7 text-cyan-200 sm:h-8 sm:w-8" />
    </div>
  );
}
