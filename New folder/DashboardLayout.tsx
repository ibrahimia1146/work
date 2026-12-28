import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/useMobile";
import {
  ClipboardCheck,
  FileBarChart,
  FilePlus2,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  PanelLeft,
  ScanLine,
  ScrollText,
  UserCog,
  Users,
  GraduationCap,
  BookOpen,
  ShieldCheck,
  Building2,
  CreditCard,
  UserPlus,
  Settings2,
} from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { Button } from "./ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";
import { trpc } from "@/lib/trpc";

const menuItems = [
  {
    icon: LayoutDashboard,
    label: "لوحة التحكم",
    path: "/dashboard",
    featureKey: "dashboard",
  },
  {
    icon: ScanLine,
    label: "المسح والحضور",
    path: "/scan",
    featureKey: "attendance_register",
  },
  {
    icon: ScrollText,
    label: "سجل عمليات QR",
    path: "/scan/logs",
    featureKey: "scan_logs",
  },
  {
    icon: ScanLine,
    label: "قراءة ملف الطالب",
    path: "/scanner",
    featureKey: "student_lookup",
  },
  {
    icon: ClipboardCheck,
    label: "تسجيل الحضور",
    path: "/attendance",
    featureKey: "attendance_register",
  },
  {
    icon: History,
    label: "سجل الحضور",
    path: "/attendance/history",
    featureKey: "attendance_history",
  },
  {
    icon: FileBarChart,
    label: "تقارير الحضور",
    path: "/attendance/reports",
    featureKey: "attendance_reports",
  },
  {
    icon: FilePlus2,
    label: "تسجيل طالب",
    path: "/students/new",
    featureKey: "student_registration",
  },
  {
    icon: Users,
    label: "إدارة الطلاب",
    path: "/students",
    featureKey: "students",
  },
  {
    icon: GraduationCap,
    label: "إدارة المدرسين",
    path: "/teachers",
    featureKey: "teachers",
  },
  {
    icon: BookOpen,
    label: "إدارة الحصص",
    path: "/lessons",
    featureKey: "lessons",
  },
  {
    icon: Users,
    label: "طلاب الحصة والحضور",
    path: "/lesson-roster",
    featureKey: "lesson_roster",
  },
  {
    icon: UserPlus,
    label: "ربط الطلاب بالحصص",
    path: "/enrollment",
    featureKey: "lesson_enrollment",
  },
  {
    icon: CreditCard,
    label: "تفعيل الاشتراكات",
    path: "/subscriptions",
    featureKey: "subscriptions",
  },
  {
    icon: ShieldCheck,
    label: "سياسة الغياب",
    path: "/absence-policies",
    featureKey: "absence_policies",
  },
  {
    icon: Settings2,
    label: "إعدادات التعليم",
    path: "/academic-settings",
    featureKey: "academic_settings",
  },
  {
    icon: UserCog,
    label: "الموظفون والصلاحيات",
    path: "/employees",
    featureKey: "employees",
  },
  {
    icon: ScrollText,
    label: "سجل العمليات",
    path: "/audit-logs",
    featureKey: "audit_logs",
  },
  {
    icon: ShieldCheck,
    label: "إدارة المنصة",
    path: "/platform-owner",
    featureKey: "platform_owner",
  },
  {
    icon: Building2,
    label: "المؤسسات والفروع",
    path: "/platform-structure",
    featureKey: "platform_structure",
  },
  {
    icon: CreditCard,
    label: "الباقات والفوترة",
    path: "/platform-billing",
    featureKey: "platform_billing",
  },
];

const routeAccessRules: Record<
  string,
  {
    permissions?: string[];
    featureKey?: string;
    featureKeys?: string[];
    roles?: string[];
    platformOnly?: boolean;
  }
> = {
  "/teacher": {
    permissions: ["VIEW_LESSONS", "VIEW_STUDENTS", "VIEW_ATTENDANCE"],
    featureKeys: ["lessons", "students", "attendance"],
    roles: ["teacher"],
  },
  "/student": {
    permissions: ["VIEW_LESSONS", "VIEW_STUDENT_DETAILS"],
    featureKeys: ["lessons", "students"],
    roles: ["student"],
  },
  "/platform": {
    permissions: ["PLATFORM_MANAGE"],
    platformOnly: true,
    featureKey: "platform_owner",
  },
  "/admin": { permissions: ["VIEW_DASHBOARD"] },
  "/employee": {},
  "/dashboard": { permissions: ["VIEW_DASHBOARD"], featureKey: "dashboard" },
  "/scan": {
    permissions: ["VIEW_ATTENDANCE_SESSIONS"],
    featureKey: "attendance_register",
  },
  "/scan/logs": { permissions: ["VIEW_SCAN_LOGS"], featureKey: "scan_logs" },
  "/scanner": {
    permissions: ["SCAN_STUDENTS", "VIEW_STUDENTS"],
    featureKey: "student_lookup",
  },
  "/attendance": {
    permissions: ["CREATE_ATTENDANCE", "VIEW_ATTENDANCE"],
    featureKey: "attendance_register",
  },
  "/attendance/history": {
    permissions: ["VIEW_ATTENDANCE"],
    featureKey: "attendance_history",
  },
  "/attendance/reports": {
    permissions: ["VIEW_ATTENDANCE_REPORTS", "VIEW_REPORTS"],
    featureKey: "attendance_reports",
  },
  "/students/new": {
    permissions: ["CREATE_STUDENT"],
    featureKey: "student_registration",
  },
  "/students": {
    permissions: ["VIEW_STUDENTS", "CREATE_STUDENT", "EDIT_STUDENT"],
    featureKey: "students",
  },
  "/teachers": { permissions: ["VIEW_TEACHERS"], featureKey: "teachers" },
  "/lessons": { permissions: ["VIEW_LESSONS"], featureKey: "lessons" },
  "/lesson-roster": {
    permissions: ["VIEW_LESSONS"],
    featureKey: "lesson_roster",
  },
  "/enrollment": {
    permissions: ["EDIT_LESSONS"],
    featureKey: "lesson_enrollment",
  },
  "/subscriptions": {
    permissions: ["VIEW_OFFERS", "EDIT_STUDENT"],
    featureKey: "subscriptions",
  },
  "/absence-policies": {
    permissions: ["SYSTEM_SETTINGS", "MANAGE_FEATURE_FLAGS"],
    featureKey: "absence_policies",
  },
  "/academic-settings": {
    permissions: ["SYSTEM_SETTINGS"],
    featureKey: "academic_settings",
  },
  "/employees": {
    permissions: ["VIEW_EMPLOYEES", "MANAGE_PERMISSIONS"],
    featureKey: "employees",
  },
  "/audit-logs": {
    permissions: ["PLATFORM_AUDIT_VIEW", "SECURITY_SETTINGS"],
    featureKey: "audit_logs",
  },
  "/platform-owner": {
    permissions: ["PLATFORM_MANAGE"],
    platformOnly: true,
    featureKey: "platform_owner",
  },
  "/platform-structure": {
    permissions: ["PLATFORM_MANAGE", "PLATFORM_MODULES_MANAGE"],
    platformOnly: true,
    featureKey: "platform_structure",
  },
  "/platform-billing": {
    permissions: ["PLATFORM_MANAGE", "PLATFORM_SERVICES_MANAGE"],
    platformOnly: true,
    featureKey: "platform_billing",
  },
  "/setup": { permissions: ["PLATFORM_MANAGE"], platformOnly: true },
};

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 280;
const MIN_WIDTH = 200;
const MAX_WIDTH = 480;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user } = useAuth();

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  if (loading) {
    return <DashboardLayoutSkeleton />;
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-8 p-8 max-w-md w-full">
          <div className="flex flex-col items-center gap-6">
            <h1 className="text-2xl font-semibold tracking-tight text-center">
              تسجيل الدخول للمتابعة
            </h1>
            <p className="text-sm text-muted-foreground text-center max-w-sm">
              سجّل الدخول للوصول إلى لوحة تحكم Edu Hub.
            </p>
          </div>
          <div className="grid w-full gap-3">
            <Button
              onClick={() => {
                window.location.href = "/login";
              }}
              size="lg"
              className="w-full shadow-lg hover:shadow-xl transition-all"
            >
              تسجيل دخول الموظفين
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen w-full max-w-full overflow-x-hidden">
      <SidebarProvider
        dir="ltr"
        style={
          {
            "--sidebar-width": `${sidebarWidth}px`,
          } as CSSProperties
        }
      >
        <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>
          {children}
        </DashboardLayoutContent>
      </SidebarProvider>
    </div>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
};

function DashboardLayoutContent({
  children,
  setSidebarWidth,
}: DashboardLayoutContentProps) {
  const { user, logout, loading: authLoading } = useAuth();
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const requestLogout = () => setLogoutDialogOpen(true);
  const confirmLogout = async () => {
    try {
      await logout();
      toast.success("تم تسجيل الخروج بنجاح");
    } catch {
      toast.error("تعذر تسجيل الخروج. حاول مرة أخرى.");
    } finally {
      setLogoutDialogOpen(false);
    }
  };
  const permissionQuery = trpc.auth.permissions.useQuery(undefined, {
    enabled: Boolean(user),
  });
  const entitlementQuery = trpc.platform.entitlements.useQuery(undefined, {
    enabled: Boolean(user),
  });
  const permissions = permissionQuery.data?.permissions ?? [];
  const elevated = user?.role === "admin" || user?.role === "platform_owner";
  const mustChangePassword = Boolean(permissionQuery.data?.mustChangePassword);
  const canManageEmployees =
    elevated || permissions.includes("MANAGE_PERMISSIONS");
  const canScan =
    elevated ||
    permissions.includes("SCAN_STUDENTS") ||
    permissions.includes("VIEW_SCAN");
  const canCenterEntry =
    elevated ||
    permissions.includes("CENTER_ENTRY") ||
    permissions.includes("CENTER_EXIT");
  const canViewScanLogs = elevated || permissions.includes("VIEW_SCAN_LOGS");
  const canCreateAttendance =
    elevated || permissions.includes("CREATE_ATTENDANCE");
  const canViewAttendance = elevated || permissions.includes("VIEW_ATTENDANCE");
  const canViewTeachers = elevated || permissions.includes("VIEW_TEACHERS");
  const canViewLessons = elevated || permissions.includes("VIEW_LESSONS");
  const canViewAttendanceReports =
    elevated || permissions.includes("VIEW_ATTENDANCE_REPORTS");
  const canManageFeatureFlags =
    elevated || permissions.includes("MANAGE_FEATURE_FLAGS");
  const canActivateSubscriptions =
    elevated || permissions.includes("EDIT_STUDENT");
  const canSystemSettings = elevated || permissions.includes("SYSTEM_SETTINGS");
  const canManagePlatform =
    user?.role === "platform_owner" || permissions.includes("PLATFORM_MANAGE");
  const scannerOnly =
    !elevated &&
    permissions.includes("USE_SCAN") &&
    !permissions.some(permission =>
      [
        "CREATE_ATTENDANCE",
        "VIEW_ATTENDANCE",
        "VIEW_STUDENTS",
        "VIEW_REPORTS",
      ].includes(permission)
    );
  const attendanceOnly =
    !elevated &&
    permissionQuery.data?.role === "attendance" &&
    permissions.includes("VIEW_ATTENDANCE_SESSIONS") &&
    (permissions.includes("START_ATTENDANCE") ||
      permissions.includes("VIEW_SCAN"));
  const reportsOnly = permissionQuery.data?.role === "reports";
  const [location, setLocation] = useLocation();
  const entitlementReady =
    entitlementQuery.isFetched && entitlementQuery.data?.configured === true;
  const enabledFeatureKeys = new Set(
    (entitlementQuery.data?.features || []).map(feature => feature.featureKey)
  );
  const hasFeature = (featureKey?: string) =>
    user?.role === "platform_owner" ||
    !featureKey ||
    !entitlementReady ||
    enabledFeatureKeys.has(featureKey);
  const routeEntry = Object.entries(routeAccessRules).find(
    ([path]) => location === path || location.startsWith(`${path}/`)
  );
  const routeRule = routeEntry?.[1];
  const routePermissionAllowed =
    !routeRule?.permissions ||
    elevated ||
    routeRule.permissions.some(permission => permissions.includes(permission));
  const routeRoleAllowed =
    (!routeRule?.platformOnly || user?.role === "platform_owner") &&
    (!routeRule?.roles ||
      user?.role === "platform_owner" ||
      routeRule.roles.includes(permissionQuery.data?.role || ""));
  const routeFeatureKey =
    routeRule?.featureKey ??
    menuItems.find(item => item.path === location)?.featureKey;
  const routeFeatureBlocked = Boolean(
    entitlementReady &&
      user?.role !== "platform_owner" &&
      ((routeRule?.featureKeys &&
        !routeRule.featureKeys.some(featureKey => hasFeature(featureKey))) ||
        (routeFeatureKey && !hasFeature(routeFeatureKey)))
  );
  const routeBlocked = Boolean(
    permissionQuery.isFetched &&
      routeEntry &&
      (!routePermissionAllowed || !routeRoleAllowed || routeFeatureBlocked)
  );
  const visibleMenuItems = menuItems
    .filter(
      item =>
        user?.role === "platform_owner" ||
        !item.featureKey ||
        hasFeature(item.featureKey)
    )
    .filter(item =>
      scannerOnly
        ? item.path === "/scanner"
        : attendanceOnly
          ? item.path === "/scan" || item.path === "/attendance"
          : reportsOnly
            ? item.path === "/dashboard" ||
              item.path === "/attendance/history" ||
              item.path === "/attendance/reports"
            : (item.path !== "/employees" || canManageEmployees) &&
              (item.path !== "/scan" || canScan || canCenterEntry) &&
              (item.path !== "/scan/logs" || canViewScanLogs) &&
              (item.path !== "/scanner" || scannerOnly) &&
              (item.path !== "/attendance" || canCreateAttendance) &&
              (item.path !== "/attendance/history" || canViewAttendance) &&
              (item.path !== "/attendance/reports" ||
                canViewAttendanceReports) &&
              (item.path !== "/teachers" || canViewTeachers) &&
              (item.path !== "/lessons" || canViewLessons) &&
              (item.path !== "/lesson-roster" || canViewLessons) &&
              (item.path !== "/absence-policies" || canManageFeatureFlags) &&
              (item.path !== "/academic-settings" || canSystemSettings) &&
              (item.path !== "/subscriptions" || canActivateSubscriptions) &&
              (item.path !== "/platform-owner" || canManagePlatform) &&
              (item.path !== "/platform-structure" || canManagePlatform) &&
              (item.path !== "/platform-billing" || canManagePlatform)
    );
  useEffect(() => {
    if (permissionQuery.isLoading) return;
    if (mustChangePassword && location !== "/change-password") {
      setLocation("/change-password");
      return;
    }
    if (scannerOnly && location !== "/scanner") setLocation("/scanner");
    if (attendanceOnly && location !== "/scan" && location !== "/attendance")
      setLocation("/scan");
    if (
      reportsOnly &&
      location !== "/dashboard" &&
      location !== "/attendance/history" &&
      location !== "/attendance/reports"
    )
      setLocation("/dashboard");
  }, [
    attendanceOnly,
    location,
    mustChangePassword,
    permissionQuery.isLoading,
    reportsOnly,
    scannerOnly,
    setLocation,
  ]);
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const activeMenuItem = visibleMenuItems.find(item => item.path === location);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (isCollapsed) {
      setIsResizing(false);
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar
          dir="rtl"
          collapsible="icon"
          className="border-r-0"
          disableTransition={isResizing}
        >
          <SidebarHeader className="h-16 justify-center">
            <div className="flex items-center gap-3 px-2 transition-all w-full">
              <button
                onClick={toggleSidebar}
                className="h-8 w-8 flex items-center justify-center hover:bg-accent rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4 text-muted-foreground" />
              </button>
              {!isCollapsed ? (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold tracking-tight truncate">
                    Edu Hub
                  </span>
                </div>
              ) : null}
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0">
            <SidebarMenu className="px-2 py-1">
              {visibleMenuItems.map(item => {
                const isActive = location === item.path;
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.path)}
                      tooltip={item.label}
                      className={`h-10 transition-all font-normal`}
                    >
                      <item.icon
                        className={`h-4 w-4 ${isActive ? "text-primary" : ""}`}
                      />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="gap-2 p-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex w-full items-center gap-3 rounded-lg px-1 py-1 text-left transition-colors hover:bg-accent/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[collapsible=icon]:justify-center">
                  <Avatar className="h-9 w-9 shrink-0 border">
                    <AvatarFallback className="text-xs font-medium">
                      {user?.name?.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                    <p className="truncate text-sm font-medium leading-none">
                      {user?.name || "-"}
                    </p>
                    <p className="mt-1.5 truncate text-xs text-muted-foreground">
                      {user?.email || "-"}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem
                  onClick={requestLogout}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>تسجيل الخروج</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              type="button"
              variant="ghost"
              onClick={requestLogout}
              title="تسجيل الخروج"
              disabled={authLoading}
              aria-label="تسجيل الخروج"
              className="w-full justify-start gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive group-data-[collapsible=icon]:justify-center"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="group-data-[collapsible=icon]:hidden">
                تسجيل الخروج
              </span>
            </Button>
          </SidebarFooter>
        </Sidebar>
        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/20 transition-colors ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => {
            if (isCollapsed) return;
            setIsResizing(true);
          }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset dir="rtl" className="min-w-0 overflow-x-hidden">
        {isMobile && (
          <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b bg-background/95 px-3 py-2 backdrop-blur supports-[backdrop-filter]:backdrop-blur sticky top-0 z-40">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-9 w-9 rounded-lg bg-background" />
              <div className="flex items-center gap-3">
                <div className="flex flex-col gap-1">
                  <span className="tracking-tight text-foreground">
                    {activeMenuItem?.label ?? "Menu"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
        <main className="min-w-0 flex-1 p-3 sm:p-4 lg:p-6">
          {routeBlocked ? (
            <div
              dir="rtl"
              className="flex min-h-[70vh] items-center justify-center p-6"
            >
              <div className="max-w-md rounded-3xl border bg-card p-8 text-center shadow-sm">
                <ShieldCheck className="mx-auto mb-4 h-10 w-10 text-destructive" />
                <p className="text-xs font-semibold uppercase tracking-widest text-destructive">
                  403 Forbidden
                </p>
                <h1 className="mt-2 text-xl font-bold">
                  لا تملك صلاحية الوصول
                </h1>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  هذه الخدمة غير متاحة لدورك أو صلاحياتك أو أنها غير مفعلة
                  لمؤسستك. لا تعتمد المنصة على إخفاء الرابط فقط؛ تم رفض الوصول
                  قبل عرض محتوى الخدمة.
                </p>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </SidebarInset>
      <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد تسجيل الخروج</AlertDialogTitle>
            <AlertDialogDescription>
              هل تريد تسجيل الخروج من حسابك الآن؟ ستحتاج إلى تسجيل الدخول مرة
              أخرى للوصول إلى لوحة التحكم.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={authLoading}>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={event => {
                event.preventDefault();
                void confirmLogout();
              }}
              disabled={authLoading}
              aria-busy={authLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {authLoading ? (
                <>
                  <Loader2
                    className="ml-2 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  جارٍ تسجيل الخروج...
                </>
              ) : (
                "نعم، تسجيل الخروج"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
