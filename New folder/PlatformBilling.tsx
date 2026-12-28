import { useState } from "react";
import {
  CreditCard,
  Download,
  Eye,
  Loader2,
  Plus,
  Power,
  Printer,
  Tags,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { canLoadPlatformData } from "../../../shared/platformAccess";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";

type OfferType =
  | "percentage"
  | "fixed"
  | "lesson_count"
  | "teacher_tier"
  | "package_price";
type TargetType = "all" | "organization" | "branch" | "student";
type TierDraft = {
  minTeachers: string;
  maxTeachers: string;
  discountType: "percentage" | "fixed";
  priceMode: "discount" | "final_price";
  value: string;
};
type RuleDraft = {
  branchId: string;
  educationalStage: string;
  grade: string;
  educationSystem: string;
  academicTrack: string;
  section: string;
  courseId: string;
  groupName: string;
  minTeachers: string;
  maxTeachers: string;
};
type OfferDraft = {
  name: string;
  description: string;
  code: string;
  offerType: OfferType;
  targetType: TargetType;
  targetId: string;
  percentage: string;
  fixedAmount: string;
  lessonLimit: string;
  priority: string;
  maxUses: string;
  validFrom: string;
  validUntil: string;
  allowOncePerStudent: boolean;
  stackable: boolean;
  tiers: TierDraft[];
  rules: RuleDraft[];
};

const blankTier = (): TierDraft => ({
  minTeachers: "1",
  maxTeachers: "",
  discountType: "fixed",
  priceMode: "final_price",
  value: "",
});
const blankRule = (): RuleDraft => ({
  branchId: "",
  educationalStage: "",
  grade: "",
  educationSystem: "",
  academicTrack: "",
  section: "",
  courseId: "",
  groupName: "",
  minTeachers: "",
  maxTeachers: "",
});
const blankOffer = (): OfferDraft => ({
  name: "",
  description: "",
  code: "",
  offerType: "percentage",
  targetType: "all",
  targetId: "",
  percentage: "",
  fixedAmount: "",
  lessonLimit: "",
  priority: "0",
  maxUses: "",
  validFrom: "",
  validUntil: "",
  allowOncePerStudent: true,
  stackable: false,
  tiers: [blankTier()],
  rules: [blankRule()],
});

function printPaymentReceipt(payment: {
  id: number;
  studentId: string;
  amount: string | number;
  paymentMethod: string | null;
  reference: string | null;
  paymentDate: Date | string;
  status: string | null;
}) {
  const popup = window.open("", "eduhub-receipt", "width=720,height=720");
  if (!popup) return;
  const safe = (value: unknown) =>
    String(value ?? "").replace(
      /[&<>\"']/g,
      character =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '\"': "&quot;",
          "'": "&#39;",
        })[character] || character
    );
  popup.document.write(
    `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>إيصال Edu Hub</title><style>body{font-family:Arial,sans-serif;padding:40px;color:#172033}h1{color:#164e63}.row{display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding:12px 0}</style></head><body><h1>إيصال دفع Edu Hub</h1><div class="row"><b>رقم العملية</b><span>${safe(payment.reference || `#${payment.id}`)}</span></div><div class="row"><b>الطالب</b><span>${safe(payment.studentId)}</span></div><div class="row"><b>المبلغ</b><span>${safe(payment.amount)} جنيه</span></div><div class="row"><b>طريقة الدفع</b><span>${safe(payment.paymentMethod || "غير محدد")}</span></div><div class="row"><b>التاريخ</b><span>${safe(new Date(payment.paymentDate).toLocaleString("ar-EG"))}</span></div><div class="row"><b>الحالة</b><span>${safe(payment.status || "غير محددة")}</span></div><script>window.onload=()=>window.print()</script></body></html>`
  );
  popup.document.close();
}

export default function PlatformBilling() {
  const { user, loading } = useAuth({
    redirectOnUnauthenticated: true,
    redirectPath: "/login",
  });
  const canLoadPlatform = canLoadPlatformData(user, loading);
  const platformQuery = { enabled: canLoadPlatform };
  const plans = trpc.platform.billing.plans.list.useQuery(
    undefined,
    platformQuery
  );
  const summary = trpc.platform.billing.summary.useQuery(
    undefined,
    platformQuery
  );
  const payments = trpc.platform.billing.payments.useQuery(
    { limit: 25 },
    platformQuery
  );
  const discounts = trpc.platform.billing.discounts.list.useQuery(
    undefined,
    platformQuery
  );
  const offers = trpc.platform.billing.offers.list.useQuery(
    undefined,
    platformQuery
  );
  const branches = trpc.platform.branches.list.useQuery({}, platformQuery);
  const courses = trpc.platform.billing.catalog.courses.useQuery(
    undefined,
    platformQuery
  );
  const stages = trpc.platform.billing.catalog.academicOptions.useQuery(
    { category: "stage" },
    platformQuery
  );
  const systems = trpc.platform.billing.catalog.academicOptions.useQuery(
    { category: "system" },
    platformQuery
  );
  const grades = trpc.platform.billing.catalog.academicOptions.useQuery(
    { category: "grade" },
    platformQuery
  );
  const tracks = trpc.platform.billing.catalog.academicOptions.useQuery(
    { category: "track" },
    platformQuery
  );
  const sections = trpc.platform.billing.catalog.academicOptions.useQuery(
    { category: "section" },
    platformQuery
  );
  const [plan, setPlan] = useState({
    name: "",
    code: "",
    price: "",
    durationDays: "30",
    lessonLimit: "0",
  });
  const [discount, setDiscount] = useState({
    code: "",
    value: "",
    discountType: "percentage" as "percentage" | "fixed",
  });
  const [offer, setOffer] = useState<OfferDraft>(blankOffer());
  const [editingOfferId, setEditingOfferId] = useState<number | null>(null);
  const [usageOfferId, setUsageOfferId] = useState<number | null>(null);
  const usage = trpc.platform.billing.offers.usage.useQuery(
    { offerId: usageOfferId || 1 },
    { enabled: Boolean(usageOfferId) && canLoadPlatform }
  );
  const refresh = () => {
    void plans.refetch();
    void discounts.refetch();
    void offers.refetch();
    void payments.refetch();
    void summary.refetch();
  };
  const createPlan = trpc.platform.billing.plans.create.useMutation({
    onSuccess: () => {
      toast.success("تم إنشاء الباقة");
      setPlan({
        name: "",
        code: "",
        price: "",
        durationDays: "30",
        lessonLimit: "0",
      });
      refresh();
    },
    onError: e => toast.error(e.message),
  });
  const createDiscount = trpc.platform.billing.discounts.create.useMutation({
    onSuccess: () => {
      toast.success("تم إنشاء كود الخصم");
      setDiscount({ code: "", value: "", discountType: "percentage" });
      refresh();
    },
    onError: e => toast.error(e.message),
  });
  const createOffer = trpc.platform.billing.offers.create.useMutation({
    onSuccess: () => {
      toast.success("تم إنشاء العرض");
      setOffer(blankOffer());
      setEditingOfferId(null);
      refresh();
    },
    onError: e => toast.error(e.message),
  });
  const updateOffer = trpc.platform.billing.offers.update.useMutation({
    onSuccess: () => {
      toast.success("تم تحديث العرض");
      setOffer(blankOffer());
      setEditingOfferId(null);
      refresh();
    },
    onError: e => toast.error(e.message),
  });
  const enableOffer = trpc.platform.billing.offers.enable.useMutation({
    onSuccess: refresh,
    onError: e => toast.error(e.message),
  });
  const disableOffer = trpc.platform.billing.offers.disable.useMutation({
    onSuccess: refresh,
    onError: e => toast.error(e.message),
  });
  const exportPayments = () => {
    const rows = payments.data ?? [];
    const csv = [
      "id,studentId,amount,paymentMethod,reference,paymentDate,status",
      ...rows.map(payment =>
        [
          payment.id,
          payment.studentId,
          payment.amount,
          payment.paymentMethod ?? "",
          payment.reference ?? "",
          new Date(payment.paymentDate).toISOString(),
          payment.status ?? "",
        ]
          .map(value => `"${String(value).replaceAll('"', '""')}"`)
          .join(",")
      ),
    ].join("\n");
    const blob = new Blob(["\\ufeff" + csv], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `eduhub-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const submitOffer = (event: React.FormEvent) => {
    event.preventDefault();
    const rules = offer.rules
      .filter(rule => Object.values(rule).some(Boolean))
      .map(rule => ({
        branchId: rule.branchId ? Number(rule.branchId) : null,
        educationalStage: rule.educationalStage || null,
        grade: rule.grade || null,
        educationSystem: rule.educationSystem || null,
        academicTrack: rule.academicTrack || null,
        section: rule.section || null,
        courseId: rule.courseId ? Number(rule.courseId) : null,
        groupName: rule.groupName || null,
        minTeachers: rule.minTeachers ? Number(rule.minTeachers) : null,
        maxTeachers: rule.maxTeachers ? Number(rule.maxTeachers) : null,
        oneTimePerStudent: offer.allowOncePerStudent,
        stackable: offer.stackable,
      }));
    const tiers = offer.tiers
      .filter(tier => tier.value)
      .map(tier => ({
        minTeachers: Number(tier.minTeachers),
        maxTeachers: tier.maxTeachers ? Number(tier.maxTeachers) : null,
        discountType: tier.discountType,
        priceMode: tier.priceMode,
        value: tier.value,
      }));
    const payload = {
      name: offer.name,
      description: offer.description || null,
      code: offer.code,
      offerType: offer.offerType,
      targetType: offer.targetType,
      targetId: offer.targetType === "all" ? null : Number(offer.targetId),
      percentage: offer.percentage || null,
      fixedAmount: offer.fixedAmount || null,
      lessonLimit: offer.lessonLimit ? Number(offer.lessonLimit) : null,
      priority: Number(offer.priority),
      maxUses: offer.maxUses ? Number(offer.maxUses) : null,
      validFrom: offer.validFrom
        ? new Date(`${offer.validFrom}T00:00:00`)
        : null,
      validUntil: offer.validUntil
        ? new Date(`${offer.validUntil}T23:59:59`)
        : null,
      allowOncePerStudent: offer.allowOncePerStudent,
      stackable: offer.stackable,
      tiers,
      rules,
    };
    if (editingOfferId) updateOffer.mutate({ ...payload, id: editingOfferId });
    else createOffer.mutate(payload);
  };
  const editExistingOffer = (
    entry: NonNullable<typeof offers.data>[number]
  ) => {
    const item = entry.offer;
    setEditingOfferId(item.id);
    setOffer({
      name: item.name,
      description: item.description || "",
      code: item.code,
      offerType: item.offerType as OfferType,
      targetType: item.targetType as TargetType,
      targetId: item.targetId ? String(item.targetId) : "",
      percentage: item.percentage ? String(item.percentage) : "",
      fixedAmount: item.fixedAmount ? String(item.fixedAmount) : "",
      lessonLimit: item.lessonLimit ? String(item.lessonLimit) : "",
      priority: String(item.priority),
      maxUses: item.maxUses ? String(item.maxUses) : "",
      validFrom: item.validFrom
        ? new Date(item.validFrom).toISOString().slice(0, 10)
        : "",
      validUntil: item.validUntil
        ? new Date(item.validUntil).toISOString().slice(0, 10)
        : "",
      allowOncePerStudent: item.allowOncePerStudent,
      stackable: item.stackable,
      tiers: entry.tiers.length
        ? entry.tiers.map(tier => ({
            minTeachers: String(tier.minTeachers),
            maxTeachers: tier.maxTeachers ? String(tier.maxTeachers) : "",
            discountType: tier.discountType,
            priceMode: tier.priceMode,
            value: String(tier.value),
          }))
        : [blankTier()],
      rules: entry.rules.length
        ? entry.rules.map(rule => ({
            branchId: rule.branchId ? String(rule.branchId) : "",
            educationalStage: rule.educationalStage || "",
            grade: rule.grade || "",
            educationSystem: rule.educationSystem || "",
            academicTrack: rule.academicTrack || "",
            section: rule.section || "",
            courseId: rule.courseId ? String(rule.courseId) : "",
            groupName: rule.groupName || "",
            minTeachers: rule.minTeachers ? String(rule.minTeachers) : "",
            maxTeachers: rule.maxTeachers ? String(rule.maxTeachers) : "",
          }))
        : [blankRule()],
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const optionList = (
    data: { optionKey: string; label: string }[] | undefined
  ) => data ?? [];
  return (
    <DashboardLayout>
      <main dir="rtl" className="edu-page mx-auto max-w-7xl space-y-5">
        <header>
          <p className="text-sm font-semibold text-primary">
            Edu Hub / الفوترة
          </p>
          <h1 className="edu-page-title mt-1 font-bold">
            الباقات والخصومات والعروض
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            تُحسب الأهلية والسعر النهائي من الخادم، ويُحفظ السعر المطبق داخل
            الاشتراك عند التأكيد.
          </p>
        </header>
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">
                المدفوعات المكتملة
              </p>
              <p className="mt-1 text-2xl font-bold">
                {summary.data?.completedPayments ?? "—"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">المحصّل</p>
              <p className="mt-1 text-2xl font-bold">
                {summary.data?.collectedAmount ?? "—"} جنيه
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">الاشتراكات النشطة</p>
              <p className="mt-1 text-2xl font-bold">
                {summary.data?.activeSubscriptions ?? "—"}
              </p>
            </CardContent>
          </Card>
        </div>
        <div className="grid gap-5 xl:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-primary" />
                باقة اشتراك
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                className="grid gap-3 sm:grid-cols-2"
                onSubmit={e => {
                  e.preventDefault();
                  createPlan.mutate({
                    ...plan,
                    durationDays: Number(plan.durationDays),
                    lessonLimit: Number(plan.lessonLimit),
                  });
                }}
              >
                <Label>الاسم</Label>
                <Input
                  required
                  value={plan.name}
                  onChange={e => setPlan({ ...plan, name: e.target.value })}
                />
                <Label>الكود</Label>
                <Input
                  required
                  dir="ltr"
                  value={plan.code}
                  onChange={e => setPlan({ ...plan, code: e.target.value })}
                />
                <Label>السعر</Label>
                <Input
                  required
                  dir="ltr"
                  value={plan.price}
                  onChange={e => setPlan({ ...plan, price: e.target.value })}
                />
                <Label>المدة بالأيام</Label>
                <Input
                  required
                  type="number"
                  min="1"
                  value={plan.durationDays}
                  onChange={e =>
                    setPlan({ ...plan, durationDays: e.target.value })
                  }
                />
                <Label>حد الحصص</Label>
                <Input
                  required
                  type="number"
                  min="0"
                  value={plan.lessonLimit}
                  onChange={e =>
                    setPlan({ ...plan, lessonLimit: e.target.value })
                  }
                />
                <Button
                  type="submit"
                  disabled={createPlan.isPending}
                  className="sm:col-span-2"
                >
                  إنشاء باقة
                </Button>
              </form>
              <div className="mt-5 space-y-2">
                {plans.data?.map(item => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border p-3 text-sm"
                  >
                    <span>
                      {item.name} · {item.durationDays} يوم
                    </span>
                    <strong>{item.price} جنيه</strong>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>كود خصم</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                className="grid gap-3 sm:grid-cols-2"
                onSubmit={e => {
                  e.preventDefault();
                  createDiscount.mutate({ ...discount });
                }}
              >
                <Label>الكود</Label>
                <Input
                  required
                  dir="ltr"
                  value={discount.code}
                  onChange={e =>
                    setDiscount({ ...discount, code: e.target.value })
                  }
                />
                <Label>نوع الخصم</Label>
                <select
                  className="h-10 rounded-xl border bg-background px-3"
                  value={discount.discountType}
                  onChange={e =>
                    setDiscount({
                      ...discount,
                      discountType: e.target.value as "percentage" | "fixed",
                    })
                  }
                >
                  <option value="percentage">نسبة مئوية</option>
                  <option value="fixed">قيمة ثابتة</option>
                </select>
                <Label>القيمة</Label>
                <Input
                  required
                  dir="ltr"
                  value={discount.value}
                  onChange={e =>
                    setDiscount({ ...discount, value: e.target.value })
                  }
                />
                <Button
                  type="submit"
                  disabled={createDiscount.isPending}
                  className="sm:col-span-2"
                >
                  إنشاء كود
                </Button>
              </form>
              <div className="mt-5 space-y-2">
                {discounts.data?.map(item => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border p-3 text-sm"
                  >
                    <span dir="ltr">{item.code}</span>
                    <strong>
                      {item.value}
                      {item.discountType === "percentage" ? "%" : " جنيه"}
                    </strong>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tags className="h-5 w-5 text-primary" />
                {editingOfferId ? "تعديل العرض" : "عرض ديناميكي"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={submitOffer}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label>اسم العرض</Label>
                    <Input
                      required
                      value={offer.name}
                      onChange={e =>
                        setOffer({ ...offer, name: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label>الكود</Label>
                    <Input
                      required
                      dir="ltr"
                      value={offer.code}
                      onChange={e =>
                        setOffer({ ...offer, code: e.target.value })
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>الوصف</Label>
                    <Input
                      value={offer.description}
                      onChange={e =>
                        setOffer({ ...offer, description: e.target.value })
                      }
                      placeholder="مثال: اختر 5 مدرسين بسعر مخفض"
                    />
                  </div>
                  <div>
                    <Label>نوع العرض</Label>
                    <select
                      className="h-10 w-full rounded-xl border bg-background px-3"
                      value={offer.offerType}
                      onChange={e =>
                        setOffer({
                          ...offer,
                          offerType: e.target.value as OfferType,
                        })
                      }
                    >
                      <option value="percentage">خصم نسبة</option>
                      <option value="fixed">خصم ثابت</option>
                      <option value="lesson_count">حد حصص</option>
                      <option value="package_price">سعر باقة ثابت</option>
                      <option value="teacher_tier">شرائح عدد المدرسين</option>
                    </select>
                  </div>
                  <div>
                    <Label>الأولوية</Label>
                    <Input
                      type="number"
                      min="0"
                      value={offer.priority}
                      onChange={e =>
                        setOffer({ ...offer, priority: e.target.value })
                      }
                    />
                  </div>
                  {offer.offerType === "percentage" && (
                    <div>
                      <Label>النسبة %</Label>
                      <Input
                        required
                        dir="ltr"
                        value={offer.percentage}
                        onChange={e =>
                          setOffer({ ...offer, percentage: e.target.value })
                        }
                      />
                    </div>
                  )}
                  {["fixed", "package_price"].includes(offer.offerType) && (
                    <div>
                      <Label>القيمة / السعر</Label>
                      <Input
                        required
                        dir="ltr"
                        value={offer.fixedAmount}
                        onChange={e =>
                          setOffer({ ...offer, fixedAmount: e.target.value })
                        }
                      />
                    </div>
                  )}
                  {offer.offerType === "lesson_count" && (
                    <div>
                      <Label>عدد الحصص</Label>
                      <Input
                        required
                        type="number"
                        min="1"
                        value={offer.lessonLimit}
                        onChange={e =>
                          setOffer({ ...offer, lessonLimit: e.target.value })
                        }
                      />
                    </div>
                  )}
                </div>
                <div className="rounded-xl border bg-muted/30 p-3">
                  <p className="mb-3 text-sm font-semibold">
                    تحديد الفئة المستهدفة
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>نوع الاستهداف</Label>
                      <select
                        className="h-10 w-full rounded-xl border bg-background px-3"
                        value={offer.targetType}
                        onChange={e =>
                          setOffer({
                            ...offer,
                            targetType: e.target.value as TargetType,
                          })
                        }
                      >
                        <option value="all">كل الطلاب</option>
                        <option value="organization">منظمة</option>
                        <option value="branch">فرع</option>
                        <option value="student">طالب محدد</option>
                      </select>
                    </div>
                    {offer.targetType !== "all" && (
                      <div>
                        <Label>معرّف الاستهداف</Label>
                        <Input
                          required
                          type="number"
                          min="1"
                          value={offer.targetId}
                          onChange={e =>
                            setOffer({ ...offer, targetId: e.target.value })
                          }
                        />
                      </div>
                    )}
                    <div>
                      <Label>الفرع الأكاديمي</Label>
                      <select
                        className="h-10 w-full rounded-xl border bg-background px-3"
                        value={offer.rules[0]?.branchId || ""}
                        onChange={e =>
                          setOffer({
                            ...offer,
                            rules: [
                              { ...offer.rules[0], branchId: e.target.value },
                            ],
                          })
                        }
                      >
                        <option value="">كل الفروع</option>
                        {branches.data?.map(branch => (
                          <option key={branch.id} value={branch.id}>
                            {branch.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>المرحلة</Label>
                      <select
                        className="h-10 w-full rounded-xl border bg-background px-3"
                        value={offer.rules[0]?.educationalStage || ""}
                        onChange={e =>
                          setOffer({
                            ...offer,
                            rules: [
                              {
                                ...offer.rules[0],
                                educationalStage: e.target.value,
                              },
                            ],
                          })
                        }
                      >
                        <option value="">كل المراحل</option>
                        {optionList(stages.data).map((item, index) => (
                          <option
                            key={`${index}-${item.optionKey}`}
                            value={item.optionKey}
                          >
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>الصف</Label>
                      <select
                        className="h-10 w-full rounded-xl border bg-background px-3"
                        value={offer.rules[0]?.grade || ""}
                        onChange={e =>
                          setOffer({
                            ...offer,
                            rules: [
                              { ...offer.rules[0], grade: e.target.value },
                            ],
                          })
                        }
                      >
                        <option value="">كل الصفوف</option>
                        {optionList(grades.data).map((item, index) => (
                          <option
                            key={`${index}-${item.optionKey}`}
                            value={item.optionKey}
                          >
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>النظام</Label>
                      <select
                        className="h-10 w-full rounded-xl border bg-background px-3"
                        value={offer.rules[0]?.educationSystem || ""}
                        onChange={e =>
                          setOffer({
                            ...offer,
                            rules: [
                              {
                                ...offer.rules[0],
                                educationSystem: e.target.value,
                              },
                            ],
                          })
                        }
                      >
                        <option value="">كل الأنظمة</option>
                        {optionList(systems.data).map((item, index) => (
                          <option
                            key={`${index}-${item.optionKey}`}
                            value={item.optionKey}
                          >
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>التخصص</Label>
                      <select
                        className="h-10 w-full rounded-xl border bg-background px-3"
                        value={offer.rules[0]?.academicTrack || ""}
                        onChange={e =>
                          setOffer({
                            ...offer,
                            rules: [
                              {
                                ...offer.rules[0],
                                academicTrack: e.target.value,
                              },
                            ],
                          })
                        }
                      >
                        <option value="">كل التخصصات</option>
                        {optionList(tracks.data).map((item, index) => (
                          <option
                            key={`${index}-${item.optionKey}`}
                            value={item.optionKey}
                          >
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>الشعبة / الفصل</Label>
                      <select
                        className="h-10 w-full rounded-xl border bg-background px-3"
                        value={offer.rules[0]?.section || ""}
                        onChange={e =>
                          setOffer({
                            ...offer,
                            rules: [
                              { ...offer.rules[0], section: e.target.value },
                            ],
                          })
                        }
                      >
                        <option value="">كل الشعب</option>
                        {optionList(sections.data).map((item, index) => (
                          <option
                            key={`${index}-${item.optionKey}`}
                            value={item.optionKey}
                          >
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>المادة</Label>
                      <select
                        className="h-10 w-full rounded-xl border bg-background px-3"
                        value={offer.rules[0]?.courseId || ""}
                        onChange={e =>
                          setOffer({
                            ...offer,
                            rules: [
                              { ...offer.rules[0], courseId: e.target.value },
                            ],
                          })
                        }
                      >
                        <option value="">كل المواد</option>
                        {courses.data?.map(course => (
                          <option key={course.id} value={course.id}>
                            {course.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>المجموعة</Label>
                      <Input
                        value={offer.rules[0]?.groupName || ""}
                        onChange={e =>
                          setOffer({
                            ...offer,
                            rules: [
                              { ...offer.rules[0], groupName: e.target.value },
                            ],
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
                {(offer.offerType === "teacher_tier" ||
                  offer.offerType === "package_price") && (
                  <div className="rounded-xl border bg-primary/5 p-3">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-sm font-semibold">
                        شرائح السعر حسب عدد المدرسين
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setOffer({
                            ...offer,
                            tiers: [...offer.tiers, blankTier()],
                          })
                        }
                      >
                        <Plus className="ml-1 h-4 w-4" />
                        شريحة
                      </Button>
                    </div>
                    <div className="space-y-2">
                      {offer.tiers.map((tier, index) => (
                        <div key={index} className="grid gap-2 sm:grid-cols-5">
                          <Input
                            aria-label="الحد الأدنى"
                            type="number"
                            min="1"
                            placeholder="من مدرس"
                            value={tier.minTeachers}
                            onChange={e =>
                              setOffer({
                                ...offer,
                                tiers: offer.tiers.map((item, i) =>
                                  i === index
                                    ? { ...item, minTeachers: e.target.value }
                                    : item
                                ),
                              })
                            }
                          />
                          <Input
                            aria-label="الحد الأقصى"
                            type="number"
                            min="1"
                            placeholder="إلى مدرس"
                            value={tier.maxTeachers}
                            onChange={e =>
                              setOffer({
                                ...offer,
                                tiers: offer.tiers.map((item, i) =>
                                  i === index
                                    ? { ...item, maxTeachers: e.target.value }
                                    : item
                                ),
                              })
                            }
                          />
                          <select
                            className="h-10 rounded-xl border bg-background px-2"
                            value={tier.priceMode}
                            onChange={e =>
                              setOffer({
                                ...offer,
                                tiers: offer.tiers.map((item, i) =>
                                  i === index
                                    ? {
                                        ...item,
                                        priceMode: e.target
                                          .value as TierDraft["priceMode"],
                                      }
                                    : item
                                ),
                              })
                            }
                          >
                            <option value="final_price">سعر نهائي</option>
                            <option value="discount">خصم</option>
                          </select>
                          <select
                            className="h-10 rounded-xl border bg-background px-2"
                            value={tier.discountType}
                            onChange={e =>
                              setOffer({
                                ...offer,
                                tiers: offer.tiers.map((item, i) =>
                                  i === index
                                    ? {
                                        ...item,
                                        discountType: e.target
                                          .value as TierDraft["discountType"],
                                      }
                                    : item
                                ),
                              })
                            }
                          >
                            <option value="fixed">جنيه</option>
                            <option value="percentage">%</option>
                          </select>
                          <div className="flex gap-2">
                            <Input
                              required
                              dir="ltr"
                              placeholder="القيمة"
                              value={tier.value}
                              onChange={e =>
                                setOffer({
                                  ...offer,
                                  tiers: offer.tiers.map((item, i) =>
                                    i === index
                                      ? { ...item, value: e.target.value }
                                      : item
                                  ),
                                })
                              }
                            />
                            {offer.tiers.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() =>
                                  setOffer({
                                    ...offer,
                                    tiers: offer.tiers.filter(
                                      (_, i) => i !== index
                                    ),
                                  })
                                }
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label>الحد الأقصى للاستخدام</Label>
                    <Input
                      type="number"
                      min="1"
                      value={offer.maxUses}
                      onChange={e =>
                        setOffer({ ...offer, maxUses: e.target.value })
                      }
                    />
                  </div>
                  <div className="flex items-end gap-4 pb-2 text-sm">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={offer.allowOncePerStudent}
                        onChange={e =>
                          setOffer({
                            ...offer,
                            allowOncePerStudent: e.target.checked,
                          })
                        }
                      />
                      مرة واحدة لكل طالب
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={offer.stackable}
                        onChange={e =>
                          setOffer({ ...offer, stackable: e.target.checked })
                        }
                      />
                      قابل للجمع
                    </label>
                  </div>
                  <div>
                    <Label>يبدأ في</Label>
                    <Input
                      type="date"
                      value={offer.validFrom}
                      onChange={e =>
                        setOffer({ ...offer, validFrom: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label>ينتهي في</Label>
                    <Input
                      type="date"
                      value={offer.validUntil}
                      onChange={e =>
                        setOffer({ ...offer, validUntil: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    disabled={createOffer.isPending || updateOffer.isPending}
                  >
                    {createOffer.isPending || updateOffer.isPending ? (
                      <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="ml-2 h-4 w-4" />
                    )}
                    {editingOfferId ? "حفظ التعديل" : "إنشاء عرض"}
                  </Button>
                  {editingOfferId && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setEditingOfferId(null);
                        setOffer(blankOffer());
                      }}
                    >
                      إلغاء
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>العروض الحالية</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {offers.data?.map(entry => (
                <div
                  key={entry.offer.id}
                  className="rounded-xl border p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong>{entry.offer.name}</strong>
                      <span className="mr-2 text-muted-foreground" dir="ltr">
                        {entry.offer.code}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-1 text-xs ${entry.offer.active ? "bg-emerald-500/10 text-emerald-700" : "bg-muted text-muted-foreground"}`}
                      >
                        {entry.offer.active ? "مفعل" : "معطل"}
                      </span>
                      <strong>
                        {entry.offer.usedCount}
                        {entry.offer.maxUses ? `/${entry.offer.maxUses}` : ""}
                      </strong>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {entry.offer.description || "بدون وصف"} ·{" "}
                    {entry.tiers.length
                      ? `${entry.tiers.length} شرائح`
                      : "بدون شرائح"}{" "}
                    ·{" "}
                    {entry.rules.length
                      ? `${entry.rules.length} قواعد استهداف`
                      : "كل الطلاب"}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => editExistingOffer(entry)}
                    >
                      تعديل
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setUsageOfferId(entry.offer.id)}
                    >
                      <Eye className="ml-1 h-4 w-4" />
                      الاستخدام
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        entry.offer.active
                          ? disableOffer.mutate({ id: entry.offer.id })
                          : enableOffer.mutate({ id: entry.offer.id })
                      }
                    >
                      <Power className="ml-1 h-4 w-4" />
                      {entry.offer.active ? "تعطيل" : "تفعيل"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            {usageOfferId && (
              <div className="mt-4 rounded-xl bg-muted/40 p-4">
                <div className="flex items-center justify-between">
                  <strong>طلاب استخدموا العرض #{usageOfferId}</strong>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setUsageOfferId(null)}
                  >
                    إغلاق
                  </Button>
                </div>
                <div className="mt-2 space-y-1 text-sm">
                  {usage.data?.map(item => (
                    <div
                      key={item.id}
                      className="flex justify-between border-b py-2"
                    >
                      <span>{item.studentId}</span>
                      <span className="text-muted-foreground">
                        {new Date(item.usedAt).toLocaleString("ar-EG")}
                      </span>
                    </div>
                  ))}
                  {!usage.data?.length && (
                    <p className="text-muted-foreground">
                      لا يوجد استخدام مسجل.
                    </p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>آخر المدفوعات</CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={exportPayments}
                disabled={!payments.data?.length}
              >
                <Download className="ml-1 h-4 w-4" />
                تصدير CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {payments.data?.map(payment => (
                <div
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm"
                >
                  <span dir="ltr">{payment.reference || `#${payment.id}`}</span>
                  <span>{payment.amount} جنيه</span>
                  <span className="text-muted-foreground">
                    {payment.status}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => printPaymentReceipt(payment)}
                  >
                    <Printer className="ml-1 h-4 w-4" />
                    إيصال
                  </Button>
                </div>
              ))}
              {!payments.data?.length && (
                <p className="py-5 text-center text-sm text-muted-foreground">
                  لا توجد مدفوعات مسجلة بعد.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </main>
    </DashboardLayout>
  );
}
