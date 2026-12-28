import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

const Home = lazy(() => import("./pages/Home"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Scanner = lazy(() => import("./pages/Scanner"));
const ScanDashboard = lazy(() => import("./pages/ScanDashboard"));
const ScanLogs = lazy(() => import("./pages/ScanLogs"));
const Attendance = lazy(() => import("./pages/Attendance"));
const AttendanceHistory = lazy(() => import("./pages/AttendanceHistory"));
const AttendanceReports = lazy(() => import("./pages/AttendanceReports"));
const Students = lazy(() => import("./pages/Students"));
const StudentRegistration = lazy(() => import("./pages/StudentRegistration"));
const Employees = lazy(() => import("./pages/Employees"));
const AuditLogs = lazy(() => import("./pages/AuditLogs"));
const EmployeeLogin = lazy(() => import("./pages/EmployeeLogin"));
const ChangeEmployeePassword = lazy(
  () => import("./pages/ChangeEmployeePassword")
);
const Teachers = lazy(() => import("./pages/Teachers"));
const Lessons = lazy(() => import("./pages/Lessons"));
const Enrollment = lazy(() => import("./pages/Enrollment"));
const LessonRoster = lazy(() => import("./pages/LessonRoster"));
const AbsencePolicies = lazy(() => import("./pages/AbsencePolicies"));
const AcademicSettings = lazy(() => import("./pages/AcademicSettings"));
const PlatformOwner = lazy(() => import("./pages/PlatformOwner"));
const PlatformStructure = lazy(() => import("./pages/PlatformStructure"));
const SystemSetup = lazy(() => import("./pages/SystemSetup"));
const PlatformBilling = lazy(() => import("./pages/PlatformBilling"));
const SubscriptionActivation = lazy(
  () => import("./pages/SubscriptionActivation")
);
const NotFound = lazy(() => import("./pages/NotFound"));

function PageLoading() {
  return (
    <div
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-background px-4 text-sm text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      جار تحميل الصفحة...
    </div>
  );
}

function Router() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/login" component={EmployeeLogin} />
        <Route path="/change-password" component={ChangeEmployeePassword} />
        <Route path="/platform" component={PlatformOwner} />
        <Route path="/admin" component={Dashboard} />
        <Route path="/employee" component={Dashboard} />
        <Route path="/teacher" component={Dashboard} />
        <Route path="/student" component={Dashboard} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/scanner" component={Scanner} />
        <Route path="/scan" component={ScanDashboard} />
        <Route path="/scan/logs" component={ScanLogs} />
        <Route path="/attendance" component={Attendance} />
        <Route path="/attendance/history" component={AttendanceHistory} />
        <Route path="/attendance/reports" component={AttendanceReports} />
        <Route path="/students" component={Students} />
        <Route path="/teachers" component={Teachers} />
        <Route path="/lessons" component={Lessons} />
        <Route path="/enrollment" component={Enrollment} />
        <Route path="/lesson-roster/:lessonId" component={LessonRoster} />
        <Route path="/lesson-roster" component={LessonRoster} />
        <Route path="/subscriptions" component={SubscriptionActivation} />
        <Route path="/absence-policies" component={AbsencePolicies} />
        <Route path="/academic-settings" component={AcademicSettings} />
        <Route path="/platform-owner" component={PlatformOwner} />
        <Route path="/platform-structure" component={PlatformStructure} />
        <Route path="/setup" component={SystemSetup} />
        <Route path="/platform-billing" component={PlatformBilling} />
        <Route path="/students/new" component={StudentRegistration} />
        <Route path="/platform/employees" component={Employees} />
        <Route path="/employees" component={Employees} />
        <Route path="/audit-logs" component={AuditLogs} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
