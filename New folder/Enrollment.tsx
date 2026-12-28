import { useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";

export default function Enrollment() {
  const [lessonId, setLessonId] = useState("");
  const [studentId, setStudentId] = useState("");
  const lessons = trpc.education.lessons.list.useQuery({});
  const eligible = trpc.education.lessons.eligibleStudents.useQuery(
    { lessonId: Number(lessonId) },
    { enabled: Boolean(lessonId) }
  );
  const add = trpc.education.lessons.addStudent.useMutation({
    onSuccess: () => {
      setStudentId("");
      void eligible.refetch();
    },
  });
  const selectedLesson = lessons.data?.find(
    ({ lesson }) => lesson.id === Number(lessonId)
  );
  return (
    <DashboardLayout>
      <main dir="rtl" className="edu-page mx-auto max-w-3xl space-y-5">
        <header>
          <p className="text-sm font-semibold text-primary">
            Edu Hub / التسجيل
          </p>
          <h1 className="edu-page-title mt-1 font-bold">ربط الطلاب بالحصص</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            تظهر هنا الطلاب النشطون غير المرتبطين بالحصة المحددة فقط.
          </p>
        </header>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" />
              تسجيل طالب في حصة
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>الحصة</Label>
              <select
                className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                value={lessonId}
                onChange={event => {
                  setLessonId(event.target.value);
                  setStudentId("");
                }}
              >
                <option value="">اختر الحصة</option>
                {lessons.data?.map(({ lesson, teacher, course }) => (
                  <option key={lesson.id} value={lesson.id}>
                    {course.name} · {teacher.fullName} ·{" "}
                    {lesson.educationalStage} · {lesson.grade} ·{" "}
                    {lesson.startTime}
                  </option>
                ))}
              </select>
            </div>
            {selectedLesson && (
              <div className="rounded-xl bg-muted/40 p-3 text-sm leading-6">
                <p className="font-medium">تفاصيل الحصة</p>
                <p>
                  المرحلة: {selectedLesson.lesson.educationalStage} · الصف:{" "}
                  {selectedLesson.lesson.grade}
                </p>
                <p>
                  النظام: {selectedLesson.lesson.educationSystem || "غير محدد"}{" "}
                  · التخصص: {selectedLesson.lesson.academicTrack || "غير محدد"}{" "}
                  · الشعبة: {selectedLesson.lesson.section || "غير محددة"}
                </p>
              </div>
            )}
            {selectedLesson && (
              <div className="space-y-2">
                <Label>الطالب النشط المؤهل</Label>
                {eligible.isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <select
                    className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                    value={studentId}
                    onChange={event => setStudentId(event.target.value)}
                  >
                    <option value="">اختر الطالب</option>
                    {eligible.data?.map(student => (
                      <option key={student.studentId} value={student.studentId}>
                        {student.fullName} · {student.studentId}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
            <Button
              disabled={!lessonId || !studentId || add.isPending}
              onClick={() =>
                add.mutate({ lessonId: Number(lessonId), studentId })
              }
            >
              {add.isPending && (
                <Loader2 className="ml-2 h-4 w-4 animate-spin" />
              )}
              ربط الطالب بالحصة
            </Button>
          </CardContent>
        </Card>
      </main>
    </DashboardLayout>
  );
}
