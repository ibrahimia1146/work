import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  decimal,
  date,
  boolean,
  uniqueIndex,
  index,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Stable local identifier retained for legacy data and session subjects. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  username: varchar("username", { length: 120 }).unique(),
  passwordHash: text("passwordHash"),
  sessionVersion: int("sessionVersion").default(0).notNull(),
  name: text("name"),
  email: varchar("email", { length: 320 }).unique(),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin", "platform_owner"])
    .default("user")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  accountStatus: mysqlEnum("accountStatus", ["active", "disabled", "suspended"])
    .default("active")
    .notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const organizations = mysqlTable("organizations", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  code: varchar("code", { length: 80 }).notNull().unique(),
  status: mysqlEnum("status", ["active", "inactive", "suspended"])
    .default("active")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = typeof organizations.$inferInsert;

export const branches = mysqlTable(
  "branches",
  {
    id: int("id").autoincrement().primaryKey(),
    organizationId: int("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 180 }).notNull(),
    code: varchar("code", { length: 80 }).notNull(),
    address: text("address"),
    phone: varchar("phone", { length: 30 }),
    email: varchar("email", { length: 320 }),
    status: mysqlEnum("status", ["active", "inactive"])
      .default("active")
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    organizationCodeUnique: uniqueIndex("branch_organization_code_unique").on(
      table.organizationId,
      table.code
    ),
  })
);
export type Branch = typeof branches.$inferSelect;
export type InsertBranch = typeof branches.$inferInsert;

export const rooms = mysqlTable(
  "rooms",
  {
    id: int("id").autoincrement().primaryKey(),
    branchId: int("branchId")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 180 }).notNull(),
    roomNumber: varchar("roomNumber", { length: 80 }),
    capacity: int("capacity").default(1).notNull(),
    status: mysqlEnum("status", ["available", "inactive"])
      .default("available")
      .notNull(),
    description: text("description"),
    equipment: text("equipment"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    branchRoomUnique: uniqueIndex("branch_room_name_unique").on(
      table.branchId,
      table.name
    ),
    branchStatusIndex: index("room_branch_status_idx").on(
      table.branchId,
      table.status
    ),
  })
);
export type Room = typeof rooms.$inferSelect;
export type InsertRoom = typeof rooms.$inferInsert;

// Students table - synced from Google Sheets
export const students = mysqlTable("students", {
  id: int("id").autoincrement().primaryKey(),
  studentId: varchar("studentId", { length: 50 }).notNull().unique(),
  fullName: varchar("fullName", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 20 }),
  parentPhone: varchar("parentPhone", { length: 20 }),
  email: varchar("email", { length: 255 }),
  educationalStage: varchar("educationalStage", { length: 50 }),
  grade: varchar("grade", { length: 100 }),
  educationSystem: varchar("educationSystem", { length: 100 }),
  academicTrack: varchar("academicTrack", { length: 100 }),
  branchId: int("branchId").references(() => branches.id, {
    onDelete: "set null",
  }),
  idScanData: text("idScanData"),
  registrationStatus: mysqlEnum("registrationStatus", ["active", "inactive"])
    .default("active")
    .notNull(),
  class: varchar("class", { length: 50 }),
  group: varchar("group", { length: 50 }),
  teacher: varchar("teacher", { length: 255 }),
  birthDate: date("birthDate"),
  address: text("address"),
  profilePhoto: text("profilePhoto"), // URL to photo
  subscriptionStatus: mysqlEnum("subscriptionStatus", [
    "active",
    "expiring_soon",
    "expired",
  ]).default("active"),
  subscriptionExpiry: date("subscriptionExpiry"),
  remainingBalance: decimal("remainingBalance", {
    precision: 10,
    scale: 2,
  }).default("0"),
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Student = typeof students.$inferSelect;
export type InsertStudent = typeof students.$inferInsert;

// Attendance table
export const attendance = mysqlTable(
  "attendance",
  {
    id: int("id").autoincrement().primaryKey(),
    studentId: varchar("studentId", { length: 50 }).notNull(),
    studentName: varchar("studentName", { length: 255 }).notNull(),
    date: date("date").notNull(),
    day: varchar("day", { length: 40 }).notNull(),
    checkInTime: timestamp("checkInTime").defaultNow().notNull(),
    checkOutTime: timestamp("checkOutTime"),
    time: timestamp("time").defaultNow().notNull(),
    status: mysqlEnum("status", ["present", "absent", "late", "excused"])
      .default("present")
      .notNull(),
    device: varchar("device", { length: 100 }),
    operator: varchar("operator", { length: 255 }),
    notes: text("notes"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
    attendanceKey: varchar("attendanceKey", { length: 180 }).notNull(),
    lessonId: int("lessonId"),
    attendanceSessionId: int("attendanceSessionId"),
    teacherId: int("teacherId"),
    courseId: int("courseId"),
    section: varchar("section", { length: 100 }),
    groupName: varchar("groupName", { length: 120 }),
    roomId: int("roomId").references(() => rooms.id, { onDelete: "set null" }),
    scheduledStartTime: varchar("scheduledStartTime", { length: 5 }),
    scheduledEndTime: varchar("scheduledEndTime", { length: 5 }),
    subscriptionStatus: mysqlEnum("subscriptionStatus", [
      "active",
      "expiring_soon",
      "expired",
    ]),
    priceSnapshot: decimal("priceSnapshot", { precision: 10, scale: 2 }),
    lateMinutes: int("lateMinutes").default(0).notNull(),
  },
  table => ({
    attendanceKeyUnique: uniqueIndex("attendance_key_unique").on(
      table.attendanceKey
    ),
    attendanceDateIndex: index("attendance_date_idx").on(table.date),
  })
);

export type Attendance = typeof attendance.$inferSelect;
export type InsertAttendance = typeof attendance.$inferInsert;

// Teacher, course, lesson, schedule, quota, and relationship tables.
export const teachers = mysqlTable("teachers", {
  id: int("id").autoincrement().primaryKey(),
  fullName: varchar("fullName", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 20 }),
  email: varchar("email", { length: 255 }),
  username: varchar("username", { length: 120 }).unique(),
  profilePhoto: text("profilePhoto"),
  accountStatus: mysqlEnum("accountStatus", ["active", "disabled", "suspended"])
    .default("active")
    .notNull(),
  defaultLessonPrice: decimal("defaultLessonPrice", { precision: 10, scale: 2 })
    .default("0")
    .notNull(),
  monthlyLessonLimit: int("monthlyLessonLimit").default(0).notNull(),
  extraLessons: int("extraLessons").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Teacher = typeof teachers.$inferSelect;
export type InsertTeacher = typeof teachers.$inferInsert;

export const courses = mysqlTable("courses", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  code: varchar("code", { length: 80 }).unique(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Course = typeof courses.$inferSelect;
export type InsertCourse = typeof courses.$inferInsert;

export const teacherAssignments = mysqlTable(
  "teacherAssignments",
  {
    id: int("id").autoincrement().primaryKey(),
    teacherId: int("teacherId")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    courseId: int("courseId")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    educationalStage: varchar("educationalStage", { length: 50 }).notNull(),
    grade: varchar("grade", { length: 100 }).notNull(),
    educationSystem: varchar("educationSystem", { length: 100 }),
    academicTrack: varchar("academicTrack", { length: 100 }),
    section: varchar("section", { length: 100 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    assignmentUnique: uniqueIndex("teacher_assignment_unique").on(
      table.teacherId,
      table.courseId,
      table.grade,
      table.section
    ),
  })
);
export type TeacherAssignment = typeof teacherAssignments.$inferSelect;
export type InsertTeacherAssignment = typeof teacherAssignments.$inferInsert;

export const teacherSchedules = mysqlTable(
  "teacherSchedules",
  {
    id: int("id").autoincrement().primaryKey(),
    teacherId: int("teacherId")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    dayOfWeek: int("dayOfWeek").notNull(),
    startTime: varchar("startTime", { length: 5 }).notNull(),
    endTime: varchar("endTime", { length: 5 }).notNull(),
    active: boolean("active").default(true).notNull(),
  },
  table => ({
    scheduleIndex: index("teacher_schedule_idx").on(
      table.teacherId,
      table.dayOfWeek
    ),
  })
);
export type TeacherSchedule = typeof teacherSchedules.$inferSelect;
export type InsertTeacherSchedule = typeof teacherSchedules.$inferInsert;

export const lessons = mysqlTable(
  "lessons",
  {
    id: int("id").autoincrement().primaryKey(),
    teacherId: int("teacherId")
      .notNull()
      .references(() => teachers.id, { onDelete: "restrict" }),
    courseId: int("courseId")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    lessonDate: date("lessonDate").notNull(),
    dayOfWeek: int("dayOfWeek"),
    startTime: varchar("startTime", { length: 5 }).notNull(),
    endTime: varchar("endTime", { length: 5 }).notNull(),
    gracePeriod: int("gracePeriod").default(0).notNull(),
    priceSnapshot: decimal("priceSnapshot", {
      precision: 10,
      scale: 2,
    }).notNull(),
    educationalStage: varchar("educationalStage", { length: 50 }).notNull(),
    grade: varchar("grade", { length: 100 }).notNull(),
    educationSystem: varchar("educationSystem", { length: 100 }),
    academicTrack: varchar("academicTrack", { length: 100 }),
    section: varchar("section", { length: 100 }),
    groupName: varchar("groupName", { length: 120 }),
    maxStudents: int("maxStudents"),
    branchId: int("branchId").references(() => branches.id, {
      onDelete: "set null",
    }),
    roomId: int("roomId").references(() => rooms.id, { onDelete: "set null" }),
    status: mysqlEnum("status", [
      "scheduled",
      "in_progress",
      "completed",
      "cancelled",
    ])
      .default("scheduled")
      .notNull(),
    quotaApplied: boolean("quotaApplied").default(false).notNull(),
    cancellationReason: text("cancellationReason"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    lessonDateIndex: index("lesson_date_idx").on(
      table.lessonDate,
      table.status
    ),
    lessonWeekdayIndex: index("lesson_weekday_idx").on(
      table.dayOfWeek,
      table.status
    ),
    teacherDateIndex: index("lesson_teacher_date_idx").on(
      table.teacherId,
      table.lessonDate
    ),
    roomDateIndex: index("lesson_room_date_idx").on(
      table.roomId,
      table.lessonDate
    ),
    branchDateIndex: index("lesson_branch_date_idx").on(
      table.branchId,
      table.lessonDate
    ),
  })
);
export type Lesson = typeof lessons.$inferSelect;
export type InsertLesson = typeof lessons.$inferInsert;

export const lessonStudents = mysqlTable(
  "lessonStudents",
  {
    id: int("id").autoincrement().primaryKey(),
    lessonId: int("lessonId")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    studentId: varchar("studentId", { length: 50 }).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    lessonStudentUnique: uniqueIndex("lesson_student_unique").on(
      table.lessonId,
      table.studentId
    ),
    studentLessonIndex: index("student_lesson_idx").on(table.studentId),
  })
);
export type LessonStudent = typeof lessonStudents.$inferSelect;
export type InsertLessonStudent = typeof lessonStudents.$inferInsert;

export const teacherQuotas = mysqlTable(
  "teacherQuotas",
  {
    id: int("id").autoincrement().primaryKey(),
    teacherId: int("teacherId")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    month: varchar("month", { length: 7 }).notNull(),
    monthlyLimit: int("monthlyLimit").default(0).notNull(),
    extraLessons: int("extraLessons").default(0).notNull(),
    usedLessons: int("usedLessons").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    teacherMonthUnique: uniqueIndex("teacher_quota_month_unique").on(
      table.teacherId,
      table.month
    ),
  })
);
export type TeacherQuota = typeof teacherQuotas.$inferSelect;
export type InsertTeacherQuota = typeof teacherQuotas.$inferInsert;

export const academicOptions = mysqlTable(
  "academicOptions",
  {
    id: int("id").autoincrement().primaryKey(),
    category: mysqlEnum("category", [
      "stage",
      "system",
      "grade",
      "track",
      "section",
    ]).notNull(),
    parentKey: varchar("parentKey", { length: 120 }),
    optionKey: varchar("optionKey", { length: 120 }).notNull(),
    label: varchar("label", { length: 180 }).notNull(),
    active: boolean("active").default(true).notNull(),
    sortOrder: int("sortOrder").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    academicOptionUnique: uniqueIndex("academic_option_unique").on(
      table.category,
      table.parentKey,
      table.optionKey
    ),
  })
);
export type AcademicOption = typeof academicOptions.$inferSelect;
export type InsertAcademicOption = typeof academicOptions.$inferInsert;

export const duplicateRules = mysqlTable("duplicateRules", {
  id: int("id").autoincrement().primaryKey(),
  policyKey: varchar("policyKey", { length: 120 }).notNull().unique(),
  enforceAccountEmailUnique: boolean("enforceAccountEmailUnique")
    .default(true)
    .notNull(),
  enforceEmployeePhoneUnique: boolean("enforceEmployeePhoneUnique")
    .default(false)
    .notNull(),
  enforceTeacherEmailUnique: boolean("enforceTeacherEmailUnique")
    .default(false)
    .notNull(),
  enforceTeacherPhoneUnique: boolean("enforceTeacherPhoneUnique")
    .default(false)
    .notNull(),
  updatedBy: int("updatedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type DuplicateRule = typeof duplicateRules.$inferSelect;
export type InsertDuplicateRule = typeof duplicateRules.$inferInsert;

export const featureFlags = mysqlTable("featureFlags", {
  id: int("id").autoincrement().primaryKey(),
  featureKey: varchar("featureKey", { length: 120 }).notNull().unique(),
  enabled: boolean("enabled").default(true).notNull(),
  updatedBy: int("updatedBy"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type FeatureFlag = typeof featureFlags.$inferSelect;
export type InsertFeatureFlag = typeof featureFlags.$inferInsert;

export const absencePolicies = mysqlTable("absencePolicies", {
  id: int("id").autoincrement().primaryKey(),
  policyKey: varchar("policyKey", { length: 120 }).notNull().unique(),
  lateThresholdMinutes: int("lateThresholdMinutes").default(15).notNull(),
  autoMarkAbsent: boolean("autoMarkAbsent").default(false).notNull(),
  active: boolean("active").default(true).notNull(),
  updatedBy: int("updatedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type AbsencePolicy = typeof absencePolicies.$inferSelect;
export type InsertAbsencePolicy = typeof absencePolicies.$inferInsert;

export const offlineSyncQueue = mysqlTable("offlineSyncQueue", {
  id: int("id").autoincrement().primaryKey(),
  idempotencyKey: varchar("idempotencyKey", { length: 180 }).notNull().unique(),
  payload: text("payload").notNull(),
  status: mysqlEnum("status", ["pending", "synced", "failed"])
    .default("pending")
    .notNull(),
  attempts: int("attempts").default(0).notNull(),
  lastError: text("lastError"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type OfflineSyncQueue = typeof offlineSyncQueue.$inferSelect;
export type InsertOfflineSyncQueue = typeof offlineSyncQueue.$inferInsert;

// Homework table
export const homework = mysqlTable("homework", {
  id: int("id").autoincrement().primaryKey(),
  studentId: varchar("studentId", { length: 50 }).notNull(),
  subject: varchar("subject", { length: 100 }),
  homeworkName: varchar("homeworkName", { length: 255 }).notNull(),
  submitted: boolean("submitted").default(false),
  submissionDate: timestamp("submissionDate"),
  grade: int("grade"),
  status: mysqlEnum("status", [
    "pending",
    "submitted",
    "late",
    "missing",
  ]).default("pending"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Homework = typeof homework.$inferSelect;
export type InsertHomework = typeof homework.$inferInsert;

// Exams table
export const exams = mysqlTable("exams", {
  id: int("id").autoincrement().primaryKey(),
  studentId: varchar("studentId", { length: 50 }).notNull(),
  examName: varchar("examName", { length: 255 }).notNull(),
  subject: varchar("subject", { length: 100 }),
  score: decimal("score", { precision: 5, scale: 2 }),
  maxScore: decimal("maxScore", { precision: 5, scale: 2 }).default("100"),
  percentage: decimal("percentage", { precision: 5, scale: 2 }),
  examDate: date("examDate"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Exam = typeof exams.$inferSelect;
export type InsertExam = typeof exams.$inferInsert;

// Dynamic offers and pricing policy tables
export const offers = mysqlTable(
  "offers",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 180 }).notNull(),
    description: text("description"),
    code: varchar("code", { length: 80 }).notNull().unique(),
    offerType: mysqlEnum("offerType", [
      "percentage",
      "fixed",
      "lesson_count",
      "teacher_tier",
      "package_price",
    ]).notNull(),
    targetType: mysqlEnum("targetType", [
      "all",
      "organization",
      "branch",
      "student",
    ])
      .default("all")
      .notNull(),
    targetId: int("targetId"),
    percentage: decimal("percentage", { precision: 5, scale: 2 }),
    fixedAmount: decimal("fixedAmount", { precision: 10, scale: 2 }),
    lessonLimit: int("lessonLimit"),
    validFrom: timestamp("validFrom"),
    validUntil: timestamp("validUntil"),
    priority: int("priority").default(0).notNull(),
    maxUses: int("maxUses"),
    usedCount: int("usedCount").default(0).notNull(),
    allowOncePerStudent: boolean("allowOncePerStudent").default(true).notNull(),
    stackable: boolean("stackable").default(false).notNull(),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    activePriorityIndex: index("offers_active_priority_idx").on(
      table.active,
      table.priority
    ),
    validityIndex: index("offers_validity_idx").on(
      table.validFrom,
      table.validUntil
    ),
  })
);
export type Offer = typeof offers.$inferSelect;
export type InsertOffer = typeof offers.$inferInsert;

export const offerRules = mysqlTable(
  "offerRules",
  {
    id: int("id").autoincrement().primaryKey(),
    offerId: int("offerId")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    branchId: int("branchId").references(() => branches.id, {
      onDelete: "set null",
    }),
    educationalStage: varchar("educationalStage", { length: 50 }),
    grade: varchar("grade", { length: 100 }),
    educationSystem: varchar("educationSystem", { length: 100 }),
    academicTrack: varchar("academicTrack", { length: 100 }),
    section: varchar("section", { length: 100 }),
    courseId: int("courseId").references(() => courses.id, {
      onDelete: "set null",
    }),
    groupName: varchar("groupName", { length: 100 }),
    minTeachers: int("minTeachers"),
    maxTeachers: int("maxTeachers"),
    oneTimePerStudent: boolean("oneTimePerStudent").default(true).notNull(),
    stackable: boolean("stackable").default(false).notNull(),
  },
  table => ({
    offerRuleIndex: index("offer_rules_offer_idx").on(table.offerId),
  })
);
export type OfferRule = typeof offerRules.$inferSelect;
export type InsertOfferRule = typeof offerRules.$inferInsert;

export const offerTeacherTiers = mysqlTable(
  "offerTeacherTiers",
  {
    id: int("id").autoincrement().primaryKey(),
    offerId: int("offerId")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    minTeachers: int("minTeachers").notNull(),
    maxTeachers: int("maxTeachers"),
    discountType: mysqlEnum("discountType", ["percentage", "fixed"]).notNull(),
    priceMode: mysqlEnum("priceMode", ["discount", "final_price"])
      .default("discount")
      .notNull(),
    value: decimal("value", { precision: 10, scale: 2 }).notNull(),
  },
  table => ({ offerTierIndex: index("offer_tier_offer_idx").on(table.offerId) })
);
export type OfferTeacherTier = typeof offerTeacherTiers.$inferSelect;
export type InsertOfferTeacherTier = typeof offerTeacherTiers.$inferInsert;

export const offerUsage = mysqlTable(
  "offerUsage",
  {
    id: int("id").autoincrement().primaryKey(),
    offerId: int("offerId")
      .notNull()
      .references(() => offers.id),
    studentId: varchar("studentId", { length: 50 }).notNull(),
    subscriptionId: int("subscriptionId"),
    usageKey: varchar("usageKey", { length: 180 }).notNull().unique(),
    usedAt: timestamp("usedAt").defaultNow().notNull(),
  },
  table => ({
    offerStudentIndex: index("offer_usage_student_idx").on(
      table.offerId,
      table.studentId
    ),
  })
);
export type OfferUsage = typeof offerUsage.$inferSelect;
export type InsertOfferUsage = typeof offerUsage.$inferInsert;

// Payments table
export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  studentId: varchar("studentId", { length: 50 }).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  paymentMethod: varchar("paymentMethod", { length: 50 }),
  reference: varchar("reference", { length: 100 }),
  paymentDate: timestamp("paymentDate").defaultNow().notNull(),
  status: mysqlEnum("status", ["pending", "completed", "failed"]).default(
    "pending"
  ),
  offerId: int("offerId").references(() => offers.id, { onDelete: "set null" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = typeof payments.$inferInsert;

export const subscriptionPlans = mysqlTable("subscriptionPlans", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  code: varchar("code", { length: 80 }).notNull().unique(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  durationDays: int("durationDays").default(30).notNull(),
  lessonLimit: int("lessonLimit").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SubscriptionPlan = typeof subscriptionPlans.$inferSelect;
export type InsertSubscriptionPlan = typeof subscriptionPlans.$inferInsert;

export const studentSubscriptions = mysqlTable(
  "studentSubscriptions",
  {
    id: int("id").autoincrement().primaryKey(),
    studentId: varchar("studentId", { length: 50 }).notNull(),
    planId: int("planId")
      .notNull()
      .references(() => subscriptionPlans.id),
    paymentId: int("paymentId").references(() => payments.id, {
      onDelete: "set null",
    }),
    offerId: int("offerId").references(() => offers.id, {
      onDelete: "set null",
    }),
    grossAmount: decimal("grossAmount", { precision: 10, scale: 2 }),
    discountAmount: decimal("discountAmount", { precision: 10, scale: 2 }),
    finalAmount: decimal("finalAmount", { precision: 10, scale: 2 }),
    pricingSnapshot: text("pricingSnapshot"),
    startsAt: timestamp("startsAt").notNull(),
    endsAt: timestamp("endsAt").notNull(),
    status: mysqlEnum("status", ["active", "expired", "cancelled", "pending"])
      .default("pending")
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    studentStatusIndex: index("subscription_student_status_idx").on(
      table.studentId,
      table.status
    ),
    planIndex: index("subscription_plan_idx").on(table.planId),
  })
);
export type StudentSubscription = typeof studentSubscriptions.$inferSelect;
export type InsertStudentSubscription =
  typeof studentSubscriptions.$inferInsert;

export const subscriptionSelections = mysqlTable(
  "subscriptionSelections",
  {
    id: int("id").autoincrement().primaryKey(),
    subscriptionId: int("subscriptionId")
      .notNull()
      .references(() => studentSubscriptions.id, { onDelete: "cascade" }),
    teacherId: int("teacherId")
      .notNull()
      .references(() => teachers.id),
    courseId: int("courseId")
      .notNull()
      .references(() => courses.id),
    scheduleId: int("scheduleId").references(() => teacherSchedules.id, {
      onDelete: "set null",
    }),
  },
  table => ({
    selectionUnique: uniqueIndex("subscription_teacher_course_unique").on(
      table.subscriptionId,
      table.teacherId,
      table.courseId
    ),
    subscriptionIndex: index("subscription_selection_subscription_idx").on(
      table.subscriptionId
    ),
  })
);
export type SubscriptionSelection = typeof subscriptionSelections.$inferSelect;
export type InsertSubscriptionSelection =
  typeof subscriptionSelections.$inferInsert;

export const discountCodes = mysqlTable("discountCodes", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 80 }).notNull().unique(),
  discountType: mysqlEnum("discountType", ["percentage", "fixed"]).notNull(),
  value: decimal("value", { precision: 10, scale: 2 }).notNull(),
  maxUses: int("maxUses"),
  usedCount: int("usedCount").default(0).notNull(),
  expiresAt: timestamp("expiresAt"),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type DiscountCode = typeof discountCodes.$inferSelect;
export type InsertDiscountCode = typeof discountCodes.$inferInsert;

// Scan Logs table
export const scanLogs = mysqlTable("scanLogs", {
  id: int("id").autoincrement().primaryKey(),
  studentId: varchar("studentId", { length: 50 }).notNull(),
  studentName: varchar("studentName", { length: 255 }),
  scanTime: timestamp("scanTime").defaultNow().notNull(),
  deviceName: varchar("deviceName", { length: 100 }),
  browser: varchar("browser", { length: 100 }),
  operatingSystem: varchar("operatingSystem", { length: 100 }),
  ipAddress: varchar("ipAddress", { length: 50 }),
  location: varchar("location", { length: 255 }),
  attendanceStatus: varchar("attendanceStatus", { length: 50 }),
  subscriptionStatus: varchar("subscriptionStatus", { length: 50 }),
  examAverage: decimal("examAverage", { precision: 5, scale: 2 }),
  homeworkStatus: varchar("homeworkStatus", { length: 50 }),
  operator: varchar("operator", { length: 255 }),
  scannerType: varchar("scannerType", { length: 50 }), // camera or hardware
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ScanLog = typeof scanLogs.$inferSelect;
export type InsertScanLog = typeof scanLogs.$inferInsert;

// Local employee accounts are linked to the core users table and use hashed passwords.
export const employees = mysqlTable("employees", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  username: varchar("username", { length: 120 }).notNull().unique(),
  phone: varchar("phone", { length: 30 }).unique(),
  passwordHash: text("passwordHash").notNull(),
  role: mysqlEnum("role", [
    "scanner",
    "attendance",
    "reports",
    "staff",
    "manager",
    "teacher",
    "student",
    "general_admin",
    "admin",
    "master_admin",
  ])
    .default("staff")
    .notNull(),
  permissions: text("permissions").notNull(),
  status: mysqlEnum("status", [
    "active",
    "inactive",
    "disabled",
    "suspended",
    "locked",
  ])
    .default("active")
    .notNull(),
  mustChangePassword: boolean("mustChangePassword").default(false).notNull(),
  failedLoginAttempts: int("failedLoginAttempts").default(0).notNull(),
  lockedUntil: timestamp("lockedUntil"),
  passwordChangedAt: timestamp("passwordChangedAt"),
  lastLoginAt: timestamp("lastLoginAt"),
  sessionVersion: int("sessionVersion").default(0).notNull(),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Employee = typeof employees.$inferSelect;
export type InsertEmployee = typeof employees.$inferInsert;

export const loginHistory = mysqlTable(
  "loginHistory",
  {
    id: int("id").autoincrement().primaryKey(),
    employeeId: int("employeeId")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    status: mysqlEnum("status", [
      "success",
      "failed",
      "logout",
      "revoked",
    ]).notNull(),
    ipAddress: varchar("ipAddress", { length: 80 }),
    userAgent: text("userAgent"),
    reason: varchar("reason", { length: 180 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    employeeLoginIndex: index("login_history_employee_idx").on(
      table.employeeId,
      table.createdAt
    ),
  })
);
export type LoginHistory = typeof loginHistory.$inferSelect;
export type InsertLoginHistory = typeof loginHistory.$inferInsert;

export const activeSessions = mysqlTable(
  "activeSessions",
  {
    id: int("id").autoincrement().primaryKey(),
    employeeId: int("employeeId")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    sessionTokenHash: varchar("sessionTokenHash", { length: 128 })
      .notNull()
      .unique(),
    ipAddress: varchar("ipAddress", { length: 80 }),
    userAgent: text("userAgent"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    lastSeenAt: timestamp("lastSeenAt").defaultNow().notNull(),
    expiresAt: timestamp("expiresAt").notNull(),
    revokedAt: timestamp("revokedAt"),
  },
  table => ({
    employeeSessionIndex: index("active_sessions_employee_idx").on(
      table.employeeId,
      table.revokedAt,
      table.expiresAt
    ),
  })
);
export type ActiveSession = typeof activeSessions.$inferSelect;
export type InsertActiveSession = typeof activeSessions.$inferInsert;

export const employeeBranches = mysqlTable(
  "employeeBranches",
  {
    id: int("id").autoincrement().primaryKey(),
    employeeId: int("employeeId")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    branchId: int("branchId")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    employeeBranchUnique: uniqueIndex("employee_branch_unique").on(
      table.employeeId,
      table.branchId
    ),
  })
);
export type EmployeeBranch = typeof employeeBranches.$inferSelect;
export type InsertEmployeeBranch = typeof employeeBranches.$inferInsert;

export const auditLogs = mysqlTable("auditLogs", {
  id: int("id").autoincrement().primaryKey(),
  actorUserId: int("actorUserId"),
  actorName: varchar("actorName", { length: 255 }),
  action: varchar("action", { length: 120 }).notNull(),
  entityType: varchar("entityType", { length: 80 }).notNull(),
  entityId: varchar("entityId", { length: 120 }),
  details: text("details"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = typeof auditLogs.$inferInsert;

/** Platform Owner-managed capabilities remain private until explicitly granted. */
export const platformFeatures = mysqlTable(
  "platformFeatures",
  {
    id: int("id").autoincrement().primaryKey(),
    featureKey: varchar("featureKey", { length: 120 }).notNull().unique(),
    name: varchar("name", { length: 180 }).notNull(),
    description: text("description"),
    category: varchar("category", { length: 60 }).default("system").notNull(),
    visibility: mysqlEnum("visibility", [
      "platform_owner",
      "super_admin",
      "general_admin",
      "selected_employees",
      "selected_organizations",
      "everyone_permissions",
    ])
      .default("platform_owner")
      .notNull(),
    enabled: boolean("enabled").default(false).notNull(),
    startsAt: timestamp("startsAt"),
    expiresAt: timestamp("expiresAt"),
    archived: boolean("archived").default(false).notNull(),
    createdBy: int("createdBy").notNull(),
    updatedBy: int("updatedBy").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    featureVisibilityIndex: index("platform_feature_visibility_idx").on(
      table.visibility,
      table.enabled,
      table.archived
    ),
  })
);
export type PlatformFeature = typeof platformFeatures.$inferSelect;
export type InsertPlatformFeature = typeof platformFeatures.$inferInsert;

export const platformFeatureAccess = mysqlTable(
  "platformFeatureAccess",
  {
    id: int("id").autoincrement().primaryKey(),
    featureId: int("featureId")
      .notNull()
      .references(() => platformFeatures.id, { onDelete: "cascade" }),
    subjectType: mysqlEnum("subjectType", [
      "user",
      "employee",
      "organization",
    ]).notNull(),
    subjectId: varchar("subjectId", { length: 120 }).notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    startsAt: timestamp("startsAt"),
    expiresAt: timestamp("expiresAt"),
    createdBy: int("createdBy").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    accessUnique: uniqueIndex("platform_feature_access_unique").on(
      table.featureId,
      table.subjectType,
      table.subjectId
    ),
  })
);
export type PlatformFeatureAccess = typeof platformFeatureAccess.$inferSelect;
export type InsertPlatformFeatureAccess =
  typeof platformFeatureAccess.$inferInsert;

export const platformFeatureDependencies = mysqlTable(
  "platformFeatureDependencies",
  {
    id: int("id").autoincrement().primaryKey(),
    featureId: int("featureId")
      .notNull()
      .references(() => platformFeatures.id, { onDelete: "cascade" }),
    requiresFeatureId: int("requiresFeatureId")
      .notNull()
      .references(() => platformFeatures.id, { onDelete: "cascade" }),
    createdBy: int("createdBy").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    dependencyUnique: uniqueIndex("platform_feature_dependency_unique").on(
      table.featureId,
      table.requiresFeatureId
    ),
  })
);
export type PlatformFeatureDependency =
  typeof platformFeatureDependencies.$inferSelect;
export type InsertPlatformFeatureDependency =
  typeof platformFeatureDependencies.$inferInsert;

export const platformModules = mysqlTable("platformModules", {
  id: int("id").autoincrement().primaryKey(),
  moduleKey: varchar("moduleKey", { length: 120 }).notNull().unique(),
  name: varchar("name", { length: 180 }).notNull(),
  description: text("description"),
  enabled: boolean("enabled").default(false).notNull(),
  archived: boolean("archived").default(false).notNull(),
  createdBy: int("createdBy").notNull(),
  updatedBy: int("updatedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type PlatformModule = typeof platformModules.$inferSelect;
export type InsertPlatformModule = typeof platformModules.$inferInsert;

export const platformAuditLogs = mysqlTable(
  "platformAuditLogs",
  {
    id: int("id").autoincrement().primaryKey(),
    actorUserId: int("actorUserId").notNull(),
    actorName: varchar("actorName", { length: 255 }),
    action: varchar("action", { length: 120 }).notNull(),
    entityType: varchar("entityType", { length: 120 }).notNull(),
    entityId: varchar("entityId", { length: 120 }),
    beforeSnapshot: text("beforeSnapshot"),
    afterSnapshot: text("afterSnapshot"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    createdAtIndex: index("platform_audit_created_idx").on(table.createdAt),
    actorIndex: index("platform_audit_actor_idx").on(table.actorUserId),
  })
);
export type PlatformAuditLog = typeof platformAuditLogs.$inferSelect;
export const attendanceDevices = mysqlTable("attendanceDevices", {
  id: int("id").autoincrement().primaryKey(),
  branchId: int("branchId").references(() => branches.id),
  name: varchar("name", { length: 180 }).notNull(),
  deviceKey: varchar("deviceKey", { length: 180 }).notNull().unique(),
  deviceType: mysqlEnum("deviceType", ["camera", "usb", "tablet", "other"])
    .default("camera")
    .notNull(),
  status: mysqlEnum("status", ["active", "disabled", "maintenance"])
    .default("active")
    .notNull(),
  lastSeenAt: timestamp("lastSeenAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AttendanceDevice = typeof attendanceDevices.$inferSelect;
export type InsertAttendanceDevice = typeof attendanceDevices.$inferInsert;

/** Secure, revocable QR credentials. The raw token is never persisted. */
export const studentQrTokens = mysqlTable(
  "studentQrTokens",
  {
    id: int("id").autoincrement().primaryKey(),
    studentId: varchar("studentId", { length: 50 }).notNull(),
    tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
    tokenLast4: varchar("tokenLast4", { length: 8 }).notNull(),
    status: mysqlEnum("status", ["active", "revoked", "inactive"])
      .default("active")
      .notNull(),
    issuedAt: timestamp("issuedAt").defaultNow().notNull(),
    expiresAt: timestamp("expiresAt"),
    revokedAt: timestamp("revokedAt"),
    regeneratedFrom: int("regeneratedFrom"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    studentStatusIndex: index("student_qr_student_status_idx").on(
      table.studentId,
      table.status
    ),
  })
);
export type StudentQrToken = typeof studentQrTokens.$inferSelect;
export type InsertStudentQrToken = typeof studentQrTokens.$inferInsert;

/** A lifecycle record for an open/closed attendance window attached to a lesson. */
export const attendanceSessions = mysqlTable(
  "attendanceSessions",
  {
    id: int("id").autoincrement().primaryKey(),
    lessonId: int("lessonId")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    startedBy: int("startedBy").notNull(),
    startedAt: timestamp("startedAt").defaultNow().notNull(),
    endedAt: timestamp("endedAt"),
    status: mysqlEnum("status", ["open", "closed"]).default("open").notNull(),
    gracePeriod: int("gracePeriod").default(0).notNull(),
    location: varchar("location", { length: 255 }),
    deviceInfo: text("deviceInfo"),
    finalTotal: int("finalTotal"),
    finalPresent: int("finalPresent"),
    finalLate: int("finalLate"),
    finalAbsent: int("finalAbsent"),
    finalExcused: int("finalExcused"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    lessonStatusIndex: index("attendance_session_lesson_status_idx").on(
      table.lessonId,
      table.status
    ),
    startedAtIndex: index("attendance_session_started_idx").on(table.startedAt),
  })
);
export type AttendanceSession = typeof attendanceSessions.$inferSelect;
export type InsertAttendanceSession = typeof attendanceSessions.$inferInsert;

/** Independent center entry/exit, deliberately separate from class attendance. */
export const centerEntries = mysqlTable(
  "centerEntries",
  {
    id: int("id").autoincrement().primaryKey(),
    studentId: varchar("studentId", { length: 50 }).notNull(),
    branchId: int("branchId")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    checkInTime: timestamp("checkInTime").defaultNow().notNull(),
    checkOutTime: timestamp("checkOutTime"),
    scannedBy: int("scannedBy").notNull(),
    method: mysqlEnum("method", ["camera", "usb", "manual"])
      .default("manual")
      .notNull(),
    date: date("date").notNull(),
    deviceInfo: text("deviceInfo"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    centerEntryUnique: uniqueIndex(
      "center_entry_student_branch_date_unique"
    ).on(table.studentId, table.branchId, table.date),
    branchDateIndex: index("center_entry_branch_date_idx").on(
      table.branchId,
      table.date
    ),
  })
);
export type CenterEntry = typeof centerEntries.$inferSelect;
export type InsertCenterEntry = typeof centerEntries.$inferInsert;

/** Immutable audit trail for every QR attempt, including failures. */
export const qrScanLogs = mysqlTable(
  "qrScanLogs",
  {
    id: int("id").autoincrement().primaryKey(),
    studentId: varchar("studentId", { length: 50 }),
    scannedBy: int("scannedBy").notNull(),
    sessionId: int("sessionId"),
    branchId: int("branchId"),
    roomId: int("roomId"),
    scanType: mysqlEnum("scanType", [
      "attendance",
      "center_check_in",
      "center_check_out",
      "lookup",
    ]).notNull(),
    result: mysqlEnum("result", ["success", "rejected", "duplicate"]).notNull(),
    failureReason: varchar("failureReason", { length: 180 }),
    timestamp: timestamp("timestamp").defaultNow().notNull(),
    deviceInfo: text("deviceInfo"),
  },
  table => ({
    qrScanTimestampIndex: index("qr_scan_timestamp_idx").on(table.timestamp),
    qrScanStudentIndex: index("qr_scan_student_idx").on(table.studentId),
  })
);
export type QrScanLog = typeof qrScanLogs.$inferSelect;
export type InsertQrScanLog = typeof qrScanLogs.$inferInsert;

/** Optional operator notifications generated by attendance events. */
export const attendanceNotifications = mysqlTable(
  "attendanceNotifications",
  {
    id: int("id").autoincrement().primaryKey(),
    type: mysqlEnum("type", [
      "attendance",
      "absence",
      "late",
      "schedule_change",
      "room_change",
      "branch_change",
      "cancellation",
    ]).notNull(),
    studentId: varchar("studentId", { length: 50 }),
    lessonId: int("lessonId"),
    message: varchar("message", { length: 500 }).notNull(),
    status: mysqlEnum("status", ["pending", "sent", "failed"])
      .default("pending")
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    notificationCreatedIndex: index("attendance_notification_created_idx").on(
      table.createdAt,
      table.status
    ),
  })
);
export type AttendanceNotification =
  typeof attendanceNotifications.$inferSelect;
export type InsertAttendanceNotification =
  typeof attendanceNotifications.$inferInsert;
export type InsertPlatformAuditLog = typeof platformAuditLogs.$inferInsert;
