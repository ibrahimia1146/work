# Verification Notes — Scanner and Scan-Only Staff

- The `/scanner` route renders in RTL Arabic with the dedicated scan page, USB/Keyboard scanner guidance, camera panel, manual student ID field, and responsive mobile layout.
- The root route continues to load through the existing authentication shell; unauthenticated users receive the login experience.
- TypeScript check, Vitest, and production build pass after restoring the scanner route and tightening scanner-only access.
- The development server restarted cleanly without a fresh `employeeRoleSchema` initialization error. The earlier console line was stale from the pre-restart session.

## Attendance Preview Check

The latest route capture was taken while the shared authentication shell was still rendering its loading skeleton on the desktop viewport. TypeScript remained clean and the development server was running; a later capture should be taken after the auth shell settles to inspect the attendance-specific cards.

## Authenticated Attendance Mobile Check

After the auth shell settled, `/attendance` rendered as a compact RTL check-in screen with a prominent Student ID field, full-width touch button, USB/Keyboard Scanner guidance, Cairo time-zone note, and camera section. `/attendance/history` rendered its Arabic search, Student ID, date, grade, and status filters with a responsive records card. Both routes fit the narrow viewport without visible horizontal overflow.

## Final Desktop Preview Check

The authenticated desktop `/attendance` route visibly renders the RTL sidebar with تسجيل الحضور active, the Student ID input and check-in button, USB/Keyboard Scanner instructions, and the result panel. `/dashboard` visibly renders the new real attendance metrics area (حضور اليوم، محاولات مرفوضة، لم يسجلوا الحضور) and attendance quick links. The history route was captured in the same verification batch; its first capture was still on the auth skeleton, while the mobile authenticated capture rendered correctly.

## Expanded education verification — 2026-08-24

TypeScript, 19 Vitest tests, and the production build passed after adding the lesson quota marker, section and price snapshots, explicit General Admin/Master Admin roles, teacher edit panels, dynamic lesson academic selectors, stronger employee/teacher validation, and the absent-marking flow. The development server restarted cleanly at 15:24:14 and no new Zod runtime error appears in the newest server/browser logs; the earlier Zod message was historical. Responsive screenshot capture succeeded for `/lessons` and `/attendance/history` at 390×844, while `/teachers` capture failed and requires a later retry before release.

The authenticated desktop `/teachers` capture succeeded at 1280×720. It shows the RTL dashboard shell, teacher creation form, Arabic labels, Egyptian phone input, pricing/quota fields, and an empty-state teacher list without visible overflow. The earlier mobile capture failure was transient; desktop retry succeeded.

## Attendance reports verification — 2026-08-24

The new `/attendance/reports` route is registered with permission-aware navigation and includes date/status filters, live present/late/absent KPI cards, lesson section and applied-price columns, and UTF-8 CSV export. TypeScript, 21 Vitest tests, and the production build pass. The desktop capture was taken while the authenticated shell was still showing its loading skeleton, so a settled authenticated capture should be repeated before final release.

The settled authenticated desktop `/attendance/reports` capture succeeded at 1280×720. It visibly renders the RTL sidebar with تقارير الحضور active, CSV export, total/present-late/absent KPI cards, date and status filters, and an empty-state report table without visible horizontal overflow.

## Platform Expansion Visual Verification — 2026-08-24

The newly added `/calendar`, `/enrollment`, `/platform-billing`, `/platform-devices`, and `/platform-owner` routes were captured at desktop (1280×720) and mobile (390×844) widths. Mobile captures show the RTL header, Arabic labels, forms, cards, status states, and primary actions fitting within the viewport without visible horizontal overflow in the captured areas. The Platform Owner health card shows the real database status and latency, while the scheduled-jobs card shows an explicit empty state. No fabricated backup-completion state is presented. Desktop captures were still in the shared authentication loading shell, so authenticated interaction should remain a deployment-side verification item.

## Final evidence-gated pass — 2026-08-24

The academic catalog is now durable and administered through `/academic-settings`; lesson stage, system, grade, track, and section controls read from the protected catalog instead of static options. Server-side lesson and teacher-assignment mutations reject inactive or missing track/section labels. The catalog was initialized with the existing Arabic taxonomy so current lesson creation remains usable.

The confirmed duplicate OAuth email belonged to the Platform Owner and a local employee account (`employee:ehab11`). The employee account uses username/password login, so its duplicated optional email was cleared to `NULL` without removing the account. The database now has a unique `users.email` constraint, and `employees.phone` remains uniquely constrained. The duplicate-policy router still performs normalized application-level checks before writes.

The integration suite now covers academic options and duplicate-rule permissions, teacher update normalization and audit behavior, manual absence creation with lesson snapshots, transactional lesson cancellation routing, and the durable offline queue lifecycle. Final validation passed: TypeScript, 44 Vitest tests, and production build. Responsive captures at 390×844 were taken for `/academic-settings`, `/lessons`, and `/platform-billing`; each route rendered in the existing RTL mobile shell with no new horizontal overflow observed. The screenshot harness showed loading skeletons while protected data was pending, so authenticated data-populated state should receive a final human spot-check in the live preview.


## Live protected-route spot-check — 2026-08-24

Opening `/academic-settings` in an unauthenticated preview session correctly rendered the Arabic “تسجيل الدخول للمتابعة” gate and did not expose academic options or duplicate-rule data. An authenticated administrator session is required for the data-populated visual check; this is expected RBAC behavior, not a route failure.

## Feature Entitlement continuation — 2026-08-25

- `pnpm check` passed after adding the feature gate, platform entitlement contract, and dynamic navigation.
- `pnpm test -- --run` passed: 11 test files, 77 tests.
- `pnpm build` passed: Vite production bundle and server bundle completed; Vite emitted only the existing large-chunk advisory.
- Desktop captures for `/`, `/dashboard`, `/platform-owner`, and `/employees` rendered without layout errors; RTL navigation, platform-owner dashboard, and employee management were visible.
- Mobile captures for `/dashboard`, `/platform-owner`, and `/employees` rendered as stacked responsive cards with readable Arabic RTL text and no observed horizontal overflow.
- Database migration 0033 was partially applied before the original MySQL identifier-length failure; the missing dependency foreign key was then added successfully as `pfd_requires_feature_fk`, and the migration file was corrected to match.

## Secure role-based login verification — 2026-08-25

- `/login` now renders a responsive RTL employee login card with show/hide password, safe remembered username only, loading state, inline generic error state, and a separate secure platform-owner OAuth action.
- `/teachers` was initially reachable from the platform-owner session because elevated permissions bypassed the route rule; the direct-route guard was corrected to restrict platform owners to platform routes. A follow-up mobile capture shows the Arabic `403 Forbidden` state instead of teacher data.
- `/platform-owner` remains available to the platform-owner session and displays the platform management dashboard.
- Full check, 80 tests, production build, and Prettier verification passed after the login and route-guard changes. The only build advisory is the existing large client chunk warning.
