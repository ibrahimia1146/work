export type ScanOutcome = "success" | "duplicate" | "error";
export type AttendanceMutationStatus = "success" | "already_registered" | "rejected" | "error";

export function classifyScanOutcome(status: AttendanceMutationStatus): ScanOutcome {
  if (status === "success") return "success";
  if (status === "already_registered") return "duplicate";
  return "error";
}

export const scanOutcomeLabels: Record<ScanOutcome, { title: string; guidance: string }> = {
  success: { title: "تمت العملية بنجاح", guidance: "يمكن متابعة مسح الطالب التالي." },
  duplicate: { title: "تم اكتشاف تسجيل مكرر", guidance: "لم يتم إنشاء سجل حضور جديد." },
  error: { title: "لم تكتمل العملية", guidance: "راجع الرسالة ثم صحح الرمز أو إعدادات الحصة وحاول مرة أخرى." },
};

export function scanStatusLabel(status?: string) {
  if (status === "late") return "متأخر";
  if (status === "present") return "حاضر";
  if (status === "excused") return "غياب بعذر";
  return status || "—";
}
