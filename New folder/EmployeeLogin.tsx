import { useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { trpc } from "@/lib/trpc";

const REMEMBERED_USERNAME_KEY = "edu_hub_remembered_username";

export default function EmployeeLogin() {
  const [, setLocation] = useLocation();
  const [username, setUsername] = useState(() => {
    try {
      return window.localStorage.getItem(REMEMBERED_USERNAME_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBERED_USERNAME_KEY));
    } catch {
      return false;
    }
  });
  const login = trpc.auth.loginEmployee.useMutation({
    onSuccess: payload => {
      try {
        if (remember)
          window.localStorage.setItem(REMEMBERED_USERNAME_KEY, username.trim());
        else window.localStorage.removeItem(REMEMBERED_USERNAME_KEY);
      } catch {
        /* storage is optional and never contains credentials */
      }
      toast.success(
        payload.mustChangePassword
          ? "يجب تغيير كلمة المرور أولًا"
          : "تم تسجيل الدخول بنجاح"
      );
      setLocation(
        payload.redirectPath ??
          (payload.mustChangePassword ? "/change-password" : "/dashboard")
      );
    },
  });

  return (
    <div
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top_right,_hsl(var(--primary)/.18),_transparent_42%),linear-gradient(135deg,#f8fafc,#eef2ff)] p-4 sm:p-6"
    >
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground">
            EH
          </div>
          <CardTitle>تسجيل دخول الموظفين</CardTitle>
          <p className="text-sm text-muted-foreground">
            Edu Hub — دخول آمن حسب الدور والصلاحيات
          </p>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={event => {
              event.preventDefault();
              login.mutate({ username: username.trim(), password });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="employee-username">اسم المستخدم</Label>
              <Input
                id="employee-username"
                dir="ltr"
                autoComplete="username"
                required
                minLength={3}
                value={username}
                onChange={event => setUsername(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="employee-password">كلمة المرور</Label>
              <div className="relative">
                <Input
                  id="employee-password"
                  dir="ltr"
                  className="pl-11"
                  autoComplete="current-password"
                  required
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute left-1 top-1/2 -translate-y-1/2"
                  aria-label={
                    showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
                  }
                  onClick={() => setShowPassword(value => !value)}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <Checkbox
                checked={remember}
                onCheckedChange={checked => setRemember(checked === true)}
              />
              تذكر اسم المستخدم على هذا الجهاز فقط
            </label>
            {login.error && (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm leading-6 text-destructive"
              >
                {login.error.message ||
                  "اسم المستخدم أو كلمة المرور غير صحيحة."}
              </div>
            )}
            <Button className="w-full" disabled={login.isPending} type="submit">
              {login.isPending ? (
                "جارٍ التحقق من الحساب..."
              ) : (
                <>
                  <LockKeyhole className="ml-2 h-4 w-4" />
                  تسجيل الدخول
                </>
              )}
            </Button>
          </form>
          <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">
            يتم التحقق من اسم المستخدم وكلمة المرور والدور والصلاحيات على
            الخادم، ولا يتم حفظ كلمة المرور على هذا الجهاز.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
