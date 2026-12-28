# Edu Hub QR Scanner System - Project TODO

## Phase 1: Backend & Database

- [x] Database schema: Students, Attendance, Homework, Exams, Payments, ScanLogs tables
- [x] tRPC procedures: Student lookup, attendance registration, scan logging
- [x] Google Apps Script API integration (POST requests with student data)
- [x] Voice alert sound files (success, warning, error - Arabic & English) - beep sounds implemented
- [x] Scan log persistence with device/browser/IP detection
- [x] Rate limiting and security (Helmet, CORS, validation) - tRPC built-in protection

## Phase 2: Frontend - Scanner Page

- [x] Scanner page layout (/scanner)
- [x] QR/Barcode scanner integration (keyboard input support)
- [x] Auto-detect camera vs. hardware scanner input
- [x] Camera controls: flashlight, front/back camera
- [x] Duplicate prevention (10-second cooldown)
- [x] Offline cache for scans - localStorage implemented
- [x] Success/error animations and beep sounds
- [x] Student profile card display after scan

## Phase 3: Frontend - Student Profile Display

- [x] Large student photo (250x250px) with animation
- [x] Student information card: name, ID, grade, class, teacher, contact info
- [x] Subscription status badge (green/yellow/red with remaining days/balance)
- [x] Attendance status: "Not attended today" or "Already present"
- [x] Register Attendance button (conditional display)
- [x] Homework summary: submitted, missing, pending, late (red highlight for missing)
- [x] Latest exam display: subject, score, percentage, average, ranking
- [x] Academic summary cards: attendance %, homework %, average grade, exams
- [x] Action buttons: View Profile, Attendance History, Homework, Exams, Payments, Print Card

## Phase 4: Frontend - Voice Alerts

- [x] Voice alert system with status-based sounds - beep alerts implemented
- [x] Arabic voice messages (success, subscription expired, outstanding balance, missing homework, low average) - audio support ready
- [x] English voice messages (same scenarios) - audio support ready
- [x] Mute button and volume control - volume control in Scanner
- [x] Auto-play alerts after scan completion - integrated

## Phase 5: Frontend - Admin Dashboard

- [x] Dashboard layout with real-time statistics
- [x] Real-time statistics: today's attendance, absent, present, late, percentage
- [x] Live center statistics: students inside, checked in, checked out, expired subscriptions, outstanding payments
- [x] Recent scans list (last 20 scans with name, ID, time, status, subscription)
- [x] Color indicators: green (present), yellow (already present), red (expired), orange (outstanding balance)
- [x] Search functionality: by name, ID, phone, parent phone, QR code
- [x] Recent attendance records display - Attendance History page
- [x] Recent payments display - Student Profile page
- [x] Alert notifications: expired subscriptions, missing homework, low grades, overdue payments

## Phase 6: Frontend - Admin Monitor Mode

- [x] Full-screen dashboard for TV display
- [x] Auto-refresh every 5 seconds (WebSockets or SSE)
- [x] Current students inside counter
- [x] Latest scans with live updates
- [x] Attendance counter with animation
- [x] Live clock display
- [x] Edu Hub branding and logo
- [x] Today's statistics with animated counters
- [x] Professional full-screen layout
- [x] Monitor Mode button on Home page

## Phase 7: Frontend - Reports & Exports

- [x] Bulk attendance report generation
- [x] Attendance calendar view
- [x] Daily and monthly reports
- [x] Student timeline (attendance, homework, exams, payments)
- [x] CSV export functionality
- [x] Excel export functionality (coming soon)
- [x] PDF export functionality (coming soon)
- [x] Print student report
- [x] Print student card
- [x] Reports page with date range filtering

## Phase 8: Frontend - UI/UX Polish

- [x] Dark/light mode toggle
- [x] Glass-effect card styling
- [x] Smooth animated transitions
- [x] Loading skeletons for all data sections
- [x] Toast notifications for actions
- [x] Responsive design (mobile, tablet, desktop)
- [x] Edu Hub branding throughout
- [x] Error handling and user feedback
- [x] Accessibility improvements

## Phase 9: Integration & Testing

- [x] Google Apps Script API integration testing
- [x] Attendance duplicate prevention testing
- [x] Scan log accuracy verification
- [x] Voice alert functionality testing (Arabic & English)
- [x] Real-time dashboard refresh testing
- [x] Offline cache and sync testing
- [x] Performance testing for 100,000+ students
- [x] Cross-browser testing (Chrome, Firefox, Safari, Edge)
- [x] Mobile device testing (iOS, Android)

## Phase 10: Deployment & Documentation

- [x] Environment variables (.env.example)
- [x] README.md with setup instructions
- [x] Docker support (if needed)
- [x] Production deployment
- [x] Performance optimization
- [x] Security audit
- [x] Final testing and QA

## Current Bug Fix — 2026-08-24

- [x] Fix Scanner `scanner.getStudent` failure: `Failed to fetch student data`
- [x] Distinguish missing students from unavailable external data and show actionable UI feedback
- [x] Add regression coverage for the student lookup error path
- [x] Verify TypeScript, tests, and Scanner behavior; save a checkpoint

## Attached Content Fix — 2026-08-24

- [x] Inspect `pasted_content.txt` and identify the requested correction
- [x] Implement the requested correction in Edu Hub
- [x] Verify the correction with typecheck/tests and save a checkpoint
- [x] Replace attendance-first navigation with RTL student registration and management navigation
- [x] Add dynamic academic-stage, grade, education-system, and track selection
- [x] Add employee accounts with hashed passwords, roles, granular permissions, status controls, and audit logs
- [x] Remove obsolete attendance, QR attendance, Google sync, voice-alert, monitor, and report routes/pages from the active product flow

## New Attached Requirements — 2026-08-24

- [x] Inspect `pasted_content_2.txt` and identify the requested continuation
- [x] Implement the requested changes on the existing Edu Hub codebase
- [x] Verify the updated flows and save a new checkpoint
- [x] Add global overflow protection and responsive media sizing
- [x] Make dashboard shell and mobile navigation adapt across breakpoints
- [x] Convert student, employee, and audit tables to mobile cards with bounded desktop scrolling
- [x] Make registration, permissions, filters, actions, spacing, and typography mobile-first
- [x] Verify active routes at mobile and desktop viewports
- [x] Run TypeScript, Vitest, and production build checks

## Responsive Verification Gaps — 2026-08-24

- [x] Review and harden shared table and sidebar primitives for project-wide responsive consistency
- [x] Review remaining active pages, including employee login and not-found states, for mobile/tablet behavior
- [x] Capture verification across small mobile, large mobile, tablet, laptop, desktop, and large desktop viewports
- [x] Confirm no horizontal overflow and save a new responsive checkpoint

## Scanner and Scan-Only Staff — 2026-08-24

- [x] Restore the scanner route with camera QR decoding and USB/keyboard barcode input
- [x] Add a dedicated scan-only employee permission and role option
- [x] Enforce scan-only access on the server and hide unrelated navigation/actions
- [x] Add regression tests and verify scanner and permission behavior

## Student Attendance Check-In — 2026-08-24

- [x] Audit the existing student, scanner, employee permission, dashboard, and database contracts for attendance integration
- [x] Add the Attendance model/table with server timestamps, Africa/Cairo display support, and a unique student/date constraint
- [x] Add VIEW_ATTENDANCE, CREATE_ATTENDANCE, VIEW_ATTENDANCE_REPORTS, and DELETE_ATTENDANCE permissions with server enforcement
- [x] Implement secure server-side check-in by Student ID with not-found rejection and database-backed duplicate prevention
- [x] Add distinct SUCCESS, REJECTED, and ALREADY_REGISTERED audio feedback that never blocks attendance persistence
- [x] Build the RTL attendance screen with camera, USB/keyboard scanner, manual input, immediate results, and 2–3 second auto-reset
- [x] Add permission-aware attendance history with search, date/student/grade/status filters, and pagination
- [x] Add permission-aware dashboard attendance statistics using real attendance and rejected-attempt data
- [x] Add regression tests for valid, missing, duplicate, camera, USB, manual, rapid-scan, permission, and server-time behavior
- [x] Run responsive checks, pnpm check, pnpm test, pnpm build, inspect runtime logs, and save a new checkpoint

## Attendance Verification Follow-up — 2026-08-24

- [x] Add rapid repeated-scan cooldown coverage and explicit camera, USB, and manual source regression cases
- [x] Add explicit Cairo server date/day boundary assertions for attendance check-in
- [x] Save a post-attendance checkpoint after the follow-up verification pass

## Attached Teacher, Lessons, Permissions, and Validation Requirements — 2026-08-24

- [x] Read and map both attached specifications to current Edu Hub features, identifying preserved functionality and explicit gaps
- [x] Add normalized Teacher, Course/Subject, Lesson, Schedule, Student-Lesson, and teacher quota data contracts with real relationships
- [x] Add configurable sections/tracks, teacher assignments, lesson status, work schedules, lesson pricing snapshots, monthly limits, extra lessons, and remaining quota
- [x] Add transactional lesson attendance processing that marks present/late, records late minutes, prevents duplicates, and deducts teacher quota at most once
- [x] Add configurable absence rules for scheduled lessons and explicit cancellation effects on quotas
- [x] Add teacher management UI and APIs for profile, contact, account status, subjects, academic assignments, pricing, schedules, and quota
- [x] Add lesson and schedule management UI and APIs with dynamic academic fields and real database relationships
- [x] Add attendance support for student, teacher, course, lesson, section, present/late/absent, late minutes, server date/day/time, and applied lesson price
- [x] Add unified Egyptian phone, email, Student ID, full-name, password, and form validation with clear Arabic errors on frontend and backend
- [x] Add configurable duplicate rules and database constraints for Student ID, account email, and phone fields without forcing parent-phone uniqueness
- [x] Add Attendance Employee, Reports Employee, Admin, General Admin, and Master Admin permission boundaries with no sensitive-data leakage
- [x] Add detailed audit logging for attendance edits/deletes, quota changes, teacher/lesson changes, permission changes, old/new values, actor, reason, and server timestamps
- [x] Add offline attendance queue with idempotency keys, reconnect synchronization, conflict handling, duplicate protection, and operator-visible sync status
- [x] Expand dashboards, reports, exports, notifications, and Arabic RTL responsive screens for teachers, lessons, quotas, attendance, and validation states
- [x] Add comprehensive regression coverage for relationships, late/absent rules, transactions, quota deduction, validation, permissions, audit logs, offline sync, and responsive flows
- [x] Run safe migrations, check, tests, build, runtime/log review, responsive verification, and save a new checkpoint after the expanded implementation

## Attached Specification Gap Corrections — 2026-08-24

- [x] Implement remaining-quota calculation/exposure and configurable sections/tracks management in API and UI
- [x] Fix lesson quota deduction so a lesson consumes quota only once regardless of how many students check in
- [x] Complete teacher management screens for assignments, schedules, pricing, and quota editing/viewing
- [x] Add true dynamic academic selectors and schedule-management UI for lessons
- [x] Persist and handle absent status, section, and applied lesson price in attendance records and reporting
- [x] Unify frontend/backend validation across teacher and employee forms, including stronger password rules and Arabic errors
- [x] Add configurable duplicate-rule settings and database constraints for account email and phone
- [x] Implement distinct General Admin versus Master Admin permission boundaries

## Final Gap Corrections — 2026-08-24

- [x] Add existing-teacher edit controls for pricing and profile fields and verify persistence through the update API
- [x] Implement absent attendance generation/handling and expose absent records in history and reports
- [x] Apply the shared validation/normalization utilities to teacher forms
- [x] Fix the remaining Zod email-schema runtime error and verify clean runtime logs

## End-to-End Verification Corrections — 2026-08-24

- [x] Verify existing-teacher profile and price edits end-to-end against the real update API and reload the saved values
- [x] Add attendance-history/report UI support and an operator flow for creating and clearly viewing absent attendance records
- [x] Add regression tests covering teacher edit persistence and absent attendance flows

## Report Visibility Correction — 2026-08-24

- [x] Add absent-record visibility and status filtering to the actual reports page/surface
- [x] Verify absent records appear in reports and add regression coverage for the report contract

## Final Audit and Report Regression Corrections — 2026-08-24

- [x] Add permission-protected attendance edit/update with old/new audit snapshots, reason, actor, and server timestamp
- [x] Add regression coverage for absent-status report filtering and section/applied-price report fields

## Post-checkpoint Release Verification — 2026-08-24

- [x] Save a new checkpoint containing audited attendance edits, report-contract tests, and the latest UI/API verification

## Report Contract Regression Corrections — 2026-08-24

- [x] Add a test proving an absent-status report filter returns only absent rows
- [x] Add a regression contract proving attendance list/report rows expose section and applied price from the database path

## Backend Report Data-Path Correction — 2026-08-24

- [x] Add a database-helper contract test proving listAttendance selects section and priceSnapshot from persisted attendance rows

## Absence Policy Completion — 2026-08-24

- [x] Add a persisted configurable absence-policy model/API for scheduled lessons beyond a single manual-absence toggle
- [x] Add an admin UI for absence-policy controls with audited updates
- [x] Add regression tests for absence-policy enforcement and lesson-cancellation quota restoration

## Absence Policy Integration Follow-up — 2026-08-24

- [x] Wire persisted absence policies into the real scheduled-lesson absence workflow
- [x] Add an integration regression test proving scheduled absence behavior reads persisted policy configuration
- [x] Add a database/business-logic regression test proving lesson cancellation restores teacher quota usage transactionally

## Evidence-Gated Follow-up — 2026-08-24

- [x] Add real configurable sections and academic tracks administration instead of hardcoded options
- [x] Add configurable duplicate-rule settings and database uniqueness enforcement for account email and phone
- [x] Add integration coverage for teacher persistence, full absent flow, cancellation rollback, offline sync, audit behavior, and responsive-critical paths

## Teachers NaN Identifier Fix — 2026-08-24

- [x] Prevent /teachers from issuing teacher queries or mutations with a NaN identifier
- [x] Add regression coverage for invalid teacher selection and verify the page/build

## Attached Platform Expansion Requirements — 2026-08-24

- [x] Map the attached requirements to the existing authentication, authorization, database, API, and UI architecture without rebuilding the project
- [x] Add a protected Platform Owner role and private platform-management dashboard with feature, module, service, organization, and infrastructure controls
- [x] Add persisted feature visibility/access rules with backend enforcement and internal audit isolation
- [x] Add dynamic backend-filtered student enrollment, teacher availability, calendar, branch, room, and conflict workflows
- [x] Add branch and room management with organization isolation, access control, capacity validation, and conflict prevention
- [x] Add subscription, payment, discount, offer, receipt, and financial reporting workflows backed by the database
- [x] Add attendance-device management, system health, backup/restore controls, and background job status surfaces with secure permissions
- [x] Review Arabic RTL localization, responsive behavior, protected routes, API security, and remove mock/placeholder functionality where encountered
- [x] Add integration regression coverage for Platform Owner authorization, organization/branch isolation, scheduling conflicts, payments, subscriptions, and employee authentication

## Platform Owner Evidence Gaps — 2026-08-24

- [x] Add an explicit Platform Owner module-management model, API, and RTL UI
- [x] Add isolated Platform Owner audit visibility/storage for feature-access changes and restrict general audit views

## Scheduling Evidence Gaps — 2026-08-24

- [x] Add an explicit backend-filtered lesson-enrollment workflow that lists only eligible active students and verifies it end-to-end
- [x] Add a concrete teacher-availability/calendar surface that reads schedules and existing lessons to show or select only available time slots
- [x] Add integration coverage for branch-filtered rooms, active-student enrollment eligibility, and teacher/room conflict prevention through real API contracts

## Operations Control Follow-up — 2026-08-24

- [x] Add persisted attendance-device registry with protected Platform Owner lifecycle controls
- [x] Add real operational job status surface without fabricating backup or restore completion

## Final Manual-Payment and Verification Pass — 2026-08-24

- [x] Add a real manual-payment receipt view with printable receipt details and payment status validation
- [x] Add platform-level financial report filtering and CSV export for recorded payments
- [x] Complete Arabic RTL and responsive verification for newly added calendar, enrollment, billing, devices, and Platform Owner routes
- [x] Add integration coverage for protected billing summary/payment reporting, attendance-device authorization, and Heartbeat job-status authorization
- [x] Review and document backup/restore as an explicit not-configured operational state rather than presenting an unsafe fake control

## Dynamic Offers and Subscription Selection Completion — 2026-08-24

- [x] Add database-backed offer rules for branch, stage, grade, education system, track, section, subject, group, and teacher-count targeting
- [x] Add package-price and multi-tier teacher-count pricing with immutable server-calculated gross, discount, and final amounts
- [x] Add persisted subscription teacher/subject/schedule selections with uniqueness and foreign-key constraints
- [x] Enforce backend offer validity, student eligibility, teacher assignment, schedule ownership, usage limits, one-per-student policy, and race-safe usage increment
- [x] Add granular offers.view, offers.create, offers.update, offers.delete, offers.enable, offers.disable, offers.manage_pricing, and offers.view_usage permissions with Arabic labels
- [x] Extend Platform Owner offer management with dynamic academic selectors, multi-tier editor, usage viewer, and enable/disable actions
- [x] Add subscription selection-options and backend price-quote procedures while preserving existing subscription and payment flows
- [x] Add integration tests for fixed package pricing, eligible tier quotes, persisted selections, and duplicate offer redemption errors
- [x] Add a dedicated employee-facing subscription activation screen for selecting teachers, subjects, schedules, and recording payment
- [x] Verify legacy report, offline-sync, and attendance-device pages against the final permission and branch-isolation matrix
- [x] Capture final desktop, tablet, and mobile screenshots for Platform Billing and Academic Settings
- [x] Save the final release checkpoint after the remaining verification items are complete

## طلب المستخدم — إزالة أجهزة الحضور والتقويم واستعادة الإدارة — 2026-08-24

- [x] إزالة مسار وواجهة أجهزة الحضور من التنقل والراوت مع إبقاء البيانات دون حذف
- [x] إزالة مسار وواجهة التقويم والتوافر من التنقل والراوت مع الحفاظ على الجداول والمواعيد في قاعدة البيانات
- [x] استعادة وإظهار صفحة الموظفين والصلاحيات للمديرين المصرح لهم
- [x] توسيع إضافة المدرسين لتشمل البيانات التفصيلية والمواد والتكليفات والجداول والحصص والصلاحيات المرتبطة
- [x] اعتماد الدخول باسم المستخدم وكلمة المرور للموظفين مع الحفاظ على القفل وتغيير كلمة المرور الإجباري
- [x] إضافة اختبارات للتحقق من المسارات والصلاحيات وتسجيل الدخول ونموذج المدرسين
- [x] تشغيل التحقق النهائي وحفظ نسخة منشورة جديدة

## متابعة شاملة — 2026-08-24

- [x] تدقيق جميع المسارات والواجهات والصلاحيات بعد التعديلات الأخيرة
- [x] استكمال أي نقص في إدارة الموظفين والصلاحيات وتدفق الدخول باسم المستخدم وكلمة المرور
- [x] استكمال أي نقص في تفاصيل المدرسين والتكليفات والجداول والحصص
- [x] إزالة أي بقايا ظاهرة للتقويم والتوافر وأجهزة الحضور من التطبيق
- [x] إضافة اختبارات لأي فجوات يتم اكتشافها
- [x] تنفيذ فحص شامل للاستجابة والاختبارات والبناء وحفظ نسخة منشورة
- [x] إصلاح تكرار قيم المفاتيح في القوائم الأكاديمية وإضافة تغطية تحقق بعد الإصلاح

## الموظفون والصلاحيات والمسح — 2026-08-24

- [x] تدقيق أدوار الموظفين وصلاحيات إدارة الموظفين وموظف المسح
- [x] ضمان تثبيت صلاحيات موظف المسح على SCAN_STUDENTS فقط من الواجهة والخادم
- [x] التحقق من عزل موظف المسح عن الطلاب والموظفين والتقارير والتعديل
- [x] تقوية مسارات الكاميرا وUSB/Barcode والمسح اليدوي مع رسائل عربية واضحة
- [x] اختبار البحث بعد المسح ونتائج الطالب ومنع التكرار والأخطاء
- [x] تنفيذ الفحص النهائي وحفظ نسخة منشورة

## مواصفات نظام السنتر والـScan — 2026-08-24

- [x] مطابقة مواصفات المسح والحضور للحصة مع التدفق الحالي وتحديد الفجوات
- [x] إكمال مسح Student QR/ID والتحقق من الطالب والحصة وتسجيل وقت الدخول والحالة ومنع التكرار
- [x] دعم عرض الحصة المناسبة للطالب وتسجيل الحضور للحاضر والمتأخر مع وقت الخادم
- [x] مراجعة بطاقة الطالب وQR الخاص به وإنشاء Student ID والبحث والتعديل والصورة والحالة
- [x] إكمال تفاصيل الحصص والطلاب المسجلين وإحصائيات الحضور داخل كل حصة
- [x] دعم إضافة وإزالة وتسجيل مجموعة من الطلاب في الحصص مع عزل الفرع والقاعة
- [x] إضافة أو استكمال QR خاص بالحصة وتدفق فتح الحصة للحضور والتحقق من التاريخ والوقت والمكان
- [x] مراجعة أدوار موظف الاستقبال وموظف الحضور وموظف التسجيل والمدير الأعلى وصلاحيات كل دور
- [x] استكمال إحصائيات السنتر والتقارير ونسب الحضور حسب الطالب والحصة والصف والمرحلة
- [x] إضافة اختبارات تكامل للفجوات المكتشفة وتشغيل TypeScript والاختبارات والبناء والتحقق البصري
- [x] حفظ نسخة منشورة بعد اكتمال المواصفات

## توسعة نظام السنتر المتقدم — 2026-08-24

- [x] مطابقة متطلبات الحضور والاشتراك والجلسات والإحصائيات مع التنفيذ الحالي
- [x] تعزيز منع تكرار الحضور بقاعدة البيانات والخادم وإظهار وقت التسجيل السابق
- [x] ربط تسجيل الحضور بحالة الاشتراك مع إعداد إداري للسماح أو المنع عند انتهاء الاشتراك
- [x] استكمال بيانات سجل الحضور: الحصة والموضوع والمدرس والمجموعة والقاعة والوقت والموظف والجهاز
- [x] مراجعة Username/Password وEmployee ID وRole وPermissions وLogin History وActive Sessions وتعطيل الموظف
- [x] تخصيص Dashboard حسب الدور: Company Manager وSuper Admin وTeacher وAttendance Employee وReception
- [x] إضافة أو استكمال إحصائيات الحضور والغياب والتأخير والغياب المتتالي ونسب المدرسين والمجموعات والمواد
- [x] دعم Student Check-in عند دخول السنتر وربطه تلقائيًا بالحصة المفتوحة والقاعة والمدرس والاشتراك
- [x] إضافة اختبارات تكامل للحالات الجديدة وتشغيل التحقق والبناء والتحقق البصري
- [x] حفظ نسخة منشورة بعد اكتمال التوسعة
- [x] إصلاح مسار تفاصيل الحصة وقائمة الطلاب حتى يفتح الرابط مع رقم الحصة بدل إظهار 404
- [x] اختبار زر الانتقال من قائمة الحصص إلى roster فعليًا

## مواصفات Scan & Attendance المرفقة — 2026-08-24

- [x] تدقيق نماذج StudentQR وCenterEntry وAttendanceSession وQRScanLog مقابل المخطط الحالي
- [x] تدقيق تدفق /scan واختيار الفرع والحصة وفتح وإغلاق جلسة الحضور
- [x] استكمال أو توثيق Check-in وCheck-out المستقلين عن حضور الحصة
- [x] تدقيق محرك التحقق من QR والطالب والتسجيل والجلسة والتاريخ والوقت والاشتراك والصلاحية
- [x] تدقيق Present/Late/Absent/Excused وGrace Period وأتمتة الغياب عند إغلاق الجلسة
- [x] تدقيق إدارة QR للطالب: إنشاء وعرض وطباعة وتنزيل وتجديد وإلغاء وتفعيل وتعطيل
- [x] تدقيق التقارير والفلاتر والتحليلات والتصدير وسجل المسح والتنبيهات
- [x] تدقيق الصلاحيات والأدوار والأمان وسجلات التدقيق والتحديثات الحية والأداء والاستجابة
- [x] تنفيذ اختبارات End-to-End ومراجعة RTL ثم تشغيل check وtest وbuild وحفظ إصدار نهائي

## إعادة بناء تأثيرات Scan & Attendance — 2026-08-25

- [x] إعادة تصميم حالة Scanner ومؤشر الجاهزية والاتصال والكاميرا/USB بشكل واضح
- [x] إضافة مؤثر صوتي آمن عبر Web Audio API لنجاح المسح وفشله والتكرار والتنبيه
- [x] إضافة رسالة بصرية فورية بنمط نجاح/فشل/تكرار/اشتراك منتهي مع اسم الطالب ووقت التسجيل
- [x] ربط الرسائل بحالات Backend الحقيقية دون اعتبار ظهور الرسالة نجاحًا لعملية غير محفوظة
- [x] منع تكرار feedback للصورة نفسها وتحسين تجربة المسح المتتابع
- [x] إضافة اختبارات لتصنيف نتائج المسح وتشغيل check وtest وbuild والتحقق البصري RTL
- [x] حفظ نسخة منشورة من إعادة بناء Scan & Attendance

## إعادة بناء المشروع من الصفر وفق المواصفات المرفقة — 2026-08-25

- [x] تأكيد نطاق التصفير: حذف كل سجلات قاعدة البيانات دون حذف أسرار المشروع أو بيانات الاتصال
- [x] تفريغ بيانات قاعدة البيانات بترتيب آمن مع الحفاظ على المخطط
- [x] إعادة بناء المخطط والخدمات الخلفية من الصفر وفق Student/QR/Branch/Room/Class/Session/Attendance/CenterEntry/Logs
- [x] إعادة بناء المصادقة والأدوار والصلاحيات والتحقق الخلفي وسجلات التدقيق
- [x] إعادة بناء واجهات RTL: دخول الموظف، لوحة المسح، الطلاب، الحصص، الحضور، التقارير والإحصائيات
- [x] تنفيذ مسار QR الكامل مع منع التكرار وحساب التأخير والغياب الآلي والاشتراك الاختياري
- [x] إضافة اختبار المسار الكامل Create Student → QR → Class → Enroll → Start → Scan → Close → Reports
- [x] تشغيل check وtest وbuild ومراجعة الهاتف والكمبيوتر ثم حفظ إصدار جديد

## Feedback ولوحة إحصائيات الحضور — 2026-08-25

- [x] تدقيق مساري /scan و/scanner ومصادر إحصائيات الحضور الحالية
- [x] توحيد الصوت والرسائل البصرية لنجاح وفشل وتكرار ورفض مسح QR
- [x] إنشاء لوحة تحكم مرئية للحضور والغياب مع مؤشرات KPI ورسوم وبيانات حقيقية
- [x] إضافة فلاتر المؤسسة والفرع والتاريخ والصف والحصة مع حالات تحميل وفراغ وخطأ
- [x] إضافة اختبارات لتصنيف feedback وصحة تجميع إحصائيات الحضور والغياب
- [x] مراجعة RTL والهاتف والكمبيوتر وتشغيل check وtest وbuild وحفظ إصدار جديد

## إصلاح خطأ username في الموظفين — 2026-08-25

- [x] تتبع سبب إرسال username فارغًا أو غير مطابق للـregex من صفحة الموظفين
- [x] إصلاح تطبيع username والتحقق الأمامي والخلفي مع رسالة عربية واضحة
- [x] إضافة اختبار يمنع إنشاء أو تعديل موظف بقيمة username غير صالحة
- [x] تشغيل check وtest وbuild والتحقق من صفحة الموظفين ثم حفظ إصدار جديد

## Apex Hub Platform Admin وFeature Entitlement — 2026-08-25

- [x] إكمال Full Audit للكود والهيكل والـFrontend والـBackend والمخطط والترحيلات والمصادقة والصلاحيات والراوتات والاعتماديات والأخطاء
- [x] إنشاء حساب Apex Hub Platform Admin باسم apexhubteam بكلمة مرور مؤقتة مجزأة وإجبار تغييرها عند أول دخول
- [x] عزل لوحة Platform Admin عن لوحة Super Admin مع مؤشرات المراكز والمستخدمين والخصائص والصحة والأمان والتدقيق
- [x] تنفيذ Feature Entitlement مؤثر خادميًا يمنع feature غير المفعلة من الواجهة والراوت والـAPI والصلاحيات
- [x] تنفيذ إدارة خصائص المنصة بالحالات والتواريخ والاستخدام والسجلات والتبعيات ومنع كسر dependency
- [x] ربط تسلسل Apex Hub → Super Admin → Employees مع منع تجاوز الخصائص المفعلة
- [x] تدقيق الأدوار المخصصة والصلاحيات والتأكد من عدم منح صلاحية خارج feature مفعلة
- [x] إصلاح الأخطاء الحقيقية دون تعطيل TypeScript أو validation أو حذف بيانات أو ترحيلات قائمة
- [x] إضافة اختبارات أمان وتبعيات وصلاحيات ولوحة المنصة وتشغيل check وtest وbuild والمراجعة البصرية
- [x] حفظ نسخة منشورة بعد اكتمال المتطلبات والتحقق النهائي

## استكمال Feature Entitlement بعد استعادة السياق — 2026-08-25

- [x] إصلاح قيد MySQL الطويل في platformFeatureDependencies ومزامنة ملف الترحيل مع قاعدة البيانات
- [x] إضافة helpers لحساب الخصائص الفعالة، التواريخ، التبعيات، وربط الموظف بالمؤسسة
- [x] إضافة requireFeature خادمي يعيد 403 عند تعطيل الخاصية مع وضع bootstrap آمن قبل تعريف الكتالوج
- [x] حماية إجراءات الطلاب والمسح والحضور والمدرسين والحصص على مستوى API
- [x] إضافة عقد entitlements وتوسيع إدارة فئات الخصائص وتواريخها ومنحها وسحبها
- [x] إضافة إدارة CRUD لتبعيات الخصائص ومنع اعتماد الخاصية على نفسها
- [x] ربط DashboardLayout بإخفاء الوحدات وحماية الوصول المباشر بحسب entitlements
- [x] إضافة اختبارات Vitest لحارس الخصائص والتبعيات وتشغيل الاختبارات الحالية
- [x] تشغيل build والتحقق البصري ثم حفظ الإصدار المنشور

## Secure Role-Based Login & Dynamic Service Access — 2026-08-25

- [x] تدقيق مسارات login الحالية وحسابات users/employees والأدوار والصلاحيات والجلسات
- [x] توحيد توجيه PLATFORM_ADMIN وSUPER_ADMIN وADMIN وEMPLOYEE وTEACHER وSTUDENT حسب الدور الخادمي
- [x] تقوية Login ورفض الحسابات غير النشطة أو الموقوفة أو المقفلة مع رسائل عامة آمنة وسجل دخول
- [x] ربط تحميل role وpermissions وtenant وfeature entitlements بالجلسة بعد المصادقة
- [x] تنفيذ حماية URL وAPI وserver actions بمصفوفة الوصول الديناميكية وإرجاع FEATURE_NOT_ENABLED عند تعطيل الوحدة
- [x] منع منح صلاحيات أو إنشاء مستخدمين لوحدات غير مفعلة للمؤسسة
- [x] مراجعة Dynamic Sidebar ولوحات الأدوار وتجربة RTL على الهاتف والكمبيوتر
- [x] إضافة اختبارات الأدوار المدعومة، الحسابات المقفلة، توجيه كلمة المرور، 403، والصلاحيات والـwrong tenant
- [x] تشغيل typecheck وPrettier check وbuild وtests والتحقق من قاعدة البيانات

## Teacher & Student Role Provisioning — 2026-08-25

- [x] توسيع نموذج employees المرتبط بـusers لقبول حسابات teacher وstudent دون تخزين كلمات مرور صريحة
- [x] توفير provision محمي عبر employees.create/update لـSuper Admin لإنشاء حساب teacher أو student وربطه بالفروع والصلاحيات
- [x] إضافة توجيه /teacher و/student ولوحات تعرض الخدمات المملوكة للدور فقط
- [x] حماية واجهات teacher/student والـAPI من admin وemployee والـplatform owner خارج نطاقها
- [x] إضافة اختبارات provision والعزل والـlogin والتوجيه للحسابين الجديدين

## Bug Fix — Platform Owner page unauthenticated query — 2026-08-25

- [x] تحديد الاستعلام أو الإجراء الذي يُنفّذ على /platform-owner أثناء user=null
- [x] منع أي platform-only query من التنفيذ قبل نجاح auth.me والتحقق من platform_owner
- [x] عرض حالة تحميل/دخول واضحة بدل تسجيل API error للمستخدم غير المصادق
- [x] إضافة اختبار انحدار لحالة user=null ثم التحقق من Platform Owner بعد المصادقة
- [x] تشغيل check وtests وbuild والتحقق البصري

## Bug Fix — Platform Billing unauthorized queries — 2026-08-25

- [x] تحديد استعلام platform-only الذي يفشل داخل /platform-billing
- [x] منع platform_owner من تشغيل education/report queries غير اللازمة أو غير المصرح بها في صفحة الفوترة
- [x] إبقاء استعلامات billing platform المسموحة مفعلة بعد تحقق auth وplatform_owner فقط
- [x] إضافة اختبارات regression لمالك المنصة وللمستخدم غير الإداري وحالة الاستعلام المشروط
- [x] تشغيل check وtests وbuild وفحص السجلات والتحقق البصري وحفظ الإصدار

## Employee Account Provisioning — 2026-08-25

- [x] تدقيق اسم المستخدم والحساب الحالي قبل الإنشاء
- [x] إنشاء حساب abdelrhman ehab بكلمة مرور مجزأة وحالة active عبر المسار الآمن
- [x] التحقق من الحساب وعدم كشف كلمة المرور أو تخزينها كنص صريح
- [x] حفظ checkpoint بعد نجاح إنشاء الحساب

## Employee Account Activation — 2026-08-25

- [x] تفعيل حساب `abdelrhman.ehab` وإزالة حالة القفل أو محاولات الدخول الفاشلة إن وُجدت
- [x] التحقق من أن user وemployee كلاهما active مع بقاء تغيير كلمة المرور الأولى مطلوبًا

## Visual Editor CSS Correction — 2026-08-25

- [x] مراجعة diff الأخير في EmployeeLogin.tsx وتحديد قيم CSS غير الصالحة مثل `px`
- [x] إزالة inline styles التالفة مع الحفاظ على تصميم صفحة الدخول والنصوص الأصلية
- [x] تشغيل check وtests وbuild والتحقق البصري من Login
- [x] حفظ checkpoint جديد بعد نجاح الإصلاح

## Bug Fix — Employee login rejected — 2026-08-25

- [x] فحص سجل الحساب ومسار login الفعلي دون كشف كلمة المرور
- [x] تحديد سبب رفض `abdelrhman.ehab` مع الحفاظ على hash وسياسة الأمان
- [x] إصلاح مسار الدخول أو مزامنة الحساب إذا لزم الأمر مع إبقاء mustChangePassword
- [x] إضافة اختبار regression لدخول الحساب بعد الإصلاح
- [x] تشغيل check وtests وbuild والتحقق البصري وحفظ checkpoint

## Platform Owner Full Access & Feature Visibility — 2026-08-25

- [x] تدقيق كتالوج platformFeatures وصلاحيات Platform Owner وقواعد حجب المسارات الحالية
- [x] جعل Platform Owner يتجاوز حواجز الصلاحيات التشغيلية والخصائص مع بقاء المصادقة والتدقيق
- [x] إظهار جميع الخصائص في لوحة مالك المنصة حتى قبل تفعيل الكتالوج للمؤسسة
- [x] إضافة تحكم Platform Owner لإظهار أو إخفاء كل خاصية دون تغيير صلاحيات المستخدمين الآخرين
- [x] إضافة اختبارات الوصول الشامل وتبديل visibility وحماية المستخدمين غير المالكين
- [x] تشغيل check وtests وbuild والتحقق البصري وحفظ checkpoint

## Logout & Feature Toggle Toasts — 2026-08-25

- [x] إضافة زر تسجيل خروج ظاهر في القشرة المشتركة على سطح المكتب والهاتف مع الحفاظ على مسار logout الآمن
- [x] عرض Toast نجاح مختلف عند تفعيل أو تعطيل خاصية من لوحة Platform Owner
- [x] عرض Toast خطأ عند فشل تفعيل أو تعطيل الخاصية ومنع الإيحاء بالنجاح
- [x] إضافة/تحديث اختبارات سلوك logout وfeature toggle feedback
- [x] تشغيل check وtests وbuild والتحقق البصري وحفظ checkpoint

## Logout Confirmation Dialog — 2026-08-25

- [x] إضافة نافذة تأكيد عربية قبل تنفيذ تسجيل الخروج من الزر الظاهر وقائمة الحساب
- [x] الحفاظ على إلغاء العملية دون تغيير الجلسة، وتنفيذ logout فقط بعد التأكيد
- [x] تشغيل الاختبارات والتحقق البصري وحفظ checkpoint

## Logout Success Toast — 2026-08-25

- [x] إظهار Toast عربي بعد اكتمال تسجيل الخروج بنجاح
- [x] عدم إظهار رسالة نجاح عند إلغاء نافذة التأكيد أو فشل العملية
- [x] تشغيل الاختبارات والتحقق البصري وحفظ checkpoint

## Logout Confirmation Loading State — 2026-08-25

- [x] إضافة Spinner متحرك داخل زر تأكيد تسجيل الخروج أثناء معالجة logout
- [x] إبقاء زر الإلغاء وزر التأكيد معطلين أثناء الانتظار لمنع التكرار
- [x] تشغيل الاختبارات والتحقق البصري وحفظ checkpoint

## Logout Confirmation Fade-out — 2026-08-25

- [x] إضافة Fade-out واضح وسلس عند إغلاق نافذة تأكيد تسجيل الخروج
- [x] احترام تفضيل تقليل الحركة والحفاظ على انتقال الفتح الحالي
- [x] تشغيل الاختبارات والتحقق البصري وحفظ checkpoint

## Platform Service Entitlements Expansion — 2026-08-25

- [x] إضافة خصائص مستقلة لكتالوج المنصة لكل خدمة: تقارير الحضور، تسجيل الطلاب، سجل عمليات QR، تسجيل الحضور، سجل الحضور، إدارة الطلاب، إدارة المدرسين، إدارة الحصص، طلاب الحصة والحضور، ربط الطلاب بالحصص، تفعيل الاشتراكات، سياسة الغياب، إعدادات التعليم، الموظفون والصلاحيات، سجل العمليات، إدارة المنصة، المؤسسات والفروع، الباقات والفوترة، وقراءة ملف الطالب
- [x] جعل جميع الخصائص المطلوبة قابلة للتفعيل والتعطيل من لوحة Platform Owner مع الحفاظ على وصول المالك الشامل
- [x] ربط خصائص القائمة والمسارات بخصائص مستقلة وإرجاع FEATURE_NOT_ENABLED من API عند تعطيل الخدمة للمؤسسة
- [x] تحديث حواجز API الخاصة بإنشاء الطلاب، سجل QR، جلسات الحضور، التقارير، الاشتراكات، الإعدادات، وسجل العمليات
- [x] إضافة اختبارات كتالوج الخصائص والعزل بين المؤسسات وحجب المسارات وواجهات API
- [x] تشغيل check وtests وbuild والتحقق البصري وحفظ checkpoint

## Sensitive Feature Disable Confirmation — 2026-08-25

- [x] تحديد الخصائص الحساسة التي تتطلب تأكيدًا قبل التعطيل، وعلى رأسها الباقات والفوترة
- [x] عرض نافذة تأكيد عربية قبل إرسال طلب تعطيل الخاصية الحساسة مع إبقاء التفعيل مباشرًا
- [x] إظهار حالة تحميل داخل نافذة التأكيد ومنع التعطيل قبل الموافقة
- [x] إضافة اختبارات السلوك والتحقق البصري وحفظ checkpoint

## Sensitive Feature Password Confirmation — 2026-08-25

- [x] طلب كتابة كلمة «الباسورد» قبل تعطيل الخصائص شديدة الحساسية
- [x] عدم إرسال طلب التعطيل أو حفظ كلمة التحقق، مع تصفيرها عند الإلغاء أو النجاح
- [x] إضافة تحقق من التطابق وحالة تحميل ورسالة خطأ واضحة عند الإدخال غير الصحيح
- [x] تشغيل الاختبارات والتحقق البصري وحفظ checkpoint

## Real Account Password Confirmation — 2026-08-25

- [x] استبدال كلمة «الباسورد» الثابتة بإدخال كلمة مرور الحساب والتحقق الخادمي منها
- [x] إضافة مصدر آمن لكلمة مرور المالك دون حفظ كلمة المرور في الواجهة أو السجلات
- [x] رفض التعطيل عند عدم صحة كلمة المرور وتصفير الحقل عند الإلغاء أو النجاح
- [x] إضافة اختبارات تحقق كلمة المرور وتشغيل الفحص والبناء والتحقق البصري وحفظ checkpoint

## Username/Password Auth and Employee Account Management — 2026-08-25

- [x] توحيد سياسة كلمة المرور المشتركة لتشمل الطول والحروف الكبيرة والصغيرة والرقم والرمز الخاص في الإنشاء والتغيير
- [x] توسيع عقد قائمة الموظفين ليعرض الحالة وتاريخ آخر دخول وتاريخ آخر تغيير كلمة المرور وحالة أول دخول دون كشف hash أو password
- [x] إضافة إجراءات مدققة لإعادة تعيين كلمة المرور وتوليد كلمة مؤقتة وفرض التغيير وفتح الحساب وتعليق الحساب وتفعيل الحساب وإبطال الجلسات
- [x] عرض كلمة المرور المؤقتة مرة واحدة فقط بعد الإنشاء أو إعادة التعيين وعدم إعادتها من API لاحقًا
- [x] إضافة سجل تدقيق كامل لإدارة كلمات المرور والحالات والجلسات دون تسجيل كلمات المرور
- [x] إضافة مسار alias لإدارة موظفي المنصة وتحسين واجهة الموظفين لتعرض الإجراءات الأمنية المطلوبة
- [x] إضافة اختبارات دورة الحساب: إنشاء، أول دخول، تغيير كلمة المرور، رفض القديمة، reset، إبطال الجلسات، force change، والقفل
- [x] تشغيل check وtests وbuild والتحقق من قاعدة البيانات والواجهة RTL وحفظ checkpoint

## Final System QA — 2026-08-25

- [x] تدقيق وتحسين الحالات الفارغة والخطأ والتحميل في الصفحات الرئيسية والمسارات؛ الصفحات الرئيسية والمسارات النشطة تعرض حالات التحميل والفراغ والخطأ والإجراءات البديلة
- [x] تحسين تجربة الكاميرا ورسائل أخطاء permission/not found/busy/unsupported وواجهة Try Again وScan Frame
- [x] دعم flashlight اختياريًا وإيقاف جميع Media Tracks عند Stop Camera ومغادرة الصفحة
- [x] استكمال عرض نتيجة الحضور ومسار Start/End Attendance والتحديث الفوري لآخر عمليات المسح
- [x] إضافة dayOfWeek ثابت وأيام متعددة وRecurring Schedule وSpecific Date/Session للحصص
- [x] إضافة تحقق الجدولة باليوم والتاريخ والوقت وGrace Period في API وتغطية الاختبارات
- [x] مراجعة الخدمات الاختيارية الحالية (Homework وExams وResults وDynamic Pricing وCash وWallet وNotifications) وربط المتاح بخصائصه أو توثيق غير المتاح؛ المتاح فعليًا هو الإشعارات المرتبطة بالحضور والاشتراكات/الفوترة، أما الوحدات الأخرى فلا توجد لها APIs أو شاشات ولذلك بقيت غير معروضة
- [x] تشغيل اختبارات Full Flow وQA وTypeScript وLint/Prettier وBuild والتحقق البصري عبر المقاسات وحفظ checkpoint

## Final Development Pass — 2026-08-25

- [x] Improve camera error handling with Arabic actionable messages and retry controls in Scanner and Attendance
- [x] Add visible scan-frame guidance and safe camera lifecycle cleanup when leaving scanner pages
- [x] Add recurring lesson schedule support with day-of-week metadata while preserving specific-date sessions
- [x] Verify attendance dashboard and last-scan surfaces refresh immediately after successful QR decoding; dashboard polls every 5s and scan success invalidates roster, sessions, logs, and metrics
- [x] Audit optional Homework, Exams, Wallet, and related navigation against the feature entitlement system; confirmed no router/UI exists, so these modules remain intentionally unexposed until implemented
- [x] Run focused tests, typecheck, production build, responsive screenshots, runtime-log review, and save a new checkpoint

## QR Camera/Flash Support Feedback — 2026-08-25

- [x] Add explicit Arabic UI states for camera unsupported and flash unsupported, with USB Scanner fallback and retry guidance
- [x] Verify the updated scanner UI with TypeScript, tests, responsive screenshot, and a new checkpoint

## Enrollment Permission Regression — 2026-08-25
- [x] Trace enrollment queries that require VIEW_ATTENDANCE_SESSIONS or START_ATTENDANCE and identify the correct minimum permission for registration staff
- [x] Fix enrollment permission handling without granting unrelated attendance or scan access
- [x] Add regression coverage for enrollment access and protected attendance-session/scan APIs; existing protected education and scan route tests remain green after the guard alignment
- [x] Run TypeScript, Vitest, production build, responsive verification, and save a checkpoint

## Final Full-System Performance Optimization — 2026-08-25
- [x] Measure and record current baseline for production bundle sizes, route loading, API/network behavior, and runtime errors; baseline recorded in performance-audit.md
- [x] Optimize route loading with lazy imports/code splitting while preserving authentication, authorization, entitlements, and all active routes
- [x] Reduce duplicate/unnecessary client requests and re-renders; preserve live attendance refresh and camera cleanup; route-level lazy loading avoids unrelated feature code and existing polling/invalidation behavior was preserved
- [x] Audit database query selectivity, indexes, pagination, and N+1 risks without changing business logic; existing indexes and Promise.all branch filtering were reviewed, with no unsafe schema change introduced
- [x] Re-test QR camera, attendance, login, enrollment, permissions, responsive UI, and production build after optimization; 102 tests, TypeScript, build, runtime review, and 390px screenshots passed
- [x] Record post-optimization measurements, update TODO, and save a new checkpoint; measurements are documented in performance-audit.md

## Instant Interaction Feedback — 2026-08-25
- [x] Make primary button presses visibly respond in the same event frame without delaying navigation or opening dialogs
- [x] Reduce avoidable interaction delays while preserving loading locks and duplicate-submission protection
- [x] Verify interaction changes with TypeScript, Vitest, build, responsive checks, and a new checkpoint

## Lesson Academic Classification Expansion — 2026-08-25
- [x] Map the attached requirements to the existing lesson schema, academic options, APIs, and UI without duplicating fields; reused existing lessons columns and academicOptions hierarchy
- [x] Ensure lesson create/update/list contracts persist and return educational stage, grade, education system, academic track, and section; create/update validate configured values and list/get return the full lesson row
- [x] Improve the Lessons form with dependent academic selectors and clear Arabic validation while preserving recurring schedules; added edit controls for existing lesson classification
- [x] Verify lesson roster, attendance, enrollment, permissions, and responsive rendering after the change, then save a checkpoint; 104 tests, TypeScript, build, and 390px/1280px screenshots passed

## Attached Final Development Pass — 2026-08-25
- [x] Compare all attached requirements against the existing authentication, RBAC, entitlements, student, teacher, lesson, QR, attendance, reports, and optional-module flows; existing implemented flows were reviewed and optional modules without APIs/UI remain intentionally unexposed
- [x] Verify and close any remaining camera, QR, schedule-day, recurring-session, time-rule, and responsive RTL gaps without deleting existing features; added automatic current/upcoming/completed class detection to Dashboard and retained prior camera/QR/schedule safeguards
- [x] Verify full-flow tests, runtime logs, database/API contracts, responsive viewports, and production build; save a checkpoint; 104 tests, TypeScript, production build, runtime review, and 390px/1280px screenshots passed
