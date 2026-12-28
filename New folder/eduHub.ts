export const PERMISSIONS = [
  "VIEW_STUDENTS",
  "SCAN_STUDENTS",
  "VIEW_SCAN",
  "USE_SCAN",
  "MANAGE_SCAN",
  "START_ATTENDANCE",
  "END_ATTENDANCE",
  "VIEW_ATTENDANCE_SESSIONS",
  "CENTER_ENTRY",
  "CENTER_EXIT",
  "VIEW_CENTER_ENTRIES",
  "VIEW_SCAN_LOGS",
  "MANAGE_STUDENT_QR",
  "MANAGE_ATTENDANCE_NOTIFICATIONS",
  "CREATE_STUDENT",
  "EDIT_STUDENT",
  "DELETE_STUDENT",
  "VIEW_STUDENT_DETAILS",
  "CREATE_REGISTRATION",
  "EDIT_REGISTRATION",
  "APPROVE_REGISTRATION",
  "REJECT_REGISTRATION",
  "VIEW_DASHBOARD",
  "VIEW_STATISTICS",
  "VIEW_REPORTS",
  "VIEW_EMPLOYEES",
  "CREATE_EMPLOYEES",
  "EDIT_EMPLOYEES",
  "DELETE_EMPLOYEES",
  "MANAGE_PERMISSIONS",
  "SYSTEM_SETTINGS",
  "DATABASE_SETTINGS",
  "SECURITY_SETTINGS",
  "VIEW_ATTENDANCE",
  "CREATE_ATTENDANCE",
  "VIEW_ATTENDANCE_REPORTS",
  "DELETE_ATTENDANCE",
  "EDIT_ATTENDANCE",
  "VIEW_TEACHERS",
  "CREATE_TEACHERS",
  "EDIT_TEACHERS",
  "DELETE_TEACHERS",
  "VIEW_COURSES",
  "MANAGE_COURSES",
  "VIEW_LESSONS",
  "CREATE_LESSONS",
  "EDIT_LESSONS",
  "DELETE_LESSONS",
  "VIEW_QUOTAS",
  "MANAGE_QUOTAS",
  "EXPORT_REPORTS",
  "MANAGE_FEATURE_FLAGS",
  "VIEW_OFFERS",
  "MANAGE_OFFERS",
  "offers.view",
  "offers.create",
  "offers.update",
  "offers.delete",
  "offers.enable",
  "offers.disable",
  "offers.manage_pricing",
  "offers.view_usage",
  "SYNC_OFFLINE_ATTENDANCE",
  "PLATFORM_MANAGE",
  "PLATFORM_FEATURES_VIEW",
  "PLATFORM_FEATURES_CREATE",
  "PLATFORM_FEATURES_UPDATE",
  "PLATFORM_FEATURES_DELETE",
  "PLATFORM_MODULES_MANAGE",
  "PLATFORM_SERVICES_MANAGE",
  "PLATFORM_SETTINGS_MANAGE",
  "PLATFORM_INFRASTRUCTURE_VIEW",
  "PLATFORM_AUDIT_VIEW",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const DEFAULT_STAFF_PERMISSIONS: Permission[] = [
  "VIEW_STUDENTS",
  "VIEW_STUDENT_DETAILS",
  "CREATE_REGISTRATION",
  "CENTER_ENTRY",
  "CENTER_EXIT",
];

export const DEFAULT_SCANNER_PERMISSIONS: Permission[] = [
  "SCAN_STUDENTS",
  "VIEW_SCAN",
  "USE_SCAN",
];
export const DEFAULT_ATTENDANCE_PERMISSIONS: Permission[] = [
  "SCAN_STUDENTS",
  "VIEW_SCAN",
  "USE_SCAN",
  "VIEW_ATTENDANCE_SESSIONS",
  "START_ATTENDANCE",
  "END_ATTENDANCE",
  "CREATE_ATTENDANCE",
  "EDIT_ATTENDANCE",
  "VIEW_ATTENDANCE",
];
export const DEFAULT_REPORTS_PERMISSIONS: Permission[] = [
  "VIEW_ATTENDANCE",
  "VIEW_ATTENDANCE_REPORTS",
  "VIEW_REPORTS",
  "VIEW_STATISTICS",
  "VIEW_SCAN_LOGS",
  "VIEW_ATTENDANCE_SESSIONS",
];
export const DEFAULT_TEACHER_PERMISSIONS: Permission[] = [
  "VIEW_LESSONS",
  "VIEW_STUDENTS",
  "VIEW_ATTENDANCE",
  "SCAN_STUDENTS",
  "VIEW_SCAN",
  "USE_SCAN",
];
export const DEFAULT_STUDENT_PERMISSIONS: Permission[] = [
  "VIEW_LESSONS",
  "VIEW_STUDENT_DETAILS",
];

export const DEFAULT_GENERAL_ADMIN_PERMISSIONS: Permission[] = [
  "VIEW_SCAN",
  "USE_SCAN",
  "MANAGE_SCAN",
  "START_ATTENDANCE",
  "END_ATTENDANCE",
  "VIEW_ATTENDANCE_SESSIONS",
  "CENTER_ENTRY",
  "CENTER_EXIT",
  "VIEW_CENTER_ENTRIES",
  "VIEW_SCAN_LOGS",
  "MANAGE_STUDENT_QR",
  "MANAGE_ATTENDANCE_NOTIFICATIONS",
  "VIEW_STUDENTS",
  "CREATE_STUDENT",
  "EDIT_STUDENT",
  "DELETE_STUDENT",
  "VIEW_STUDENT_DETAILS",
  "VIEW_DASHBOARD",
  "VIEW_STATISTICS",
  "VIEW_REPORTS",
  "VIEW_ATTENDANCE",
  "CREATE_ATTENDANCE",
  "VIEW_ATTENDANCE_REPORTS",
  "DELETE_ATTENDANCE",
  "EDIT_ATTENDANCE",
  "VIEW_TEACHERS",
  "CREATE_TEACHERS",
  "EDIT_TEACHERS",
  "DELETE_TEACHERS",
  "VIEW_COURSES",
  "MANAGE_COURSES",
  "VIEW_LESSONS",
  "CREATE_LESSONS",
  "EDIT_LESSONS",
  "DELETE_LESSONS",
  "VIEW_QUOTAS",
  "MANAGE_QUOTAS",
  "EXPORT_REPORTS",
  "VIEW_OFFERS",
  "MANAGE_OFFERS",
  "offers.view",
  "offers.create",
  "offers.update",
  "offers.enable",
  "offers.disable",
  "offers.view_usage",
];
export const DEFAULT_PLATFORM_OWNER_PERMISSIONS: Permission[] = [
  ...PERMISSIONS,
];
export const DEFAULT_MASTER_ADMIN_PERMISSIONS: Permission[] =
  PERMISSIONS.filter(permission => !permission.startsWith("PLATFORM_"));

export const DEFAULT_MANAGER_PERMISSIONS: Permission[] = [
  ...DEFAULT_STAFF_PERMISSIONS,
  "VIEW_SCAN",
  "USE_SCAN",
  "START_ATTENDANCE",
  "END_ATTENDANCE",
  "VIEW_ATTENDANCE_SESSIONS",
  "VIEW_CENTER_ENTRIES",
  "VIEW_SCAN_LOGS",
  "MANAGE_STUDENT_QR",
  "EDIT_STUDENT",
  "VIEW_DASHBOARD",
  "VIEW_STATISTICS",
  "VIEW_REPORTS",
  "VIEW_ATTENDANCE",
  "CREATE_ATTENDANCE",
  "VIEW_ATTENDANCE_REPORTS",
  "EDIT_ATTENDANCE",
  "VIEW_TEACHERS",
  "VIEW_COURSES",
  "VIEW_LESSONS",
  "VIEW_QUOTAS",
  "VIEW_OFFERS",
  "offers.view",
];

export function normalizeStudentId(value: string) {
  return value
    .trim()
    .replace(/^EDU[-\s]?/i, "")
    .trim();
}

export function isRapidScanDuplicate(
  previous: { value: string; at: number },
  value: string,
  now: number,
  cooldownMs = 3000
) {
  return previous.value === value && now - previous.at < cooldownMs;
}

export type LessonRecurrenceMode = "specific" | "weekly";

export function getWeeklyLessonDates(
  startDate: string,
  endDate: string,
  dayOfWeek: number | number[]
) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(endDate)
  )
    throw new Error("Invalid lesson date");
  const selectedDays = Array.isArray(dayOfWeek) ? dayOfWeek : [dayOfWeek];
  if (
    !selectedDays.length ||
    selectedDays.some(day => !Number.isInteger(day) || day < 0 || day > 6)
  )
    throw new Error("Invalid day of week");
  const uniqueDays = new Set(selectedDays);
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end < start
  )
    throw new Error(
      "The recurrence end date must be on or after the start date"
    );
  if (end.getTime() - start.getTime() > 366 * 24 * 60 * 60 * 1000)
    throw new Error("Weekly recurrence cannot exceed one year");
  const dates: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    if (uniqueDays.has(cursor.getUTCDay()))
      dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export const ACADEMIC_OPTIONS = {
  stages: ["ابتدائي", "إعدادي", "ثانوي"],
  primaryGrades: [
    "الصف الأول الابتدائي",
    "الصف الثاني الابتدائي",
    "الصف الثالث الابتدائي",
    "الصف الرابع الابتدائي",
    "الصف الخامس الابتدائي",
    "الصف السادس الابتدائي",
  ],
  preparatoryGrades: [
    "الصف الأول الإعدادي",
    "الصف الثاني الإعدادي",
    "الصف الثالث الإعدادي",
  ],
  secondarySystems: ["ثانوي عام", "بكالوريا"],
  generalSecondaryGrades: [
    "الصف الأول الثانوي",
    "الصف الثاني الثانوي",
    "الصف الثالث الثانوي",
  ],
  baccalaureateGrades: ["الصف الأول", "الصف الثاني", "الصف الثالث"],
  firstSecondaryTracks: ["عام / بدون تخصص"],
  secondSecondaryTracks: ["علمي", "أدبي"],
  thirdSecondaryTracks: ["علمي علوم", "علمي رياضة", "أدبي"],
  baccalaureateTracks: ["هندسة", "طب", "آداب", "برمجة"],
} as const;
