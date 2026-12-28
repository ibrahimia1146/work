export const EGYPTIAN_PHONE_PATTERN = /^01[0125]\d{8}$/;

export function normalizeArabicDigits(value: string) {
  const compact = value
    .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[\s()-]/g, "");
  const national = compact.replace(/^(\+20|0020|20)/, "").replace(/^0/, "");
  return `0${national}`;
}

export function normalizeEgyptianPhone(value: string) {
  return normalizeArabicDigits(value.trim());
}

export function isValidEgyptianPhone(value: string) {
  return EGYPTIAN_PHONE_PATTERN.test(normalizeEgyptianPhone(value));
}

export function isValidStudentFullName(value: string) {
  const normalized = value.trim().replace(/\s+/g, " ");
  return (
    normalized.split(" ").length >= 4 &&
    !/[0-9!\"#$%&'()*+,./:;<=>?@[\\\]^_`{|}~-]/.test(normalized)
  );
}

export const EMPLOYEE_USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;

export function normalizeEmployeeUsername(value: string) {
  return value.trim();
}

export function isValidEmployeeUsername(value: string) {
  const normalized = normalizeEmployeeUsername(value);
  return (
    normalized.length >= 3 &&
    normalized.length <= 120 &&
    EMPLOYEE_USERNAME_PATTERN.test(normalized)
  );
}

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export const EMPLOYEE_PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,200}$/;

export const EMPLOYEE_PASSWORD_ERROR =
  "كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل مع حرف كبير وحرف صغير ورقم ورمز خاص";

export function isValidEmployeePassword(value: string) {
  return EMPLOYEE_PASSWORD_PATTERN.test(value);
}
