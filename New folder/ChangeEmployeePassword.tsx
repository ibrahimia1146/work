import { useState } from "react";
import { useLocation } from "wouter";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import {
  EMPLOYEE_PASSWORD_ERROR,
  isValidEmployeePassword,
} from "../../../shared/validation";

export default function ChangeEmployeePassword() {
  const [, setLocation] = useLocation();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const change = trpc.auth.changeEmployeePassword.useMutation({
    onSuccess: payload => {
      toast.success("تم تغيير كلمة المرور بنجاح");
      setLocation(payload.redirectPath ?? "/dashboard");
    },
    onError: error => toast.error(error.message),
  });
  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!isValidEmployeePassword(newPassword)) {
      toast.error(EMPLOYEE_PASSWORD_ERROR);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("تأكيد كلمة المرور غير مطابق");
      return;
    }
    change.mutate({ currentPassword, newPassword });
  }
  return (
    <DashboardLayout>
      <div
        dir="rtl"
        className="mx-auto flex min-h-[70vh] max-w-xl items-center justify-center p-4"
      >
        <Card className="w-full border-primary/20 shadow-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <KeyRound className="h-5 w-5 text-primary" />
              تغيير كلمة المرور
            </CardTitle>
            <p className="text-sm leading-6 text-muted-foreground">
              يجب تغيير كلمة المرور المؤقتة قبل استخدام باقي أدوات Edu Hub.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <label className="block space-y-2 text-sm font-medium">
                كلمة المرور الحالية
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={event => setCurrentPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />
              </label>
              <label className="block space-y-2 text-sm font-medium">
                كلمة المرور الجديدة
                <Input
                  type="password"
                  value={newPassword}
                  onChange={event => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
                <span className="block text-xs text-muted-foreground">
                  8 أحرف على الأقل مع حرف كبير وحرف صغير ورقم ورمز خاص.
                </span>
              </label>
              <label className="block space-y-2 text-sm font-medium">
                تأكيد كلمة المرور
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={event => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
              {change.error && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {change.error.message}
                </div>
              )}
              <Button className="w-full" disabled={change.isPending}>
                {change.isPending ? (
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="ml-2 h-4 w-4" />
                )}
                حفظ كلمة المرور
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
