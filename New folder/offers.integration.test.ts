import { describe, expect, it, vi, afterEach } from "vitest";
import { educationRouter } from "./education";
import * as coreDb from "./db";
import type { TrpcContext } from "./_core/context";

type User = NonNullable<TrpcContext["user"]>;
const student = { id: 41, studentId: "ST-41", fullName: "طالب تجريبي", registrationStatus: "active", branchId: 3, educationalStage: "secondary", grade: "second", educationSystem: "general", academicTrack: "science", class: "A", group: "G1" } as any;
const plan = { id: 9, code: "MONTHLY", name: "الباقة الشهرية", price: "750.00", active: true } as any;
const offer = { id: 18, name: "باقة خمسة مدرسين", code: "FIVE", offerType: "teacher_tier", targetType: "all", targetId: null, percentage: null, fixedAmount: null, lessonLimit: null, validFrom: null, validUntil: null, priority: 10, maxUses: 100, usedCount: 2, allowOncePerStudent: true, stackable: false, active: true } as any;
const tier = { id: 1, offerId: 18, minTeachers: 5, maxTeachers: 5, discountType: "fixed", priceMode: "final_price", value: "500.00" } as any;

function caller(role: User["role"] = "admin") {
  const ctx: TrpcContext = { user: { id: 7, openId: `${role}-offers`, name: role, email: null, loginMethod: "test", role, accountStatus: "active", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"] };
  return educationRouter.createCaller(ctx);
}

const selections = [1, 2, 3, 4, 5].map((teacherId) => ({ teacherId, courseId: teacherId, scheduleId: teacherId }));

afterEach(() => vi.restoreAllMocks());

describe("dynamic offer integration", () => {
  it("calculates a fixed package price as a stable pricing snapshot", async () => {
    await expect(coreDb.calculateOfferPrice({ planPrice: "750", offer: { ...offer, offerType: "package_price", fixedAmount: "500" }, tier: undefined })).resolves.toEqual({ grossAmount: "750.00", discountAmount: "250.00", finalAmount: "500.00" });
  });

  it("quotes only an eligible tier for the selected teacher count", async () => {
    vi.spyOn(coreDb, "getSubscriptionPlan").mockResolvedValue(plan);
    vi.spyOn(coreDb, "validateStudentSubscriptionSelections").mockResolvedValue(undefined);
    vi.spyOn(coreDb, "getEligibleOffers").mockResolvedValue([offer]);
    vi.spyOn(coreDb, "listOfferTiers").mockResolvedValue([tier]);
    vi.spyOn(coreDb, "calculateOfferPrice").mockResolvedValue({ grossAmount: "750.00", discountAmount: "250.00", finalAmount: "500.00" });
    const quote = await caller().subscriptions.quote({ studentId: student.studentId, planId: plan.id, offerId: offer.id, selections });
    expect(quote.pricing.finalAmount).toBe("500.00");
    expect(quote.tier).toMatchObject({ minTeachers: 5, priceMode: "final_price" });
  });

  it("passes the validated teacher, subject, and schedule selections into redemption", async () => {
    vi.spyOn(coreDb, "getStudentByStudentId").mockResolvedValue(student);
    vi.spyOn(coreDb, "getSubscriptionPlan").mockResolvedValue(plan);
    vi.spyOn(coreDb, "validateStudentSubscriptionSelections").mockResolvedValue(undefined);
    vi.spyOn(coreDb, "getEligibleOffers").mockResolvedValue([offer]);
    vi.spyOn(coreDb, "listOfferTiers").mockResolvedValue([tier]);
    vi.spyOn(coreDb, "calculateOfferPrice").mockResolvedValue({ grossAmount: "750.00", discountAmount: "250.00", finalAmount: "500.00" });
    const redeem = vi.spyOn(coreDb, "redeemOfferAndSubscription").mockResolvedValue({ id: 55 } as any);
    await caller().subscriptions.activate({ studentId: student.studentId, planId: plan.id, offerId: offer.id, selections, paymentMethod: "cash", startsAt: new Date("2026-08-24T00:00:00Z"), endsAt: new Date("2026-09-23T00:00:00Z") });
    expect(redeem).toHaveBeenCalledWith(expect.objectContaining({ offerId: offer.id, selections, pricing: { grossAmount: "750.00", discountAmount: "250.00", finalAmount: "500.00" } }));
  });

  it("blocks a second use when the backend reports duplicate offer usage", async () => {
    vi.spyOn(coreDb, "getStudentByStudentId").mockResolvedValue(student);
    vi.spyOn(coreDb, "getSubscriptionPlan").mockResolvedValue(plan);
    vi.spyOn(coreDb, "validateStudentSubscriptionSelections").mockResolvedValue(undefined);
    vi.spyOn(coreDb, "getEligibleOffers").mockResolvedValue([offer]);
    vi.spyOn(coreDb, "listOfferTiers").mockResolvedValue([tier]);
    vi.spyOn(coreDb, "calculateOfferPrice").mockResolvedValue({ grossAmount: "750.00", discountAmount: "250.00", finalAmount: "500.00" });
    vi.spyOn(coreDb, "redeemOfferAndSubscription").mockRejectedValue(new Error("OFFER_ALREADY_USED"));
    await expect(caller().subscriptions.activate({ studentId: student.studentId, planId: plan.id, offerId: offer.id, selections, paymentMethod: "cash", startsAt: new Date("2026-08-24T00:00:00Z"), endsAt: new Date("2026-09-23T00:00:00Z") })).rejects.toThrow("لا يمكن للطالب استخدام هذا العرض مرة أخرى");
  });
});
