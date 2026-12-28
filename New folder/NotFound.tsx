import { AlertCircle, ArrowRight, Home } from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function NotFound() {
  const [, setLocation] = useLocation();
  return <div dir="rtl" className="flex min-h-screen w-full items-center justify-center bg-[radial-gradient(circle_at_top_right,_hsl(var(--primary)/.18),_transparent_42%),linear-gradient(135deg,#f8fafc,#eef2ff)] p-4 sm:p-6"><Card className="w-full max-w-lg overflow-hidden border-primary/10 bg-white/85 shadow-2xl backdrop-blur-sm"><CardContent className="p-6 text-center sm:p-10"><div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive/10 text-destructive"><AlertCircle className="h-9 w-9" /></div><p className="text-sm font-semibold text-primary">Edu Hub</p><h1 className="mt-3 text-5xl font-bold tracking-tight text-foreground sm:text-6xl">404</h1><h2 className="mt-3 text-xl font-semibold sm:text-2xl">الصفحة غير موجودة</h2><p className="mx-auto mt-3 max-w-sm text-sm leading-7 text-muted-foreground sm:text-base">الرابط الذي تحاول فتحه غير متاح أو ربما تم نقله. يمكنك العودة إلى مساحة العمل الرئيسية.</p><Button className="mt-7 w-full sm:w-auto" onClick={() => setLocation("/")}><Home className="ml-2 h-4 w-4" />العودة إلى الرئيسية<ArrowRight className="mr-2 h-4 w-4" /></Button></CardContent></Card></div>;
}
