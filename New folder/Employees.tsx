import { useState } from "react";
import { toast } from "sonner";
import {
  UserCog,
  Plus,
  ShieldCheck,
  Loader2,
  Trash2,
  ScanLine,
  History,
  Monitor,
  ShieldOff,
  KeyRound,
  RefreshCw,
  UnlockKeyhole,
  Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import {
  DEFAULT_ATTENDANCE_PERMISSIONS,
  DEFAULT_GENERAL_ADMIN_PERMISSIONS,
  DEFAULT_MANAGER_PERMISSIONS,
  DEFAULT_MASTER_ADMIN_PERMISSIONS,
  DEFAULT_REPORTS_PERMISSIONS,
  DEFAULT_SCANNER_PERMISSIONS,
  DEFAULT_STUDENT_PERMISSIONS,
  DEFAULT_STAFF_PERMISSIONS,
  DEFAULT_TEACHER_PERMISSIONS,
  PERMISSIONS,
  type Permission,
} from "../../../shared/eduHub";
import {
  isValidEgyptianPhone,
  isValidStudentFullName,
  isValidEmployeeUsername,
  normalizeEmployeeUsername,
  normalizeEgyptianPhone,
  normalizeEmail,
  EMPLOYEE_PASSWORD_ERROR,
  isValidEmployeePassword,
} from "../../../shared/validation";

const emptyForm = {
  name: "",
  username: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  role: "staff" as
    | "scanner"
    | "attendance"
    | "reports"
    | "staff"
    | "manager"
    | "teacher"
    | "student"
    | "general_admin"
    | "admin"
    | "master_admin",
  status: "active" as
    | "active"
    | "inactive"
    | "disabled"
    | "suspended"
    | "locked",
  branchIds: [] as number[],
};
const statusLabels = {
  active: "نشط",
  inactive: "غير نشط",
  disabled: "معطّل",
  suspended: "موقوف",
  locked: "مغلق مؤقتًا",
} as const;
function formatEmployeeDate(value: Date | string | null | undefined) {
  return value
    ? new Intl.DateTimeFormat("ar-EG", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "لم يسجل بعد";
}

const roleLabels = {
  scanner: "موظف مسح",
  attendance: "موظف تسجيل حضور",
  reports: "موظف تقارير",
  staff: "موظف",
  manager: "مدير",
  teacher: "مدرس",
  student: "طالب",
  general_admin: "مدير عام",
  admin: "مسؤول النظام",
  master_admin: "المسؤول الأعلى",
} as const;
const permissionLabels: Record<Permission, string> = {
  VIEW_STUDENTS: "عرض الطلاب",
  SCAN_STUDENTS: "مسح QR / Barcode",
  VIEW_SCAN: "عرض لوحة المسح",
  USE_SCAN: "استخدام الماسح",
  MANAGE_SCAN: "إدارة إعدادات المسح",
  START_ATTENDANCE: "فتح جلسة الحضور",
  END_ATTENDANCE: "إغلاق جلسة الحضور",
  VIEW_ATTENDANCE_SESSIONS: "عرض جلسات الحضور",
  CENTER_ENTRY: "تسجيل دخول المركز",
  CENTER_EXIT: "تسجيل خروج المركز",
  VIEW_CENTER_ENTRIES: "عرض دخول وخروج المركز",
  VIEW_SCAN_LOGS: "عرض سجلات المسح",
  MANAGE_STUDENT_QR: "إدارة QR الطلاب",
  MANAGE_ATTENDANCE_NOTIFICATIONS: "إدارة تنبيهات الحضور",
  CREATE_STUDENT: "إنشاء طالب",
  EDIT_STUDENT: "تعديل الطلاب",
  DELETE_STUDENT: "حذف الطلاب",
  VIEW_STUDENT_DETAILS: "عرض تفاصيل الطالب",
  CREATE_REGISTRATION: "تسجيل طالب",
  EDIT_REGISTRATION: "تعديل التسجيلات",
  APPROVE_REGISTRATION: "اعتماد التسجيلات",
  REJECT_REGISTRATION: "رفض التسجيلات",
  VIEW_DASHBOARD: "عرض لوحة التحكم",
  VIEW_STATISTICS: "عرض الإحصائيات",
  VIEW_REPORTS: "عرض التقارير",
  VIEW_EMPLOYEES: "عرض الموظفين",
  CREATE_EMPLOYEES: "إنشاء حسابات الموظفين",
  EDIT_EMPLOYEES: "تعديل حسابات الموظفين",
  DELETE_EMPLOYEES: "حذف حسابات الموظفين",
  MANAGE_PERMISSIONS: "إدارة الصلاحيات",
  SYSTEM_SETTINGS: "إعدادات النظام",
  DATABASE_SETTINGS: "إعدادات قاعدة البيانات",
  SECURITY_SETTINGS: "إعدادات الأمان",
  VIEW_ATTENDANCE: "عرض سجل الحضور",
  CREATE_ATTENDANCE: "تسجيل الحضور",
  VIEW_ATTENDANCE_REPORTS: "تقارير الحضور",
  DELETE_ATTENDANCE: "حذف سجلات الحضور",
  EDIT_ATTENDANCE: "تعديل سجلات الحضور",
  VIEW_TEACHERS: "عرض المدرسين",
  CREATE_TEACHERS: "إنشاء المدرسين",
  EDIT_TEACHERS: "تعديل المدرسين",
  DELETE_TEACHERS: "حذف المدرسين",
  VIEW_COURSES: "عرض المواد",
  MANAGE_COURSES: "إدارة المواد",
  VIEW_LESSONS: "عرض الحصص",
  CREATE_LESSONS: "إنشاء الحصص",
  EDIT_LESSONS: "تعديل الحصص",
  DELETE_LESSONS: "حذف الحصص",
  VIEW_QUOTAS: "عرض حصص المدرسين",
  MANAGE_QUOTAS: "إدارة حصص المدرسين",
  EXPORT_REPORTS: "تصدير التقارير",
  MANAGE_FEATURE_FLAGS: "إدارة خصائص المنصة",
  VIEW_OFFERS: "عرض العروض",
  MANAGE_OFFERS: "إدارة العروض",
  "offers.view": "العروض: عرض",
  "offers.create": "العروض: إنشاء",
  "offers.update": "العروض: تعديل",
  "offers.delete": "العروض: حذف",
  "offers.enable": "العروض: تفعيل",
  "offers.disable": "العروض: تعطيل",
  "offers.manage_pricing": "العروض: إدارة الأسعار",
  "offers.view_usage": "العروض: عرض الاستخدام",
  SYNC_OFFLINE_ATTENDANCE: "مزامنة الحضور غير المتصل",
  PLATFORM_MANAGE: "إدارة إعدادات المنصة",
  PLATFORM_FEATURES_VIEW: "عرض خصائص المنصة",
  PLATFORM_FEATURES_CREATE: "إنشاء خصائص المنصة",
  PLATFORM_FEATURES_UPDATE: "تعديل خصائص المنصة",
  PLATFORM_FEATURES_DELETE: "أرشفة خصائص المنصة",
  PLATFORM_MODULES_MANAGE: "إدارة وحدات المنصة",
  PLATFORM_SERVICES_MANAGE: "إدارة خدمات المنصة",
  PLATFORM_SETTINGS_MANAGE: "إدارة إعدادات المنصة المتقدمة",
  PLATFORM_INFRASTRUCTURE_VIEW: "عرض حالة البنية التحتية",
  PLATFORM_AUDIT_VIEW: "عرض تدقيق المنصة",
};

type EmployeeRole = keyof typeof roleLabels;
type EmployeeStatus = keyof typeof statusLabels;

export default function Employees() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [permissions, setPermissions] = useState<Permission[]>([
    ...DEFAULT_STAFF_PERMISSIONS,
  ]);
  const [editing, setEditing] = useState<{
    id: number;
    name: string;
    phone: string;
    role: EmployeeRole;
    status: EmployeeStatus;
    permissions: Permission[];
    branchIds: number[];
    password: string;
  } | null>(null);
  const [activityEmployeeId, setActivityEmployeeId] = useState<number | null>(
    null
  );
  const [temporaryPasswordNotice, setTemporaryPasswordNotice] = useState<{
    username: string;
    password: string;
  } | null>(null);
  const list = trpc.management.employees.list.useQuery();
  const loginHistory = trpc.management.employees.loginHistory.useQuery(
    { employeeId: activityEmployeeId || 0, limit: 30 },
    { enabled: Boolean(activityEmployeeId) }
  );
  const activeSessions = trpc.management.employees.activeSessions.useQuery(
    { employeeId: activityEmployeeId || 0 },
    { enabled: Boolean(activityEmployeeId) }
  );
  const branches = trpc.education.branches.list.useQuery(undefined, {
    enabled: open || Boolean(editing),
  });
  const create = trpc.management.employees.create.useMutation({
    onSuccess: payload => {
      toast.success("تم إنشاء حساب الموظف");
      if (payload?.temporaryPassword && payload.employee?.username)
        setTemporaryPasswordNotice({
          username: payload.employee.username,
          password: payload.temporaryPassword,
        });
      setOpen(false);
      setForm(emptyForm);
      setPermissions([...DEFAULT_STAFF_PERMISSIONS]);
      list.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const update = trpc.management.employees.update.useMutation({
    onSuccess: () => {
      toast.success("تم تحديث بيانات الموظف والصلاحيات");
      setEditing(null);
      list.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const remove = trpc.management.employees.remove.useMutation({
    onSuccess: () => {
      toast.success("تم حذف الحساب");
      list.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const revokeSessions = trpc.management.employees.revokeSessions.useMutation({
    onSuccess: () => {
      toast.success("تم إبطال الجلسات النشطة");
      activeSessions.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const resetPassword = trpc.management.employees.resetPassword.useMutation({
    onSuccess: payload => {
      toast.success("تمت إعادة تعيين كلمة المرور وإبطال الجلسات");
      setTemporaryPasswordNotice({
        username: payload.employee?.username || "الموظف",
        password: payload.temporaryPassword,
      });
      list.refetch();
      if (activityEmployeeId === payload.employee?.id) activeSessions.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const forcePasswordChange =
    trpc.management.employees.forcePasswordChange.useMutation({
      onSuccess: () => {
        toast.success("تم فرض تغيير كلمة المرور عند الدخول القادم");
        list.refetch();
      },
      onError: error => toast.error(error.message),
    });
  const unlock = trpc.management.employees.unlock.useMutation({
    onSuccess: () => {
      toast.success("تم فتح حساب الموظف");
      list.refetch();
    },
    onError: error => toast.error(error.message),
  });
  async function copyTemporaryPassword() {
    if (!temporaryPasswordNotice) return;
    try {
      await navigator.clipboard.writeText(temporaryPasswordNotice.password);
      toast.success("تم نسخ كلمة المرور المؤقتة");
    } catch {
      toast.error("تعذر النسخ تلقائيًا؛ انسخها يدويًا الآن");
    }
  }

  function resetEmployeePassword(id: number) {
    if (window.confirm("هل تريد إعادة تعيين كلمة مرور هذا الموظف؟"))
      resetPassword.mutate({ id });
  }

  function forceEmployeePasswordChange(id: number) {
    if (
      window.confirm(
        "هل تريد إجبار الموظف على تغيير كلمة المرور عند الدخول القادم؟"
      )
    )
      forcePasswordChange.mutate({ id });
  }

  function unlockEmployeeAccount(id: number) {
    if (window.confirm("هل تريد فتح حساب هذا الموظف وإلغاء القفل؟"))
      unlock.mutate({ id });
  }

  const permissionsForRole = (role: EmployeeRole): Permission[] =>
    role === "scanner"
      ? [...DEFAULT_SCANNER_PERMISSIONS]
      : role === "attendance"
        ? [...DEFAULT_ATTENDANCE_PERMISSIONS]
        : role === "reports"
          ? [...DEFAULT_REPORTS_PERMISSIONS]
          : role === "teacher"
            ? [...DEFAULT_TEACHER_PERMISSIONS]
            : role === "student"
              ? [...DEFAULT_STUDENT_PERMISSIONS]
              : role === "master_admin" || role === "admin"
                ? [...DEFAULT_MASTER_ADMIN_PERMISSIONS]
                : role === "general_admin"
                  ? [...DEFAULT_GENERAL_ADMIN_PERMISSIONS]
                  : role === "manager"
                    ? [...DEFAULT_MANAGER_PERMISSIONS]
                    : [...DEFAULT_STAFF_PERMISSIONS];
  function changeRole(role: EmployeeRole) {
    setForm(current => ({ ...current, role }));
    setPermissions(permissionsForRole(role));
  }

  function togglePermission(permission: Permission) {
    if (
      [
        "scanner",
        "attendance",
        "reports",
        "teacher",
        "student",
        "general_admin",
        "master_admin",
        "admin",
      ].includes(form.role)
    )
      return;
    setPermissions(current =>
      current.includes(permission)
        ? current.filter(item => item !== permission)
        : [...current, permission]
    );
  }

  function deleteEmployee(id: number) {
    if (
      window.confirm(
        "هل أنت متأكد من حذف هذا الحساب؟ لا يمكن التراجع عن هذا الإجراء."
      )
    )
      remove.mutate({ id });
  }
  function startEdit(employee: any) {
    let parsed: Permission[] = [];
    try {
      parsed = JSON.parse(employee.permissions || "[]") as Permission[];
    } catch {
      parsed = [];
    }
    setEditing({
      id: employee.id,
      name: employee.name || employee.username || "",
      phone: employee.phone || "",
      role: employee.role as EmployeeRole,
      status: employee.status as EmployeeStatus,
      permissions: parsed,
      branchIds: employee.branchIds || [],
      password: "",
    });
  }
  function toggleEditingPermission(permission: Permission) {
    if (
      !editing ||
      [
        "scanner",
        "attendance",
        "reports",
        "teacher",
        "student",
        "general_admin",
        "master_admin",
        "admin",
      ].includes(editing.role)
    )
      return;
    setEditing({
      ...editing,
      permissions: editing.permissions.includes(permission)
        ? editing.permissions.filter(item => item !== permission)
        : [...editing.permissions, permission],
    });
  }
  function changeEditingRole(role: EmployeeRole) {
    if (!editing) return;
    setEditing({ ...editing, role, permissions: permissionsForRole(role) });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!isValidStudentFullName(form.name))
      return toast.error("برجاء إدخال الاسم رباعي بدون أرقام أو رموز");
    const username = normalizeEmployeeUsername(form.username);
    if (!isValidEmployeeUsername(username))
      return toast.error(
        "اسم المستخدم يجب أن يكون 3 أحرف على الأقل ويحتوي على أحرف إنجليزية أو أرقام أو . _ - فقط"
      );
    if (form.phone && !isValidEgyptianPhone(form.phone))
      return toast.error("رقم الهاتف المصري غير صحيح");
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      return toast.error("البريد الإلكتروني غير صحيح");
    if (!isValidEmployeePassword(form.password))
      return toast.error(EMPLOYEE_PASSWORD_ERROR);
    if (form.password !== form.confirmPassword)
      return toast.error("كلمتا المرور غير متطابقتين");
    create.mutate({
      ...form,
      name: form.name.trim(),
      username,
      phone: form.phone ? normalizeEgyptianPhone(form.phone) : undefined,
      email: form.email ? normalizeEmail(form.email) : undefined,
      permissions,
    });
  }

  return (
    <DashboardLayout>
      <div
        dir="rtl"
        className="edu-page mx-auto max-w-7xl space-y-5 sm:space-y-6"
      >
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary">Edu Hub</p>
            <h1 className="edu-page-title mt-1 font-bold">إدارة الموظفين</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              إنشاء الحسابات وتحديد الأدوار والصلاحيات.
            </p>
          </div>
          <Button
            className="w-full shrink-0 sm:w-auto"
            onClick={() => setOpen(value => !value)}
          >
            <Plus className="ml-2 h-4 w-4" />
            إضافة موظف
          </Button>
        </div>

        {temporaryPasswordNotice && (
          <Card className="min-w-0 overflow-hidden border-emerald-500/30 bg-emerald-500/5">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="flex items-center gap-2 text-lg">
                <KeyRound className="h-5 w-5 text-emerald-700" />
                كلمة مرور مؤقتة — عرض لمرة واحدة
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
              <p className="text-sm leading-6 text-muted-foreground">
                الحساب:{" "}
                <span dir="ltr" className="font-semibold">
                  {temporaryPasswordNotice.username}
                </span>
                . لن يمكن استرجاع كلمة المرور بعد إغلاق هذه البطاقة.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <code
                  dir="ltr"
                  className="min-w-0 flex-1 break-all rounded-lg border bg-background px-3 py-2 text-sm font-semibold"
                >
                  {temporaryPasswordNotice.password}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void copyTemporaryPassword()}
                >
                  <Copy className="ml-2 h-4 w-4" />
                  نسخ
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setTemporaryPasswordNotice(null)}
                >
                  إخفاء
                </Button>
              </div>
              <p className="text-xs text-amber-700">
                احفظها الآن وسلّمها للموظف عبر قناة آمنة.
              </p>
            </CardContent>
          </Card>
        )}

        {open && (
          <Card className="min-w-0 overflow-hidden border-primary/20">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-lg sm:text-xl">
                حساب موظف جديد
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <form
                className="grid min-w-0 gap-4 md:grid-cols-2"
                onSubmit={submit}
              >
                <div className="min-w-0 space-y-2">
                  <Label>الاسم</Label>
                  <Input
                    required
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label>اسم المستخدم</Label>
                  <Input
                    required
                    minLength={3}
                    maxLength={120}
                    pattern="[a-zA-Z0-9._-]+"
                    title="استخدم أحرفًا إنجليزية أو أرقامًا أو . _ - فقط"
                    dir="ltr"
                    value={form.username}
                    onChange={e =>
                      setForm({ ...form, username: e.target.value })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    مثال: reception_01 — أحرف إنجليزية وأرقام و . _ - فقط
                  </p>
                </div>
                <div className="min-w-0 space-y-2">
                  <Label>البريد الإلكتروني</Label>
                  <Input
                    type="email"
                    dir="ltr"
                    value={form.email}
                    onChange={e => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label>الهاتف</Label>
                  <Input
                    inputMode="tel"
                    dir="ltr"
                    value={form.phone}
                    onChange={e => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label>كلمة المرور</Label>
                  <Input
                    required
                    minLength={8}
                    pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}"
                    title={EMPLOYEE_PASSWORD_ERROR}
                    type="password"
                    dir="ltr"
                    value={form.password}
                    onChange={e =>
                      setForm({ ...form, password: e.target.value })
                    }
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label>تأكيد كلمة المرور</Label>
                  <Input
                    required
                    minLength={8}
                    type="password"
                    dir="ltr"
                    value={form.confirmPassword}
                    onChange={e =>
                      setForm({ ...form, confirmPassword: e.target.value })
                    }
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label>الدور</Label>
                  <select
                    className="h-10 w-full min-w-0 rounded-md border bg-background px-3"
                    value={form.role}
                    onChange={e => changeRole(e.target.value as EmployeeRole)}
                  >
                    <option value="scanner">موظف مسح</option>
                    <option value="attendance">موظف تسجيل حضور</option>
                    <option value="reports">موظف تقارير</option>
                    <option value="staff">موظف</option>
                    <option value="manager">مدير</option>
                    <option value="teacher">مدرس</option>
                    <option value="student">طالب</option>
                    <option value="general_admin">مدير عام</option>
                    <option value="admin">مسؤول النظام</option>
                    <option value="master_admin">المسؤول الأعلى</option>
                  </select>
                </div>
                <div className="min-w-0 space-y-2">
                  <Label>حالة الحساب</Label>
                  <select
                    className="h-10 w-full min-w-0 rounded-md border bg-background px-3"
                    value={form.status}
                    onChange={e =>
                      setForm({
                        ...form,
                        status: e.target.value as EmployeeStatus,
                      })
                    }
                  >
                    <option value="active">نشط</option>
                    <option value="inactive">غير نشط</option>
                    <option value="disabled">معطّل</option>
                    <option value="suspended">موقوف</option>
                    <option value="locked">مغلق مؤقتًا</option>
                  </select>
                </div>
                <div className="min-w-0 space-y-2 md:col-span-2">
                  <Label>الفروع المسموح بها</Label>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {branches.data?.map(branch => (
                      <label
                        key={branch.id}
                        className="flex items-center gap-2 rounded-lg border p-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={form.branchIds.includes(branch.id)}
                          onChange={() =>
                            setForm(current => ({
                              ...current,
                              branchIds: current.branchIds.includes(branch.id)
                                ? current.branchIds.filter(
                                    id => id !== branch.id
                                  )
                                : [...current.branchIds, branch.id],
                            }))
                          }
                        />
                        <span>{branch.name}</span>
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    الحسابات العادية لا تصل إلا إلى الفروع المحددة هنا. اتركها
                    فارغة عند الحاجة إلى تعيينها لاحقًا.
                  </p>
                </div>

                <div className="min-w-0 md:col-span-2">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold">
                      الصلاحيات ({permissions.length})
                    </p>
                    {form.role === "scanner" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs text-primary">
                        <ScanLine className="h-3.5 w-3.5" />
                        مسح فقط
                      </span>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {PERMISSIONS.map(permission => (
                      <label
                        key={permission}
                        className={`flex min-w-0 items-start gap-2 rounded-lg border p-2 text-xs leading-5 ${form.role === "scanner" && permission !== "SCAN_STUDENTS" ? "opacity-50" : ""}`}
                      >
                        <input
                          type="checkbox"
                          className="mt-1 shrink-0"
                          checked={permissions.includes(permission)}
                          disabled={form.role === "scanner"}
                          onChange={() => togglePermission(permission)}
                        />
                        <span className="break-words">
                          {permissionLabels[permission]}
                        </span>
                      </label>
                    ))}
                  </div>
                  {form.role === "scanner" && (
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      هذا الحساب يستطيع استخدام الماسح فقط. يتم تثبيت صلاحية
                      المسح من الخادم ولا يمكنه إدارة الطلاب أو الموظفين.
                    </p>
                  )}
                </div>
                <div className="flex flex-col-reverse gap-3 md:col-span-2 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full sm:w-auto"
                    onClick={() => setOpen(false)}
                  >
                    إلغاء
                  </Button>
                  <Button
                    disabled={create.isPending}
                    className="w-full sm:w-auto"
                  >
                    {create.isPending && (
                      <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    )}
                    حفظ الحساب
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {editing && (
          <Card className="min-w-0 overflow-hidden border-primary/20">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle>تعديل الموظف والصلاحيات</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <form
                className="grid gap-4 md:grid-cols-2"
                onSubmit={event => {
                  event.preventDefault();
                  if (
                    editing.password &&
                    !isValidEmployeePassword(editing.password)
                  ) {
                    toast.error(EMPLOYEE_PASSWORD_ERROR);
                    return;
                  }
                  update.mutate({
                    id: editing.id,
                    name: editing.name,
                    phone: editing.phone || undefined,
                    role: editing.role,
                    status: editing.status,
                    permissions: editing.permissions,
                    branchIds: editing.branchIds,
                    password: editing.password || undefined,
                  });
                }}
              >
                <div className="space-y-2">
                  <Label>الاسم</Label>
                  <Input
                    required
                    value={editing.name}
                    onChange={event =>
                      setEditing({ ...editing, name: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>الهاتف</Label>
                  <Input
                    dir="ltr"
                    value={editing.phone}
                    onChange={event =>
                      setEditing({ ...editing, phone: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>الدور</Label>
                  <select
                    className="h-10 w-full rounded-md border bg-background px-3"
                    value={editing.role}
                    onChange={event =>
                      changeEditingRole(event.target.value as EmployeeRole)
                    }
                  >
                    <option value="scanner">موظف مسح</option>
                    <option value="attendance">موظف تسجيل حضور</option>
                    <option value="reports">موظف تقارير</option>
                    <option value="staff">موظف</option>
                    <option value="manager">مدير</option>
                    <option value="teacher">مدرس</option>
                    <option value="student">طالب</option>
                    <option value="general_admin">مدير عام</option>
                    <option value="admin">مسؤول النظام</option>
                    <option value="master_admin">المسؤول الأعلى</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>الحالة</Label>
                  <select
                    className="h-10 w-full rounded-md border bg-background px-3"
                    value={editing.status}
                    onChange={event =>
                      setEditing({
                        ...editing,
                        status: event.target.value as EmployeeStatus,
                      })
                    }
                  >
                    <option value="active">نشط</option>
                    <option value="inactive">غير نشط</option>
                    <option value="disabled">معطّل</option>
                    <option value="suspended">موقوف</option>
                    <option value="locked">مغلق</option>
                  </select>
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>الفروع المسموح بها</Label>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {branches.data?.map(branch => (
                      <label
                        key={branch.id}
                        className="flex items-center gap-2 rounded-lg border p-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={editing.branchIds.includes(branch.id)}
                          onChange={() =>
                            setEditing({
                              ...editing,
                              branchIds: editing.branchIds.includes(branch.id)
                                ? editing.branchIds.filter(
                                    id => id !== branch.id
                                  )
                                : [...editing.branchIds, branch.id],
                            })
                          }
                        />
                        <span>{branch.name}</span>
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    يتم تطبيق العزل على كل عمليات الموظف بحسب هذه الفروع.
                  </p>
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>كلمة مرور جديدة اختيارية</Label>
                  <p className="text-xs text-muted-foreground">
                    8 أحرف على الأقل مع حرف كبير وحرف صغير ورقم ورمز خاص.
                  </p>
                  <Input
                    minLength={8}
                    type="password"
                    dir="ltr"
                    value={editing.password}
                    onChange={event =>
                      setEditing({ ...editing, password: event.target.value })
                    }
                    placeholder="اتركها فارغة دون تغيير"
                  />
                </div>
                <div className="md:col-span-2">
                  <p className="mb-2 text-sm font-semibold">
                    الصلاحيات ({editing.permissions.length})
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {PERMISSIONS.map(permission => (
                      <label
                        key={permission}
                        className={`flex items-start gap-2 rounded-lg border p-2 text-xs ${["scanner", "attendance", "reports", "teacher", "student", "general_admin", "master_admin", "admin"].includes(editing.role) ? "opacity-50" : ""}`}
                      >
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={editing.permissions.includes(permission)}
                          disabled={[
                            "scanner",
                            "attendance",
                            "reports",
                            "teacher",
                            "student",
                            "general_admin",
                            "master_admin",
                            "admin",
                          ].includes(editing.role)}
                          onChange={() => toggleEditingPermission(permission)}
                        />
                        <span>{permissionLabels[permission]}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end md:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditing(null)}
                  >
                    إلغاء
                  </Button>
                  <Button disabled={update.isPending}>
                    {update.isPending && (
                      <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    )}
                    حفظ التعديلات
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {activityEmployeeId && (
          <Card className="min-w-0 overflow-hidden border-primary/20">
            <CardHeader className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <CardTitle className="flex items-center gap-2 text-lg">
                <History className="h-5 w-5 text-primary" />
                نشاط الموظف والجلسات النشطة
              </CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActivityEmployeeId(null)}
              >
                إغلاق
              </Button>
            </CardHeader>
            <CardContent className="grid gap-5 p-4 pt-0 sm:p-6 sm:pt-0 md:grid-cols-2">
              <section className="min-w-0">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="font-semibold">سجل الدخول</h2>
                  <span className="text-xs text-muted-foreground">
                    {loginHistory.data?.length || 0} سجل
                  </span>
                </div>
                {loginHistory.isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <div className="space-y-2">
                    {loginHistory.data?.map(entry => (
                      <div
                        key={entry.id}
                        className="rounded-lg border p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">
                            {entry.status === "success"
                              ? "دخول ناجح"
                              : entry.status === "failed"
                                ? "محاولة فاشلة"
                                : entry.status === "logout"
                                  ? "تسجيل خروج"
                                  : "إبطال جلسة"}
                          </span>
                          <time dir="ltr" className="text-muted-foreground">
                            {new Date(entry.createdAt).toLocaleString("ar-EG")}
                          </time>
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          {entry.reason ||
                            entry.ipAddress ||
                            "بدون تفاصيل إضافية"}
                        </p>
                      </div>
                    ))}
                    {!loginHistory.data?.length && (
                      <p className="rounded-lg bg-muted/40 p-4 text-sm text-muted-foreground">
                        لا يوجد سجل دخول.
                      </p>
                    )}
                  </div>
                )}
              </section>
              <section className="min-w-0">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-semibold">
                    <Monitor className="h-4 w-4" />
                    الجلسات النشطة
                  </h2>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={revokeSessions.isPending}
                    onClick={() =>
                      revokeSessions.mutate({ employeeId: activityEmployeeId })
                    }
                  >
                    <ShieldOff className="ml-1 h-4 w-4" />
                    إبطال الكل
                  </Button>
                </div>
                {activeSessions.isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <div className="space-y-2">
                    {activeSessions.data?.map(session => (
                      <div
                        key={session.id}
                        className="rounded-lg border p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span>جلسة فعالة</span>
                          <time dir="ltr" className="text-muted-foreground">
                            {new Date(session.lastSeenAt).toLocaleString(
                              "ar-EG"
                            )}
                          </time>
                        </div>
                        <p className="mt-1 text-muted-foreground" dir="ltr">
                          {session.ipAddress || "—"}
                        </p>
                      </div>
                    ))}
                    {!activeSessions.data?.length && (
                      <p className="rounded-lg bg-muted/40 p-4 text-sm text-muted-foreground">
                        لا توجد جلسات نشطة.
                      </p>
                    )}
                  </div>
                )}
              </section>
            </CardContent>
          </Card>
        )}

        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserCog className="h-5 w-5 shrink-0 text-primary" />
              الحسابات الحالية
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            {list.isLoading ? (
              <Loader2 className="mx-auto h-6 w-6" />
            ) : list.error ? (
              <p className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
                {list.error.message}
              </p>
            ) : (
              <>
                <div className="space-y-3 md:hidden">
                  {list.data?.map(employee => (
                    <article
                      key={employee.id}
                      className="rounded-2xl border p-4"
                    >
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="break-all font-semibold" dir="ltr">
                            {employee.username}
                          </h2>
                          <p className="mt-1 break-words text-sm text-muted-foreground">
                            {roleLabels[employee.role as EmployeeRole] ||
                              employee.role}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs">
                          {statusLabels[employee.status]}
                        </span>
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            الدور
                          </dt>
                          <dd className="mt-1 break-words">
                            {roleLabels[employee.role as EmployeeRole] ||
                              employee.role}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            الصلاحيات
                          </dt>
                          <dd className="mt-1 inline-flex items-center gap-1">
                            <ShieldCheck className="h-3 w-3 text-primary" />
                            {JSON.parse(employee.permissions || "[]").length}
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-xs text-muted-foreground">
                            الهاتف
                          </dt>
                          <dd className="mt-1" dir="ltr">
                            {employee.phone || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            أول دخول
                          </dt>
                          <dd className="mt-1">
                            {employee.mustChangePassword ? "مطلوب" : "مكتمل"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            آخر دخول
                          </dt>
                          <dd className="mt-1 text-xs">
                            {formatEmployeeDate(employee.lastLoginAt)}
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-xs text-muted-foreground">
                            آخر تغيير كلمة مرور
                          </dt>
                          <dd className="mt-1 text-xs">
                            {formatEmployeeDate(employee.passwordChangedAt)}
                          </dd>
                        </div>
                      </dl>
                      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => startEdit(employee)}
                        >
                          تعديل الصلاحيات
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setActivityEmployeeId(employee.id)}
                        >
                          <History className="ml-1 h-4 w-4" />
                          النشاط
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => resetEmployeePassword(employee.id)}
                          disabled={resetPassword.isPending}
                        >
                          <RefreshCw className="ml-1 h-4 w-4" />
                          إعادة تعيين
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            forceEmployeePasswordChange(employee.id)
                          }
                          disabled={forcePasswordChange.isPending}
                        >
                          <KeyRound className="ml-1 h-4 w-4" />
                          فرض التغيير
                        </Button>
                        {employee.status === "locked" && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => unlockEmployeeAccount(employee.id)}
                            disabled={unlock.isPending}
                          >
                            <UnlockKeyhole className="ml-1 h-4 w-4" />
                            فتح الحساب
                          </Button>
                        )}
                        <select
                          aria-label={`حالة ${employee.username}`}
                          className="h-10 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm"
                          value={employee.status}
                          onChange={event =>
                            update.mutate({
                              id: employee.id,
                              status: event.target.value as EmployeeStatus,
                            })
                          }
                        >
                          <option value="active">نشط</option>
                          <option value="inactive">غير نشط</option>
                          <option value="disabled">معطّل</option>
                          <option value="suspended">موقوف</option>
                          <option value="locked">مغلق مؤقتًا</option>
                        </select>
                        <Button
                          type="button"
                          variant="outline"
                          className="text-destructive sm:w-auto"
                          onClick={() => deleteEmployee(employee.id)}
                        >
                          <Trash2 className="ml-2 h-4 w-4" />
                          حذف
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="edu-table-scroll hidden md:block">
                  <table className="w-full min-w-[1180px] text-sm">
                    <thead>
                      <tr className="border-b text-right text-muted-foreground">
                        <th className="p-3">المستخدم</th>
                        <th className="p-3">الهاتف</th>
                        <th className="p-3">الدور</th>
                        <th className="p-3">الصلاحيات</th>
                        <th className="p-3">أول دخول</th>
                        <th className="p-3">آخر دخول</th>
                        <th className="p-3">آخر تغيير كلمة المرور</th>
                        <th className="p-3">الحالة</th>
                        <th className="p-3">إجراء</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.data?.map(employee => (
                        <tr
                          key={employee.id}
                          className="border-b last:border-0"
                        >
                          <td
                            className="max-w-[220px] break-words p-3 font-medium"
                            dir="ltr"
                          >
                            {employee.username}
                          </td>
                          <td className="p-3" dir="ltr">
                            {employee.phone || "—"}
                          </td>
                          <td className="p-3">
                            {roleLabels[employee.role as EmployeeRole] ||
                              employee.role}
                          </td>
                          <td className="p-3">
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-xs">
                              <ShieldCheck className="h-3 w-3" />
                              {JSON.parse(employee.permissions || "[]").length}
                            </span>
                          </td>
                          <td className="p-3 text-xs">
                            {employee.mustChangePassword ? "مطلوب" : "مكتمل"}
                          </td>
                          <td className="p-3 text-xs">
                            {formatEmployeeDate(employee.lastLoginAt)}
                          </td>
                          <td className="p-3 text-xs">
                            {formatEmployeeDate(employee.passwordChangedAt)}
                          </td>
                          <td className="p-3">
                            <select
                              aria-label={`حالة ${employee.username}`}
                              className="rounded-md border bg-background px-2 py-1 text-xs"
                              value={employee.status}
                              onChange={event =>
                                update.mutate({
                                  id: employee.id,
                                  status: event.target.value as EmployeeStatus,
                                })
                              }
                            >
                              <option value="active">نشط</option>
                              <option value="disabled">معطّل</option>
                              <option value="suspended">موقوف</option>
                            </select>
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => startEdit(employee)}
                              >
                                تعديل
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  setActivityEmployeeId(employee.id)
                                }
                              >
                                <History className="ml-1 h-3 w-3" />
                                النشاط
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  resetEmployeePassword(employee.id)
                                }
                                disabled={resetPassword.isPending}
                              >
                                <RefreshCw className="ml-1 h-3 w-3" />
                                إعادة التعيين
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  forceEmployeePasswordChange(employee.id)
                                }
                                disabled={forcePasswordChange.isPending}
                              >
                                <KeyRound className="ml-1 h-3 w-3" />
                                فرض التغيير
                              </Button>
                              {employee.status === "locked" && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    unlockEmployeeAccount(employee.id)
                                  }
                                  disabled={unlock.isPending}
                                >
                                  فتح الحساب
                                </Button>
                              )}
                              <span>
                                {update.isPending || remove.isPending
                                  ? "جارٍ الحفظ..."
                                  : "تحديث تلقائي"}
                              </span>
                              <button
                                type="button"
                                className="inline-flex items-center text-destructive underline-offset-4 hover:underline"
                                onClick={() => deleteEmployee(employee.id)}
                              >
                                <Trash2 className="ml-1 h-3 w-3" />
                                حذف
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!list.data?.length && (
                  <p className="p-10 text-center text-sm text-muted-foreground">
                    لا توجد حسابات بعد.
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
