import { useAuth } from "@/_core/hooks/useAuth";
import { useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  Building2,
  FilePlus2,
  LogIn,
  ScanLine,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";

export default function Home() {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();
  const permissions = trpc.auth.permissions.useQuery(undefined, {
    enabled: Boolean(user),
  });
  const permissionList = permissions.data?.permissions ?? [];
  const canManageEmployees =
    user?.role === "admin" ||
    user?.role === "platform_owner" ||
    permissionList.includes("MANAGE_PERMISSIONS");
  const canScan =
    user?.role === "admin" ||
    user?.role === "platform_owner" ||
    permissionList.includes("SCAN_STUDENTS");
  const canCreateStudent =
    user?.role === "admin" ||
    user?.role === "platform_owner" ||
    permissionList.includes("CREATE_STUDENT");
  const canViewStudents =
    user?.role === "admin" ||
    user?.role === "platform_owner" ||
    permissionList.includes("VIEW_STUDENTS");
  const scannerOnly =
    !loading &&
    !permissions.isLoading &&
    user?.role !== "admin" &&
    permissionList.length === 1 &&
    permissionList[0] === "SCAN_STUDENTS";
  useEffect(() => {
    if (scannerOnly) window.location.replace("/scanner");
  }, [scannerOnly]);
  if (loading)
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        جاري تحميل Edu Hub...
      </div>
    );
  if (!user)
    return (
      <div
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top_right,_hsl(var(--primary)/.18),_transparent_42%),linear-gradient(135deg,#f8fafc,#eef2ff)] p-6"
      >
        <Card className="w-full max-w-lg border-primary/20 shadow-2xl">
          <CardContent className="space-y-7 p-8 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-2xl font-bold text-primary-foreground">
              EH
            </div>
            <div>
              <p className="font-semibold text-primary">Edu Hub</p>
              <h1 className="mt-2 text-3xl font-bold">نظام إدارة السنتر</h1>
              <p className="mt-3 leading-7 text-muted-foreground">
                منصة آمنة لإدارة الطلاب والحصص والحضور والفروع وفريق العمل.
              </p>
            </div>
            <div className="space-y-3">
              <Button
                size="lg"
                className="w-full"
                onClick={() => setLocation("/login")}
              >
                <LogIn className="ml-2 h-5 w-5" />
                دخول الموظفين
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              جميع المستخدمين يدخلون باسم المستخدم وكلمة المرور حسب الدور
              والصلاحيات الممنوحة لهم.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  if (scannerOnly)
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        جارٍ فتح الماسح...
      </div>
    );
  return (
    <div
      dir="rtl"
      className="edu-page min-h-screen bg-[radial-gradient(circle_at_top_right,_hsl(var(--primary)/.12),_transparent_38%),linear-gradient(135deg,#f8fafc,#eef2ff)] p-4 sm:p-6"
    >
      <div className="mx-auto max-w-6xl space-y-6 sm:space-y-8">
        <header className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-primary">Edu Hub</p>
            <h1 className="edu-page-title mt-2 font-bold">
              مرحبًا، {user.name || "بك"}
            </h1>
            <p className="mt-2 text-muted-foreground">
              اختر الإجراء الذي تريد تنفيذه اليوم.
            </p>
          </div>
          <Link href="/dashboard" className="w-full sm:w-auto">
            <Button className="w-full sm:w-auto">
              فتح لوحة التحكم <ArrowLeft className="mr-2 h-4 w-4" />
            </Button>
          </Link>
        </header>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {canScan && (
            <HomeCard
              href="/scanner"
              icon={ScanLine}
              title="ماسح الطلاب"
              text="البحث السريع عن ملف الطالب عبر QR أو Barcode."
            />
          )}{" "}
          {canCreateStudent && (
            <HomeCard
              href="/students/new"
              icon={FilePlus2}
              title="تسجيل طالب"
              text="إنشاء ملف طالب جديد مع المسار الأكاديمي."
            />
          )}{" "}
          {canViewStudents && (
            <HomeCard
              href="/students"
              icon={Users}
              title="إدارة الطلاب"
              text="البحث واستعراض وتحديث السجلات."
            />
          )}
          {canManageEmployees && (
            <HomeCard
              href="/employees"
              icon={UserCog}
              title="الموظفون"
              text="إدارة الحسابات والأدوار والصلاحيات."
            />
          )}{" "}
          {user?.role === "platform_owner" && (
            <HomeCard
              href="/setup"
              icon={Building2}
              title="بدء إعداد السنتر"
              text="أنشئ المؤسسة الأولى ثم الفروع والقاعات من قاعدة بيانات فارغة."
            />
          )}{" "}
          {(user?.role === "admin" || user?.role === "platform_owner") && (
            <HomeCard
              href="/audit-logs"
              icon={ShieldCheck}
              title="الأمان والسجل"
              text="مراجعة سجل العمليات الإدارية."
            />
          )}
        </div>
      </div>
    </div>
  );
}
function HomeCard({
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
    <Link href={href} className="group">
      <Card className="h-full border-primary/10 shadow-sm transition hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl">
        <CardContent className="space-y-4 p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Icon className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm leading-6 text-muted-foreground">{text}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
