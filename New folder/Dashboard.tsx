import { Link } from "wouter";
import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  FilePlus2,
  History,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";

const colors = {
  present: "#16a34a",
  late: "#f59e0b",
  absent: "#dc2626",
  excused: "#64748b",
};
const cairoToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(
    new Date()
  );
const cairoTime = () =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
const lessonState = (
  lesson: { startTime: string; endTime: string },
  isToday: boolean
) => {
  if (!isToday) return "scheduled" as const;
  const now = cairoTime();
  if (now < lesson.startTime) return "upcoming" as const;
  if (now >= lesson.endTime) return "completed" as const;
  return "current" as const;
};
const lessonStateLabel = {
  current: "جارية الآن",
  upcoming: "قادمة",
  completed: "منتهية",
  scheduled: "مجدولة",
} as const;
const lessonStateClass = {
  current: "bg-emerald-500/10 text-emerald-700",
  upcoming: "bg-sky-500/10 text-sky-700",
  completed: "bg-slate-500/10 text-slate-600",
  scheduled: "bg-primary/10 text-primary",
} as const;

export default function Dashboard() {
  const { user } = useAuth();
  const permissionQuery = trpc.auth.permissions.useQuery(undefined, {
    enabled: Boolean(user),
  });
  const permissions = permissionQuery.data?.permissions ?? [];
  const elevated = user?.role === "admin" || user?.role === "platform_owner";
  const employeeRole = permissionQuery.data?.role;
  const canViewStudents = elevated || permissions.includes("VIEW_STUDENTS");
  const canViewEmployees = elevated || permissions.includes("VIEW_EMPLOYEES");
  const canViewAttendance = elevated || permissions.includes("VIEW_ATTENDANCE");
  const canCreateAttendance =
    elevated || permissions.includes("CREATE_ATTENDANCE");
  const canViewReports =
    elevated || permissions.includes("VIEW_ATTENDANCE_REPORTS");
  const canViewLessons =
    elevated ||
    permissions.includes("VIEW_LESSONS") ||
    permissions.includes("EDIT_LESSONS");
  const [selectedDate, setSelectedDate] = useState(cairoToday);
  const todayLessons = trpc.education.lessons.list.useQuery(
    { date: selectedDate },
    { enabled: canViewLessons }
  );
  const students = trpc.management.students.list.useQuery(
    { search: "", limit: 100, offset: 0 },
    { enabled: canViewStudents }
  );
  const employees = trpc.management.employees.list.useQuery(undefined, {
    enabled: canViewEmployees,
    retry: false,
  });
  const stats = trpc.management.attendance.stats.useQuery(
    { date: selectedDate },
    { enabled: canViewReports, refetchInterval: canViewReports ? 5000 : false }
  );
  const breakdowns = trpc.management.attendance.breakdowns.useQuery(
    { date: selectedDate },
    { enabled: canViewReports, refetchInterval: canViewReports ? 5000 : false }
  );
  const activeStudents =
    students.data?.filter(student => student.registrationStatus === "active")
      .length ?? 0;
  const chartData = stats.data
    ? [
        { name: "حاضر", value: stats.data.present, fill: colors.present },
        { name: "متأخر", value: stats.data.late, fill: colors.late },
        { name: "غائب", value: stats.data.absent, fill: colors.absent },
        { name: "بعذر", value: stats.data.excused, fill: colors.excused },
      ]
    : [];
  const teacherData =
    breakdowns.data?.byTeacher?.map(row => ({
      name: row.name || "غير محدد",
      حضور: Number(row.present),
      إجمالي: Number(row.total),
    })) ?? [];
  const courseData =
    breakdowns.data?.byCourse?.map(row => ({
      name: row.name || "غير محدد",
      حضور: Number(row.present),
      إجمالي: Number(row.total),
    })) ?? [];

  return (
    <DashboardLayout>
      <div
        dir="rtl"
        className="edu-page mx-auto max-w-7xl space-y-5 sm:space-y-7"
      >
        <section className="overflow-hidden rounded-3xl bg-gradient-to-l from-slate-950 via-slate-900 to-primary/80 p-4 text-white shadow-xl sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-cyan-200">
                Edu Hub / لوحة التحكم
              </p>
              <h1 className="edu-page-title mt-2 font-bold">
                مركز قيادة الحضور
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-200">
                تابع حضور وغياب الطلاب بصريًا، وقارن أداء المدرسين والمواد من
                شاشة واحدة.
              </p>
            </div>
            <BarChart3 className="h-12 w-12 text-cyan-200" />
          </div>
        </section>
        <Card className="border-primary/15">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">تاريخ التحليل</p>
              <p className="text-sm text-muted-foreground">
                تُقرأ المؤشرات من سجلات الحضور الحقيقية لهذا اليوم.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                aria-label="تاريخ التحليل"
                type="date"
                value={selectedDate}
                onChange={event => setSelectedDate(event.target.value)}
                className="h-10 rounded-xl border bg-background px-3 text-sm"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedDate(cairoToday())}
              >
                اليوم
              </Button>
            </div>
          </CardContent>
        </Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {canViewStudents && (
            <Metric
              icon={Users}
              label="إجمالي الطلاب"
              value={stats.data?.totalStudents ?? students.data?.length ?? 0}
            />
          )}
          {canViewStudents && (
            <Metric
              icon={ShieldCheck}
              label="طلاب نشطون"
              value={stats.data?.activeStudents ?? activeStudents}
            />
          )}
          {canViewLessons && (
            <Metric
              icon={ClipboardCheck}
              label="حصص اليوم"
              value={stats.data?.todayLessons ?? "—"}
            />
          )}
          {canViewReports && (
            <Metric
              icon={Activity}
              label="نسبة الحضور"
              value={stats.data ? `${stats.data.attendancePercentage}%` : "—"}
            />
          )}
        </div>
        {canViewLessons && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-primary" />
                {selectedDate === cairoToday()
                  ? "حصص اليوم"
                  : "حصص التاريخ المحدد"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {todayLessons.isLoading ? (
                <p className="text-sm text-muted-foreground">
                  جارٍ تحميل الحصص...
                </p>
              ) : todayLessons.isError ? (
                <p className="text-sm text-destructive">
                  تعذر تحميل الحصص. حاول تحديث الصفحة أو راجع صلاحية عرض الحصص.
                </p>
              ) : todayLessons.data?.length ? (
                todayLessons.data.map(({ lesson, teacher, course }) => {
                  const state = lessonState(
                    lesson,
                    selectedDate === cairoToday()
                  );
                  return (
                    <div
                      key={lesson.id}
                      className="flex flex-col gap-2 rounded-2xl border p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-semibold">{course.name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {lesson.educationalStage} · {lesson.grade} ·{" "}
                          {teacher.fullName}
                        </p>
                        <p
                          className="mt-1 text-xs text-muted-foreground"
                          dir="ltr"
                        >
                          {lesson.startTime} — {lesson.endTime}
                        </p>
                      </div>
                      <span
                        className={`w-fit rounded-full px-2.5 py-1 text-xs font-medium ${lessonStateClass[state]}`}
                      >
                        {lessonStateLabel[state]}
                      </span>
                    </div>
                  );
                })
              ) : (
                <EmptyState text="لا توجد حصص مجدولة لهذا التاريخ." />
              )}
            </CardContent>
          </Card>
        )}
        {canViewReports && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Metric
                icon={ClipboardCheck}
                label="حاضر"
                value={stats.data?.present ?? "—"}
                tone="green"
              />
              <Metric
                icon={Activity}
                label="متأخر"
                value={stats.data?.late ?? "—"}
                tone="amber"
              />
              <Metric
                icon={Users}
                label="غائب"
                value={stats.data?.absent ?? "—"}
                tone="red"
              />
              <Metric
                icon={ShieldCheck}
                label="بعذر"
                value={stats.data?.excused ?? "—"}
              />
              <Metric
                icon={Activity}
                label="محاولات مرفوضة"
                value={stats.data?.rejectedAttempts ?? "—"}
              />
            </div>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <Card>
                <CardHeader>
                  <CardTitle>توزيع حالات الحضور</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  {chartData.some(item => item.value > 0) ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="48%"
                          innerRadius={58}
                          outerRadius={92}
                          paddingAngle={3}
                        >
                          {chartData.map(item => (
                            <Cell key={item.name} fill={item.fill} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={value => [`${value} طالب`, "العدد"]}
                        />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState text="لا توجد سجلات حضور لهذا التاريخ." />
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>حضور مقابل إجمالي المسجلين حسب المدرس</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  {teacherData.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={teacherData}
                        margin={{ top: 8, right: 8, left: -12, bottom: 8 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Legend />
                        <Bar
                          dataKey="حضور"
                          fill={colors.present}
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="إجمالي"
                          fill="#cbd5e1"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState text="ستظهر المقارنة بعد تسجيل حضور مرتبط بمدرس." />
                  )}
                </CardContent>
              </Card>
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <BreakdownCard title="الحضور حسب المادة" data={courseData} />
              <Card>
                <CardHeader>
                  <CardTitle>أكثر الطلاب غيابًا بشكل متتالٍ</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {breakdowns.data?.consecutiveAbsences?.length ? (
                    breakdowns.data.consecutiveAbsences.slice(0, 6).map(row => (
                      <div
                        key={row.studentId}
                        className="flex items-center justify-between rounded-xl bg-red-50 p-3"
                      >
                        <span className="font-medium">{row.studentName}</span>
                        <span className="text-sm font-semibold text-red-700">
                          {row.streak} أيام
                        </span>
                      </div>
                    ))
                  ) : (
                    <EmptyState text="لا توجد سلاسل غياب متتالية مسجلة." />
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)]">
          <Card>
            <CardHeader>
              <CardTitle>إجراءات سريعة</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 p-4 pt-0 sm:grid-cols-2 sm:p-6 sm:pt-0">
              {canCreateAttendance && (
                <QuickLink
                  href="/attendance"
                  icon={ClipboardCheck}
                  title="تسجيل الحضور"
                  text="تسجيل حضور الطالب عبر Student ID أو QR."
                />
              )}
              {canViewAttendance && (
                <QuickLink
                  href="/attendance/history"
                  icon={History}
                  title="سجل الحضور"
                  text="البحث في سجلات الحضور وتصفية النتائج."
                />
              )}
              {canViewStudents && (
                <QuickLink
                  href="/students"
                  icon={Users}
                  title="إدارة الطلاب"
                  text="بحث واستعراض جميع سجلات الطلاب."
                />
              )}
              {(elevated || permissions.includes("MANAGE_PERMISSIONS")) && (
                <QuickLink
                  href="/employees"
                  icon={UserCog}
                  title="الموظفون والصلاحيات"
                  text="إدارة الحسابات والأدوار والصلاحيات."
                />
              )}
              {(elevated || permissions.includes("CREATE_STUDENT")) && (
                <QuickLink
                  href="/students/new"
                  icon={FilePlus2}
                  title="تسجيل طالب جديد"
                  text="إضافة بيانات الطالب والمسار الأكاديمي."
                />
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>آخر الطلاب المسجلين</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {students.data
                ?.slice(-5)
                .reverse()
                .map(student => (
                  <div
                    key={student.studentId}
                    className="flex items-center justify-between rounded-xl bg-muted/50 p-3"
                  >
                    <div>
                      <p className="font-medium">{student.fullName}</p>
                      <p className="mt-1 text-xs" dir="ltr">
                        {student.studentId}
                      </p>
                    </div>
                    <span className="text-xs text-emerald-700">
                      {student.educationalStage || "—"}
                    </span>
                  </div>
                ))}
              {!students.data?.length && (
                <EmptyState text="لا توجد سجلات بعد." />
              )}
              <Link href="/students">
                <Button variant="outline" className="w-full">
                  عرض كل الطلاب <ArrowLeft className="mr-2 h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: string | number;
  tone?: "green" | "amber" | "red";
}) {
  const toneClass =
    tone === "green"
      ? "bg-emerald-100 text-emerald-700"
      : tone === "amber"
        ? "bg-amber-100 text-amber-700"
        : tone === "red"
          ? "bg-red-100 text-red-700"
          : "bg-primary/10 text-primary";
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className={`shrink-0 rounded-2xl p-3 ${toneClass}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-bold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}
function BreakdownCard({
  title,
  data,
}: {
  title: string;
  data: { name: string; حضور: number; إجمالي: number }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="h-72">
        {data.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 8, left: -12, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="حضور" fill={colors.present} radius={[6, 6, 0, 0]} />
              <Bar dataKey="إجمالي" fill="#94a3b8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState text="لا توجد بيانات مواد لهذا التاريخ." />
        )}
      </CardContent>
    </Card>
  );
}
function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
function QuickLink({
  href,
  icon: Icon,
  title,
  text,
}: {
  href: string;
  icon: typeof Users;
  title: string;
  text: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary/[0.03]"
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <span className="font-semibold">{title}</span>
      </div>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
    </Link>
  );
}
