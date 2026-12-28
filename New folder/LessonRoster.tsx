import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Link, useLocation } from "wouter";
import { ArrowRight, Loader2, UserMinus, UsersRound } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

function timeLabel(value: Date | string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("ar-EG", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export default function LessonRoster() {
  const [location] = useLocation();
  const routeLessonId = location.match(/^\/lesson-roster\/(\d+)/)?.[1] || "";
  const [lessonId, setLessonId] = useState(routeLessonId);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const lessons = trpc.education.lessons.list.useQuery({});
  const selectedLesson = lessons.data?.find(
    ({ lesson }) => lesson.id === Number(lessonId)
  );
  const roster = trpc.education.lessons.roster.useQuery(
    { lessonId: Number(lessonId) },
    { enabled: Boolean(lessonId) }
  );
  const eligible = trpc.education.lessons.eligibleStudents.useQuery(
    { lessonId: Number(lessonId) },
    { enabled: Boolean(lessonId) }
  );
  const addStudents = trpc.education.lessons.addStudents.useMutation({
    onSuccess: () => {
      toast.success("تم تسجيل الطلاب في الحصة");
      setSelectedIds([]);
      void roster.refetch();
      void eligible.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const removeStudent = trpc.education.lessons.removeStudent.useMutation({
    onSuccess: () => {
      toast.success("تمت إزالة الطالب من الحصة");
      void roster.refetch();
      void eligible.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const [lessonQr, setLessonQr] = useState("");
  useEffect(() => {
    if (!selectedLesson) {
      setLessonQr("");
      return;
    }
    const payload = JSON.stringify({
      type: "EDU_HUB_LESSON",
      lessonId: selectedLesson.lesson.id,
      lessonDate: String(selectedLesson.lesson.lessonDate).slice(0, 10),
    });
    void QRCode.toDataURL(payload, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: "M",
    })
      .then(setLessonQr)
      .catch(() => setLessonQr(""));
  }, [selectedLesson]);
  const rows = roster.data ?? [];
  const counts = useMemo(
    () => ({
      total: rows.length,
      present: rows.filter(row => row.attendance?.status === "present").length,
      late: rows.filter(row => row.attendance?.status === "late").length,
      absent: rows.filter(
        row => !row.attendance || row.attendance.status === "absent"
      ).length,
    }),
    [rows]
  );
  const toggle = (studentId: string) =>
    setSelectedIds(current =>
      current.includes(studentId)
        ? current.filter(id => id !== studentId)
        : [...current, studentId]
    );
  return (
    <DashboardLayout>
      <main dir="rtl" className="edu-page mx-auto max-w-6xl space-y-5">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-primary">
              Edu Hub / الحصص
            </p>
            <h1 className="edu-page-title mt-1 font-bold">
              طلاب الحصة والحضور
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              اعرض الطلاب المسجلين، حالة الحضور، ووقت الدخول من شاشة واحدة.
            </p>
          </div>
          <Link href="/lessons">
            <Button variant="outline">
              <ArrowRight className="ml-2 h-4 w-4" />
              العودة للحصص
            </Button>
          </Link>
        </header>
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="space-y-2">
              <Label>اختر الحصة</Label>
              <select
                className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
                value={lessonId}
                onChange={event => {
                  setLessonId(event.target.value);
                  setSelectedIds([]);
                }}
              >
                <option value="">اختر الحصة لعرض الطلاب</option>
                {lessons.data?.map(({ lesson, teacher, course }) => (
                  <option key={lesson.id} value={lesson.id}>
                    {course.name} · {teacher.fullName} ·{" "}
                    {lesson.educationalStage} · {lesson.grade} ·{" "}
                    {String(lesson.lessonDate).slice(0, 10)} ·{" "}
                    {lesson.startTime}
                  </option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>
        {selectedLesson && (
          <>
            <section className="grid gap-3 sm:grid-cols-4">
              <Stat label="إجمالي الطلاب" value={counts.total} />
              <Stat
                label="حاضر"
                value={counts.present}
                tone="text-emerald-700"
              />
              <Stat label="متأخر" value={counts.late} tone="text-amber-700" />
              <Stat label="غائب" value={counts.absent} tone="text-rose-700" />
            </section>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UsersRound className="h-5 w-5 text-primary" />
                  {selectedLesson.course.name} —{" "}
                  {selectedLesson.lesson.grade ||
                    selectedLesson.lesson.educationalStage}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-2xl bg-muted/40 p-4 text-sm leading-6">
                  <p>
                    المرحلة: <b>{selectedLesson.lesson.educationalStage}</b> ·
                    الصف: <b>{selectedLesson.lesson.grade}</b>
                  </p>
                  <p>
                    النظام:{" "}
                    {selectedLesson.lesson.educationSystem || "غير محدد"} ·
                    التخصص: {selectedLesson.lesson.academicTrack || "غير محدد"}{" "}
                    · الشعبة: {selectedLesson.lesson.section || "غير محددة"}
                  </p>
                </div>
                <div className="grid gap-3 rounded-2xl bg-muted/40 p-4 text-sm sm:grid-cols-3">
                  <span>
                    المدرس: <b>{selectedLesson.teacher.fullName}</b>
                  </span>
                  <span>
                    الوقت:{" "}
                    <b dir="ltr">
                      {selectedLesson.lesson.startTime} —{" "}
                      {selectedLesson.lesson.endTime}
                    </b>
                  </span>
                  <span>
                    المكان:{" "}
                    <b>
                      {selectedLesson.lesson.roomId
                        ? `قاعة ${selectedLesson.lesson.roomId}`
                        : "غير محدد"}
                    </b>
                  </span>
                </div>
                <div className="overflow-x-auto rounded-2xl border">
                  <table className="w-full min-w-[680px] text-right text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="p-3">الطالب</th>
                        <th className="p-3">Student ID</th>
                        <th className="p-3">الحالة</th>
                        <th className="p-3">وقت الدخول</th>
                        <th className="p-3">إجراء</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(row => (
                        <tr key={row.enrollment.id} className="border-t">
                          <td className="p-3 font-medium">
                            {row.student.fullName}
                          </td>
                          <td className="p-3" dir="ltr">
                            {row.student.studentId}
                          </td>
                          <td className="p-3">
                            <Status status={row.attendance?.status} />
                          </td>
                          <td className="p-3" dir="ltr">
                            {timeLabel(row.attendance?.checkInTime)}
                          </td>
                          <td className="p-3">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={removeStudent.isPending}
                              onClick={() =>
                                removeStudent.mutate({
                                  lessonId: Number(lessonId),
                                  studentId: row.student.studentId,
                                })
                              }
                            >
                              <UserMinus className="ml-1 h-4 w-4" />
                              إزالة
                            </Button>
                          </td>
                        </tr>
                      ))}
                      {!rows.length && (
                        <tr>
                          <td
                            colSpan={5}
                            className="p-8 text-center text-muted-foreground"
                          >
                            لا يوجد طلاب مسجلون في هذه الحصة.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {lessonQr && (
                  <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-4 sm:flex-row sm:items-center">
                    <img
                      src={lessonQr}
                      alt="QR الحصة"
                      className="h-44 w-44 rounded-xl"
                    />
                    <div>
                      <h3 className="font-semibold">QR الحصة</h3>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        اعرض هذا الرمز عند بدء حضور الحصة لتمييز الحصة والفرع
                        والتاريخ داخل نظام السنتر.
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        رقم الحصة: {selectedLesson.lesson.id}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>إضافة طلاب للحصة</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {eligible.data?.map(student => (
                    <label
                      key={student.studentId}
                      className="flex items-center gap-2 rounded-xl border p-3 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(student.studentId)}
                        onChange={() => toggle(student.studentId)}
                      />
                      <span>
                        {student.fullName}{" "}
                        <small className="text-muted-foreground" dir="ltr">
                          ({student.studentId})
                        </small>
                      </span>
                    </label>
                  ))}
                  {eligible.data && !eligible.data.length && (
                    <p className="text-sm text-muted-foreground">
                      لا توجد طلاب نشطون إضافيون مؤهلون.
                    </p>
                  )}
                </div>
                <Button
                  disabled={!selectedIds.length || addStudents.isPending}
                  onClick={() =>
                    addStudents.mutate({
                      lessonId: Number(lessonId),
                      studentIds: selectedIds,
                    })
                  }
                >
                  {addStudents.isPending && (
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  )}
                  تسجيل المحدد ({selectedIds.length})
                </Button>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </DashboardLayout>
  );
}
function Stat({
  label,
  value,
  tone = "",
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
      </CardContent>
    </Card>
  );
}
function Status({ status }: { status?: string | null }) {
  const label =
    status === "present" ? "حاضر" : status === "late" ? "متأخر" : "غائب";
  const tone =
    status === "present"
      ? "bg-emerald-100 text-emerald-800"
      : status === "late"
        ? "bg-amber-100 text-amber-800"
        : "bg-rose-100 text-rose-800";
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs ${tone}`}>{label}</span>
  );
}
