import { useState } from "react";
import {
  Archive,
  Check,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { canLoadPlatformData } from "../../../shared/platformAccess";

const visibilityLabels = {
  platform_owner: "مالك المنصة فقط",
  super_admin: "المسؤول الأعلى",
  general_admin: "المدير العام",
  selected_employees: "موظفون محددون",
  selected_organizations: "مؤسسات محددة",
  everyone_permissions: "كل من يملك الصلاحية",
} as const;
type Visibility = keyof typeof visibilityLabels;

const sensitiveFeatureKeys = new Set([
  "platform_billing",
  "platform_structure",
  "platform_owner",
  "subscriptions",
  "employees",
  "audit_logs",
  "attendance_register",
  "student_registration",
]);

export default function PlatformOwner() {
  const { user, loading } = useAuth({
    redirectOnUnauthenticated: true,
    redirectPath: "/login",
  });
  const canLoadPlatform = canLoadPlatformData(user, loading);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const changePassword = trpc.auth.changePlatformOwnerPassword.useMutation({
    onSuccess: () => {
      toast.success("تم تغيير كلمة مرور مالك المنصة بنجاح");
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    },
    onError: error => toast.error(error.message),
  });
  const list = trpc.platform.features.list.useQuery(undefined, {
    enabled: canLoadPlatform,
  });
  const health = trpc.platform.system.health.useQuery(undefined, {
    enabled: canLoadPlatform,
    refetchInterval: 30000,
  });
  const jobs = trpc.platform.system.jobs.useQuery(undefined, {
    enabled: canLoadPlatform,
    refetchInterval: 60000,
  });
  const modules = trpc.platform.modules.list.useQuery(undefined, {
    enabled: canLoadPlatform,
  });
  const [moduleForm, setModuleForm] = useState({
    moduleKey: "",
    name: "",
    description: "",
  });
  const createModule = trpc.platform.modules.create.useMutation({
    onSuccess: () => {
      toast.success("تم إنشاء الوحدة");
      setModuleForm({ moduleKey: "", name: "", description: "" });
      void modules.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const updateModule = trpc.platform.modules.update.useMutation({
    onSuccess: () => {
      toast.success("تم تحديث الوحدة");
      void modules.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const create = trpc.platform.features.create.useMutation({
    onSuccess: () => {
      toast.success("تم إنشاء الخاصية وهي مخفية افتراضيًا");
      setForm({
        featureKey: "",
        name: "",
        description: "",
        visibility: "platform_owner",
        enabled: false,
      });
      void list.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const [pendingDisable, setPendingDisable] = useState<{
    id: number;
    name: string;
    featureKey: string;
  } | null>(null);
  const [disableAccountPassword, setDisableAccountPassword] = useState("");
  const hasDisableAccountPassword = disableAccountPassword.length > 0;
  const update = trpc.platform.features.update.useMutation({
    onSuccess: (_feature, variables) => {
      if (variables.enabled === true) {
        toast.success("تم تفعيل الخاصية بنجاح");
      } else if (variables.enabled === false) {
        toast.success("تم تعطيل الخاصية بنجاح");
      } else {
        toast.success("تم تحديث إعدادات الخاصية بنجاح");
      }
      if (variables.enabled === false && pendingDisable?.id === variables.id) {
        setPendingDisable(null);
        setDisableAccountPassword("");
      }
      void list.refetch();
    },
    onError: (error, variables) => {
      const action =
        variables.enabled === true
          ? "تفعيل الخاصية"
          : variables.enabled === false
            ? "تعطيل الخاصية"
            : "تحديث الخاصية";
      toast.error(`تعذر ${action}: ${error.message}`);
    },
  });
  const requestFeatureToggle = (feature: {
    id: number;
    name: string;
    featureKey: string;
    enabled: boolean;
  }) => {
    if (feature.enabled && sensitiveFeatureKeys.has(feature.featureKey)) {
      setPendingDisable({
        id: feature.id,
        name: feature.name,
        featureKey: feature.featureKey,
      });
      setDisableAccountPassword("");
      return;
    }
    update.mutate({ id: feature.id, enabled: !feature.enabled });
  };
  const confirmSensitiveDisable = () => {
    if (!pendingDisable || update.isPending) return;
    if (!hasDisableAccountPassword) {
      toast.error("أدخل كلمة مرور الحساب للمتابعة");
      return;
    }
    update.mutate({
      id: pendingDisable.id,
      enabled: false,
      confirmationPassword: disableAccountPassword,
    });
  };
  const archive = trpc.platform.features.archive.useMutation({
    onSuccess: () => {
      toast.success("تمت أرشفة الخاصية");
      void list.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const [form, setForm] = useState<{
    featureKey: string;
    name: string;
    description: string;
    visibility: Visibility;
    enabled: boolean;
  }>({
    featureKey: "",
    name: "",
    description: "",
    visibility: "platform_owner",
    enabled: false,
  });
  return (
    <DashboardLayout>
      <main dir="rtl" className="edu-page mx-auto max-w-7xl space-y-5">
        <header>
          <p className="text-sm font-semibold text-primary">
            Edu Hub / إدارة المنصة
          </p>
          <h1 className="edu-page-title mt-1 font-bold">لوحة مالك المنصة</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            إدارة الخصائص الداخلية مع عزل افتراضي كامل عن المؤسسات والمستخدمين
            الآخرين.
          </p>
        </header>
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle>وحدات المنصة</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-3 sm:grid-cols-3"
              onSubmit={event => {
                event.preventDefault();
                createModule.mutate({ ...moduleForm, enabled: false });
              }}
            >
              <Input
                dir="ltr"
                required
                pattern="[a-z][a-z0-9_.-]*"
                placeholder="module_key"
                value={moduleForm.moduleKey}
                onChange={event =>
                  setModuleForm({
                    ...moduleForm,
                    moduleKey: event.target.value,
                  })
                }
              />
              <Input
                required
                placeholder="اسم الوحدة"
                value={moduleForm.name}
                onChange={event =>
                  setModuleForm({ ...moduleForm, name: event.target.value })
                }
              />
              <Button type="submit" disabled={createModule.isPending}>
                إضافة وحدة
              </Button>
            </form>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {modules.data?.map(module => (
                <div
                  key={module.id}
                  className="flex items-center justify-between rounded-xl border p-3"
                >
                  <div>
                    <p className="font-semibold">{module.name}</p>
                    <p
                      dir="ltr"
                      className="font-mono text-xs text-muted-foreground"
                    >
                      {module.moduleKey}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      updateModule.mutate({
                        id: module.id,
                        enabled: !module.enabled,
                      })
                    }
                  >
                    {module.enabled ? "تعطيل" : "تفعيل"}
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle>حالة المنصة</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span
                className={`rounded-full px-3 py-1 ${health.data?.database === "healthy" ? "bg-emerald-500/10 text-emerald-700" : "bg-amber-500/10 text-amber-700"}`}
              >
                {health.data?.database === "healthy"
                  ? "قاعدة البيانات سليمة"
                  : "تحتاج مراجعة"}
              </span>
              <span className="text-muted-foreground">
                زمن الاستجابة: {health.data?.latencyMs ?? "—"} مللي ثانية
              </span>
            </div>
          </CardContent>
        </Card>
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle>المهام المجدولة</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {jobs.data?.jobs?.map(job => (
                <div
                  key={job.taskUid}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm"
                >
                  <span>{job.description || job.name}</span>
                  <span
                    className={
                      job.isEnable
                        ? "text-emerald-700"
                        : "text-muted-foreground"
                    }
                  >
                    {job.isEnable ? "مفعلة" : "متوقفة"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {job.lastExecutedAt
                      ? `آخر تشغيل: ${job.lastExecutedAt}`
                      : "لم تعمل بعد"}
                  </span>
                </div>
              ))}
              {jobs.isError && (
                <p className="text-sm text-amber-700">
                  تعذر قراءة حالة المهام المجدولة حاليًا.
                </p>
              )}
              {!jobs.isError && !jobs.data?.jobs?.length && (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  لا توجد مهام مجدولة مسجلة.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              أمان الحساب
            </CardTitle>
            <p className="text-sm leading-6 text-muted-foreground">
              غيّر كلمة مرور مالك المنصة من داخل النظام. سيتم التحقق من كلمة
              المرور الحالية وتدوير جلسة الدخول بعد الحفظ.
            </p>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={event => {
                event.preventDefault();
                if (passwordForm.newPassword !== passwordForm.confirmPassword) {
                  toast.error("تأكيد كلمة المرور غير مطابق");
                  return;
                }
                changePassword.mutate({
                  currentPassword: passwordForm.currentPassword,
                  newPassword: passwordForm.newPassword,
                });
              }}
            >
              <label className="space-y-2 text-sm font-medium sm:col-span-2">
                كلمة المرور الحالية
                <Input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={passwordForm.currentPassword}
                  onChange={event =>
                    setPasswordForm(current => ({
                      ...current,
                      currentPassword: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="space-y-2 text-sm font-medium">
                كلمة المرور الجديدة
                <Input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={passwordForm.newPassword}
                  onChange={event =>
                    setPasswordForm(current => ({
                      ...current,
                      newPassword: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="space-y-2 text-sm font-medium">
                تأكيد كلمة المرور الجديدة
                <Input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={passwordForm.confirmPassword}
                  onChange={event =>
                    setPasswordForm(current => ({
                      ...current,
                      confirmPassword: event.target.value,
                    }))
                  }
                />
              </label>
              <p className="text-xs leading-5 text-muted-foreground sm:col-span-2">
                يجب أن تحتوي كلمة المرور على 8 أحرف على الأقل، مع حرف كبير وحرف
                صغير ورقم ورمز خاص.
              </p>
              <Button
                type="submit"
                className="w-full sm:w-fit"
                disabled={changePassword.isPending}
              >
                {changePassword.isPending ? (
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="ml-2 h-4 w-4" />
                )}
                {changePassword.isPending
                  ? "جارٍ تحديث كلمة المرور..."
                  : "حفظ كلمة المرور الجديدة"}
              </Button>
            </form>
          </CardContent>
        </Card>
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle>النسخ الاحتياطي والاستعادة</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              هذه البيئة لا تعرض حالة نسخ احتياطي أو استعادة على أنها مكتملة.
              يلزم ربط مزود تخزين وسياسة احتفاظ قبل تفعيل هذه العمليات.
            </p>
            <span className="mt-3 inline-flex rounded-full bg-amber-500/10 px-3 py-1 text-sm text-amber-700">
              غير مكوّن
            </span>
          </CardContent>
        </Card>
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              إنشاء خاصية منصة
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
              onSubmit={event => {
                event.preventDefault();
                create.mutate(form);
              }}
            >
              <div className="space-y-2">
                <Label>المفتاح البرمجي</Label>
                <Input
                  dir="ltr"
                  required
                  pattern="[a-z][a-z0-9_.-]*"
                  value={form.featureKey}
                  onChange={event =>
                    setForm(current => ({
                      ...current,
                      featureKey: event.target.value,
                    }))
                  }
                  placeholder="advanced_reports"
                />
              </div>
              <div className="space-y-2">
                <Label>اسم الخاصية</Label>
                <Input
                  required
                  value={form.name}
                  onChange={event =>
                    setForm(current => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>الوصف</Label>
                <Textarea
                  value={form.description}
                  onChange={event =>
                    setForm(current => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>مستوى الظهور</Label>
                <select
                  className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                  value={form.visibility}
                  onChange={event =>
                    setForm(current => ({
                      ...current,
                      visibility: event.target.value as Visibility,
                    }))
                  }
                >
                  {Object.entries(visibilityLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 self-end text-sm">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={event =>
                    setForm(current => ({
                      ...current,
                      enabled: event.target.checked,
                    }))
                  }
                />
                تفعيل الخاصية الآن
              </label>
              <Button
                type="submit"
                className="w-full sm:w-fit"
                disabled={create.isPending}
              >
                {create.isPending ? (
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="ml-2 h-4 w-4" />
                )}
                إنشاء خاصية
              </Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>خصائص المنصة الحالية</CardTitle>
            <p className="mt-2 text-sm text-muted-foreground">
              تظهر هذه القائمة كاملة لمالك المنصة. استخدم مستوى الظهور لتحديد من
              يرى الخاصية، واستخدم التفعيل لتحديد ما إذا كانت الخدمة متاحة
              فعليًا.
            </p>
          </CardHeader>
          <CardContent>
            {list.isLoading ? (
              <Loader2 className="mx-auto h-7 w-7 animate-spin" />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {list.data?.map(feature => (
                  <article key={feature.id} className="rounded-2xl border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-semibold">{feature.name}</h2>
                        <p
                          className="mt-1 font-mono text-xs text-muted-foreground"
                          dir="ltr"
                        >
                          {feature.featureKey}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs ${feature.enabled ? "bg-emerald-500/10 text-emerald-700" : "bg-muted text-muted-foreground"}`}
                      >
                        {feature.enabled ? "مفعلة" : "معطلة"}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {feature.description || "بدون وصف"}
                    </p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
                      <p className="text-xs text-primary">
                        الظهور الحالي:{" "}
                        {visibilityLabels[feature.visibility as Visibility]}
                      </p>
                      <select
                        aria-label={`تغيير ظهور ${feature.name}`}
                        className="h-9 rounded-xl border bg-background px-2 text-xs"
                        value={feature.visibility}
                        disabled={update.isPending}
                        onChange={event =>
                          update.mutate({
                            id: feature.id,
                            visibility: event.target.value as Visibility,
                          })
                        }
                      >
                        {Object.entries(visibilityLabels).map(
                          ([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant={feature.enabled ? "outline" : "default"}
                        disabled={update.isPending}
                        onClick={() => requestFeatureToggle(feature)}
                      >
                        {feature.enabled ? (
                          <X className="ml-1 h-4 w-4" />
                        ) : (
                          <Check className="ml-1 h-4 w-4" />
                        )}
                        {feature.enabled ? "تعطيل" : "تفعيل"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => archive.mutate({ id: feature.id })}
                      >
                        <Archive className="ml-1 h-4 w-4" />
                        أرشفة
                      </Button>
                    </div>
                  </article>
                ))}
                {!list.data?.length && (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    لا توجد خصائص منصة محفوظة.
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
      <AlertDialog
        open={Boolean(pendingDisable)}
        onOpenChange={open => {
          if (!open && !update.isPending) {
            setPendingDisable(null);
            setDisableAccountPassword("");
          }
        }}
      >
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد تعطيل خاصية حساسة</AlertDialogTitle>
            <AlertDialogDescription>
              أنت على وشك تعطيل خاصية «{pendingDisable?.name}». قد يؤدي ذلك إلى
              إيقاف الخدمة وإخفائها عن المؤسسات والمستخدمين المسموح لهم. هل تريد
              المتابعة؟
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800">
            المفتاح:{" "}
            <span dir="ltr" className="font-mono">
              {pendingDisable?.featureKey}
            </span>
          </div>
          <div className="space-y-2">
            <Label htmlFor="disable-account-password">
              أدخل كلمة مرور الحساب للتأكيد
            </Label>
            <Input
              id="disable-account-password"
              type="password"
              value={disableAccountPassword}
              onChange={event => setDisableAccountPassword(event.target.value)}
              placeholder="كلمة مرور الحساب"
              autoComplete="current-password"
              disabled={update.isPending}
            />
            <p className="text-xs text-muted-foreground">
              يتحقق الخادم من كلمة المرور دون حفظها أو تسجيلها، ولن يتم تنفيذ
              التعطيل قبل نجاح التحقق.
            </p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={update.isPending}>
              إلغاء
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={event => {
                event.preventDefault();
                confirmSensitiveDisable();
              }}
              disabled={update.isPending || !hasDisableAccountPassword}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {update.isPending ? (
                <>
                  <Loader2
                    className="ml-2 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  جارٍ التعطيل...
                </>
              ) : (
                "نعم، تعطيل الخاصية"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
