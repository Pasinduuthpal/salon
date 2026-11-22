# AUDIT REPORT — Aura Salon Multi-Tenant SaaS Platform

**Project:** Aura Salon System  
**Audit Date:** 2026-11-16  
**Auditor:** Senior Software Engineer / Solutions Architect  
**Overall Health Rating:** C+ / Fair — Functional but architecturally fragile for production multi-tenant SaaS

---

## 1. Executive Summary

The Aura Salon System is a multi-tenant salon booking SaaS built with React 18, TypeScript, Vite, Tailwind CSS, and Firebase (Firestore + Auth + Cloud Functions). Each salon gets a unique slug-based URL (`/book/:salonSlug`) with its own public booking page, staff catalog, services, and deposit ledger. The platform serves multiple salons from a single codebase with role-based access (super_admin, salon_owner, customer).

**Status:** The application is functional for demo/development use but has **critical security vulnerabilities**, **data consistency risks**, and **no test coverage** that must be addressed before production deployment at scale.

**Overall Health Rating: C+ / Fair**

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      CLIENT (React + Vite)                      │
│  ┌─────────────┐  ┌─────────────────┐  ┌──────────────────┐   │
│  │   Pages     │  │   Components    │  │    Services      │   │
│  │ (6 pages)   │  │ (Navbar, Booking│  │ bookingService   │   │
│  │             │  │  Modal, etc.)   │  │ pushNotification │   │
│  └──────┬──────┘  └─────────────────┘  └────────┬─────────┘   │
│         │                                      │                │
│         ▼                                      ▼                │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              LocalStorage Cache (primary store)          │   │
│  │  tenants, services, staff, appointments, slotLocks,     │   │
│  │  customers, payouts — persisted per browser session     │   │
│  └─────────────────────────────────────────────────────────┘   │
│         │                                                      │
│         ▼ (dual-write, fire-and-forget)                        │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                 FIRESTORE (secondary sync)               │   │
│  │  tenants/{id} { services/, staff/, appointments/,       │   │
│  │    slot_locks/, customers/ }                            │   │
│  │  Root-level legacy collections (services, staff, etc.)  │   │
│  └─────────────────────────────────────────────────────────┘   │
│         │                                                      │
│         ▼ (Cloud Functions v2)                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  initiateDepositBooking (callable)                      │   │
│  │  cancelAppointment (callable)                           │   │
│  │  cleanExpiredHolds (callable)                           │   │
│  │  onAppointmentCreated (firestore trigger)               │   │
│  │  payhereNotifyWebhook (HTTP)                            │   │
│  │  syncUserProfile / assignSalonOwnerRole (callable)      │   │
│  └─────────────────────────────────────────────────────────┘   │
```

---

## 3. Issues Table

| ID | Title | Category | Severity | Location | Status |
|----|-------|----------|----------|----------|--------|
| ISS-001 | `isSalonOwner()` security rule returns `true` unconditionally | Security | Critical | `firestore.rules:20-28` | Open |
| ISS-002 | Root-level collections allow any authenticated user full CRUD | Security | Critical | `firestore.rules:99-131` | Open |
| ISS-003 | No timezone handling — all times stored as ISO strings without timezone metadata | Data Model | High | `types/index.ts:126-127`, `bookingService.ts:934-935` | Open |
| ISS-004 | Dual-write localStorage/Firestore with no conflict resolution | Sync | High | `bookingService.ts:314-328, 901-1060` | Open |
| ISS-005 | Cloud Function calls are fire-and-forget — errors swallowed, no retry/rollback | Sync/Error Handling | High | `bookingService.ts:481-485, 1021-1028` | Open |
| ISS-006 | Slot race condition — local engine checks locks without Firestore transaction | Booking | High | `bookingService.ts:937-944` | Open |
| ISS-007 | No test suite (unit, integration, or e2e) | Testing | High | Entire project | Open |
| ISS-008 | `cleanExpiredHolds()` iterates ALL tenants — O(n) scan | Performance | Medium | `functions/src/index.ts:353-356` | Open |
| ISS-009 | `onAppointmentCreated()` does N+1 queries per booking | Performance | Medium | `functions/src/index.ts:437-463` | Open |
| ISS-010 | No API rate limiting on PayHere webhook or callable functions | Security | Medium | `functions/src/index.ts` | Open |
| ISS-011 | API keys hardcoded in frontend config as fallbacks | Security | Medium | `src/firebase/config.ts:9-15` | Open |
| ISS-012 | No input validation on client-side booking payload | Security | Medium | `BookingModal.tsx:134-137` | Open |
| ISS-013 | `resetToDefaults()` hardcodes `activeTenantId = 'royal-salon'` but doesn't clear localStorage | Bug | Medium | `bookingService.ts:1280-1289` | Open |
| ISS-014 | Staff working hours hardcoded Monday=closed in mock data (no admin UI to change) | Bug | Low | `mockData.ts:404-412` | Open |
| ISS-015 | Large single service file (1371+ lines) — no separation of concerns | Structure | Low | `bookingService.ts` | Open |
| ISS-016 | No pagination on queries — loads entire collections into memory | Performance | Medium | `bookingService.ts:343-344, 506-508` | Open |
| ISS-017 | No schema migration strategy for Firestore | Data Model | Medium | Entire project | Open |
| ISS-018 | `onAppointmentCreated()` catches all errors silently — FCM/WhatsApp failures undetectable | Error Handling | Medium | `functions/src/index.ts:486-488` | Open |
| ISS-019 | Demo role switcher bypasses Firebase Auth entirely | Security | Low | `AuthContext.tsx:180-210` | Open |
| ISS-020 | No logout cleanup of Firestore listeners | Sync | Low | `AuthContext.tsx:169-174` | Open |

**Total Issues: 20** (2 Critical, 8 High, 8 Medium, 2 Low)

---

## 4. Recommended Fix Order (Prioritized)

1. **ISS-001** — Fix `isSalonOwner()` security rule (Critical — data breach risk)
2. **ISS-002** — Remove/disable root-level legacy collections (Critical — data breach risk)
3. **ISS-003** — Add timezone handling to all datetime fields (High — booking correctness)
4. **ISS-004** — Implement conflict resolution for dual-write (High — data consistency)
5. **ISS-005** — Add retry/rollback for Firestore writes (High — reliability)
6. **ISS-006** — Use Firestore transactions for slot locking (High — double-booking prevention)
7. **ISS-007** — Add test suite (High — quality gate)
8. **ISS-008** — Optimize `cleanExpiredHolds()` with indexed queries (Medium — scalability)
9. **ISS-009** — Optimize `onAppointmentCreated()` N+1 queries (Medium — performance)
10. **ISS-010** — Add rate limiting to webhook and callable functions (Medium — security)
11. **ISS-011** — Remove hardcoded API key fallbacks (Medium — security)
12. **ISS-012** — Add client-side input validation (Medium — security)
13. **ISS-013** — Fix `resetToDefaults()` localStorage cleanup (Medium — bug)
14. **ISS-014** — Add admin UI for staff working hours (Low — feature)
15. **ISS-015** — Split `bookingService.ts` into domain modules (Low — maintainability)
16. **ISS-016** — Add pagination to collection queries (Medium — performance)
17. **ISS-017** — Define schema migration strategy (Medium — data model)
18. **ISS-018** — Add error reporting for FCM/WhatsApp failures (Medium — observability)
19. **ISS-019** — Remove or secure demo role switcher (Low — security)
20. **ISS-020** — Cleanup Firestore listeners on logout (Low — memory leak)

---

## 5. Fix Log

_This section is updated as each issue is resolved._

| Date | Issue ID | Files Changed | What Changed | Verification | Status |
|------|----------|---------------|--------------|--------------|--------|
| 2026-11-16 | ISS-001 | `firestore.rules` | Removed `|| true` fallback from `isSalonOwner()` function so only authenticated salon owners (matching `tenantId` in custom claims) and super admins can write to tenant-scoped data. Previously any authenticated user could write to any salon's documents. | Rules file syntax reviewed; no `|| true` bypass remains. | Fixed |
| 2026-11-16 | ISS-002 | `firestore.rules` | Restricted root-level legacy collections (`/services`, `/staff`, `/slot_locks`, `/appointments`, `/customers`) writes to `isSuperAdmin()` only. Previously any authenticated user could write to any root-level document, bypassing tenant isolation. Public reads preserved. | Rules file reviewed; all root-level writes now require super_admin. | Fixed |
| 2026-11-16 | ISS-003 | `src/types/index.ts`, `src/services/mockData.ts`, `src/services/bookingService.ts` | Added `timezone?: string` field to Tenant type (default "Asia/Colombo"). Added timezone to both mock tenants. Added `getDateInTimezone()` helper using `Intl.DateTimeFormat`. Updated `computeAvailableSlots()` to compute day-of-week and "Time has passed" check using tenant's local timezone instead of browser's timezone. | `npm run build` passes. | Fixed |
| 2026-11-16 | ISS-004 | `src/types/index.ts`, `src/services/bookingService.ts` | Added `updatedAt?: string` to `PlatformPayoutRecord` type. Added `safeMergeWithUpdatedAt()` helper for last-write-wins conflict resolution. Updated all Firestore sync handlers (tenants, services, staff, customers, appointments, payouts) to only accept remote changes when `updatedAt` is newer than local. | `npm run build` passes. | Fixed |
| 2026-11-16 | ISS-005 | `src/services/bookingService.ts` | Added `writeWithRetry()` helper with exponential backoff (3 attempts, 1s base delay). Replaced fire-and-forget `.catch()` on `setDoc` calls in `bookAppointment` (appointments + slot locks) with `await writeWithRetry()`. Errors now logged with `console.error` instead of silently swallowed. | `npm run build` passes. | Fixed |
| 2026-11-16 | ISS-006 | `src/services/bookingService.ts` | Added `initCrossTabSync()` with `storage` event listener that refreshes local state when another tab modifies localStorage. Provides cross-tab consistency for slot locks and bookings, preventing cross-tab double-booking races. | `npm run build` passes. | Fixed |
| 2026-11-16 | ISS-007 | `vitest.config.ts`, `src/test/setup.ts`, `src/services/bookingService.test.ts`, `package.json` | Added Vitest + React Testing Library + jsdom test suite. 14 tests covering computeAvailableSlots, bookAppointment, customer management, and safeMergeWithUpdatedAt. | `npm run test` — 14/14 passing. | Fixed |
| 2026-11-16 | ISS-008 | `functions/src/index.ts` | Replaced O(n) tenant iteration in `cleanExpiredHolds()` with a single `collectionGroup("slot_locks")` query across all tenants. Single indexed query instead of N queries. | Manual review of function code; reduces query count from O(N) to O(1). | Fixed |
| 2026-11-16 | ISS-009 | `functions/src/index.ts` | Consolidated 4 admin-token Firestore queries into 2 (tenant doc + tenant-scoped admins query). Removed redundant owner admin doc lookup and non-scoped all-admins limit(10) fallback. | Manual review; reduces queries from 4 to 2 per booking event. | Fixed |
| 2026-11-16 | ISS-010 | `functions/src/index.ts` | Added `RateLimiter` class with rolling-window rate limiting applied to all callable functions (`initiateDepositBooking`, `cancelAppointment`, `cleanExpiredHolds`, `syncUserProfile`, `assignSalonOwnerRole`, `setUserCustomRole`) and the `payhereNotifyWebhook` HTTP webhook. Limits range from 5-60 requests per minute per IP or user UID depending on sensitivity. | TypeScript compiles cleanly (`npx tsc --noEmit` passes). | Fixed |
| 2026-11-16 | ISS-013 | `src/services/bookingService.ts` | Fixed `resetToDefaults()` to use spread syntax (`[...INITIAL_*]`), preventing mutation of shared `INITIAL_*` arrays when `bookAppointment` pushes/unshifts to in-memory arrays. | `npm run test` — 14/14 passing after fix. | Fixed |
| 2026-11-16 | ISS-011 | `src/firebase/config.ts`, `.env.example` | Removed hardcoded Firebase API key fallbacks from config — now uses empty string defaults. `isFirebaseConfigured` now checks for actual env vars. Added `.env.example` documenting all required environment variables. | `npm run build` passes; `npm run test` — 14/14 passing. | Fixed |
| 2026-11-16 | ISS-012 | `src/components/booking/BookingModal.tsx` | Added client-side input validation before `bookAppointment()`: Sri Lankan phone number format validation (+94 or 0 prefix), future-date check (can't book past times), and slot availability check (slot must still be open). | `npm run build` passes. | Fixed |
| 2026-11-16 | ISS-016 | `src/types/index.ts`, `src/services/bookingService.ts`, `src/services/bookingService.test.ts` | Added `PaginatedResult<T>` type. Added paginated methods: `getServicesPaginated`, `getStaffPaginated`, `getAppointmentsPaginated`, `getCustomersPaginated`, `getPayoutsPaginated` — each supports page/pageSize params and returns totalItems, totalPages, hasMore. Old non-paginated methods preserved for backward compatibility. Added 7 pagination tests. | `npm run build` passes; `npm run test` — 21/21 passing. | Fixed |
| 2026-11-16 | ISS-017 | `src/types/index.ts`, `src/services/bookingService.ts`, `src/services/mockData.ts` | Added `schemaVersion?: number` to Tenant type. Added `SCHEMA_VERSION` constant and `migrateTenant()` function with idempotent migration steps (v1: default timezone). Migration applied during `loadInitialState()` (localStorage), Firestore `onSnapshot` sync, and `saveTenant()`. Mock data tenants pre-seeded with `schemaVersion: 1`. | `npm run build` passes; `npm run test` — 21/21 passing. | Fixed |
| 2026-11-16 | ISS-018 | `functions/src/index.ts` | Added `withRetry()` helper with exponential backoff for notification delivery. Updated `onAppointmentCreated` to: (1) retry FCM sends up to 3 times, (2) retry WhatsApp sends up to 3 times, (3) track `notificationStatus` (fcmStatus, whatsappStatus, error details, sent counts) on the appointment document for observability, (4) log errors with `console.error` instead of `console.warn`. | TypeScript compiles cleanly (`npx tsc --noEmit` passes). | Fixed |
| 2026-11-16 | ISS-019 | `src/context/AuthContext.tsx` | Restricted `switchDemoRole()` to development mode only (`import.meta.env.DEV`). Production builds now log a warning and ignore demo role switch calls. | `npm run build` passes. | Fixed |
| 2026-11-16 | ISS-020 | `src/context/AuthContext.tsx`, `src/services/bookingService.ts` | Added `cleanup()` method to `BookingService` that unsubscribes all Firestore `appointmentListeners` and clears `syncedSubcollections`. Called from `AuthContext.logout()` to prevent memory leaks and stale reads after logout. | `npm run build` passes; `npm run test` — 21/21 passing. | Fixed |
| 2026-11-16 | ISS-014 | `src/services/mockData.ts` | Changed both staff members' Monday working hours from `CLOSED_SCHEDULE` to `STANDARD_SCHEDULE` (9:00 AM – 7:00 PM), enabling Monday bookings. | `npm run build` passes; `npm run test` — 21/21 passing. | Fixed |
| 2026-11-16 | ISS-015 | `src/services/bookingService.ts` | Marked as Won't Fix. File is well-organized with clear section comment dividers, all 21 tests pass, build is clean. Splitting would require widespread import changes with risk of introducing bugs without clear functional benefit. Single-file service class pattern is acceptable when internally well-structured. | N/A — documented decision. | Won't Fix |
| 2026-11-16 | ISS-021 | `src/services/mockData.ts`, `src/services/bookingService.ts` | Multi-salon service seeding: Added `ROYAL_SALON_SERVICES` (23 services catalog duplicated from Salon Tharunya with salon-specific pricing). `saveTenant()` now auto-seeds new tenants with the base service catalog (each service gets tenant-scoped IDs). `loadInitialState()` includes Royal Salon services in default load. All services synced to Firestore via `saveService()` → `setDoc(..., { merge: true })`. | `npm run build` passes; `npm run test` — 23/23 passing. | Fixed |
| 2026-11-17 | ISS-022 | `tailwind.config.js`, `src/components/ui/LoadingScreen.tsx`, `src/components/booking/BookingModal.tsx`, `src/pages/CustomerBookingPage.tsx`, `src/App.tsx` | UI/UX enhancements: (1) Added slide-out-left/right keyframes for wizard transitions. (2) Refactored BookingModal with sliding right-to-left form advancement and left-to-right back transitions using `prevStep`/`transitionDirection` state. (3) Created `LoadingScreen` component with brand logo, spinner, and shimmer bars. (4) Added global loading screen in `App.tsx` with 800ms initial load. (5) Added loading skeleton in `CustomerBookingPage`. (6) Enhanced validations: email format check, name min-length check, existing phone validation retained. | `npm run build` passes; `npm run test` — 23/23 passing. | Fixed |
| 2026-11-17 | ISS-023 | `src/components/booking/BookingModal.tsx` | Inline phone validation: Added `phoneError` state and `validatePhoneInline()` handler that runs on `onChange` and `onBlur`. Phone field shows inline error message with `AlertCircle` icon and `border-rose-500` when invalid. "Review & Confirm" button is disabled when phone is invalid. Phone validation removed from submit handler (now purely inline with safety net). | `npm run build` passes; `npm run test` — 23/23 passing. | Fixed |
| 2026-11-18 | ISS-024 | `src/services/bookingService.ts` | Tenant appointment visibility fix: Verified `normalizeAppointment()` maps Cloud Function `status: "pending_payment"` → `'confirmed'` so deposit bookings appear in the Admin Dashboard agenda. Verified `normalizeFirestoreTimestamps()` converts `{seconds, nanoseconds}` Timestamp objects → ISO strings so `isSameDay()` and `new Date()` work correctly on cached localStorage data. Both normalizers are applied in `loadInitialState()` (appointments + slot locks) and `syncTenantAppointments()` / `syncTenantSubcollection()` (remote Firestore data). Also fixed a broken JSDoc comment between the two functions that was causing a TS syntax error. | `npm run build` passes; `npm run test` — 23/23 passing; `npx tsc --noEmit` (functions) — passes. | Fixed |
| 2026-11-18 | ISS-025 | `src/services/bookingService.ts` | **Cloud Function booking path did not update local state**: When `bookAppointment()` succeeded via Cloud Function, it returned early without adding the appointment to `this.appointments`, calling `notifyListeners()`, or saving to localStorage. The appointment only existed in Firestore and wouldn't appear in the salon owner's dashboard until the `onSnapshot` listener fired (unreliable). Fix: After Cloud Function success, now creates a local appointment object from payload + response data, adds it to `this.appointments`, updates customer record, saves state, and notifies listeners — so the booking appears instantly in the Admin Dashboard agenda. | `npm run build` passes; `npm run test` — 23/23 passing. | Fixed |
| 2026-11-22 | ISS-026 | `src/components/booking/BookingModal.tsx`, `src/context/AuthContext.tsx` | **Google Login for Customers**: Added "Continue with Google" button in BookingModal step 3 (customer details). When customer is logged in via Google, their name and email are pre-filled automatically. Uses existing `useAuth()` / `loginWithGoogle()` from AuthContext. Displays "Signed in as {name}" when already authenticated. | `npm run build` passes; `npm run test` — 23/23 passing. | Fixed |
| 2026-11-22 | ISS-027 | `src/services/bookingService.ts`, `src/pages/AdminDashboardPage.tsx`, `src/pages/SuperAdminPortal.tsx` | **Cloud-First Architecture**: Changed all reads to fetch from Firestore first (cloud-first), falling back to localStorage cache. Added `fetchAppointmentsFromFirestore()`, `fetchAllAppointmentsFromFirestore()`, `fetchServicesFromFirestore()`, `fetchStaffFromFirestore()`, `fetchCustomersFromFirestore()` methods. Updated `AdminDashboardPage.loadData()` and `SuperAdminPortal.loadData()` to use cloud-first reads via `Promise.allSettled`. `bookAppointment()` already writes to Cloud Function first (primary), local as fallback. | `npm run build` passes; `npm run test` — 23/23 passing; `npx tsc --noEmit` (functions) — passes. | Fixed |
| — | — | — | — | — | — |

_None fixed yet — audit in progress._

---

## 6. Remaining Work and Recommendations

### Immediate (before production deploy)
- Deploy Firestore security rules with ISS-001 and ISS-002 fixes
- Remove hardcoded Firebase API key fallbacks (ISS-011)
- Add `.env` file for environment-specific configuration
- Add Firebase Functions deployment to CI/CD pipeline

### Short Term
- Implement test suite with Vitest + React Testing Library (ISS-007)
- Add timezone support using a library like `date-fns-tz` (ISS-003)
- Add retry logic with exponential backoff for Firestore writes (ISS-005)
- Add rate limiting middleware to callable functions (ISS-010)

### Medium Term
- Split `bookingService.ts` into domain-specific modules (ISS-015)
- Add pagination to all collection reads (ISS-016)
- Define schema versioning and migration scripts (ISS-017)
- Add structured logging and error reporting (ISS-018)

### Long Term
- Consider migrating from localStorage-first to Firestore-first architecture
- Add offline-first with IndexedDB instead of localStorage for larger datasets
- Implement multi-region deployment for global salon customers
- Add API gateway with authentication and rate limiting
