import {
  Tenant,
  BankDetails,
  Service,
  StaffMember,
  Appointment,
  SlotLock,
  TimeSlot,
  ReservationRequest,
  ReservationResult,
  AppointmentStatus,
  AdvancePaymentStatus,
  PlatformPayoutRecord,
  Customer,
  PaginatedResult,
  BookingChannel
} from '../types';
import {
  INITIAL_TENANTS,
  INITIAL_SERVICES,
  ROYAL_SALON_SERVICES,
  INITIAL_STAFF,
  INITIAL_APPOINTMENTS,
  INITIAL_SLOT_LOCKS
} from './mockData';
import { isFirebaseConfigured, db, functions, auth } from '../firebase/config';
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  Timestamp
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

/**
 * Normalizes an appointment object coming from Firestore (via Cloud Function) or
 * localStorage cache, fixing two known data inconsistencies:
 *
 * 1. Firestore Timestamps → ISO strings (handled by normalizeFirestoreTimestamps).
 * 2. status: "pending_payment" — the Cloud Function uses this as a combined status,
 *    but the client's AppointmentStatus type only allows 'confirmed' | 'rescheduled' |
 *    'completed' | 'cancelled' | 'no-show'. Map it to 'confirmed' so the appointment
 *    appears in the agenda; the bookingStatus field still carries the original value.
 */
function normalizeAppointment(raw: Appointment): Appointment {
  const appt = normalizeFirestoreTimestamps(raw);
  // Coerce Cloud Function's "pending_payment" status to 'confirmed' so it shows in
  // the agenda. bookingStatus retains the original "pending_payment" value for
  // payment-state display (e.g. "Pending Bank Slip").
  if ((appt.status as string) === 'pending_payment') {
    return { ...appt, status: 'confirmed', bookingStatus: appt.bookingStatus ?? 'pending_payment' };
  }
  return appt;
}

/**
 * Normalises Firestore Timestamp objects (written by Cloud Functions using
 * admin.firestore.Timestamp) into plain ISO strings, so that all date fields
 * in documents are normalised before being stored in local state.
 *
 * Without this, fields like `startTime`, `endTime`, `createdAt`, `expiresAt`, and
 * `updatedAt` arrive as `{seconds: N, nanoseconds: N}` objects, breaking every
 * `new Date(field)` call and causing slot-availability checks, conflict detection,
 * and the last-write-wins merge logic to silently malfunction.
 */
function normalizeFirestoreTimestamps<T extends object>(obj: T): T {
  if (obj === null || typeof obj !== 'object') return obj;

  // Firestore Timestamp duck-type: has seconds (number) and nanoseconds (number)
  const maybeTs = obj as any;
  if (
    typeof maybeTs.seconds === 'number' &&
    typeof maybeTs.nanoseconds === 'number'
  ) {
    // Convert to ISO string via the SDK Timestamp helper when available,
    // otherwise reconstruct from seconds + nanoseconds.
    try {
      const ts = new Timestamp(maybeTs.seconds, maybeTs.nanoseconds);
      return ts.toDate().toISOString() as unknown as T;
    } catch {
      return new Date(maybeTs.seconds * 1000 + maybeTs.nanoseconds / 1e6)
        .toISOString() as unknown as T;
    }
  }

  // Recurse into plain objects and arrays
  if (Array.isArray(obj)) {
    return (obj as any[]).map((item) => normalizeFirestoreTimestamps(item)) as unknown as T;
  }

  const result: any = {};
  for (const key of Object.keys(obj)) {
    result[key] = normalizeFirestoreTimestamps((obj as any)[key]);
  }
  return result as T;
}

// Local Storage Keys (v5 for Official Salon Tharunya & Academy Menu + Multi-Tenancy)
const STORAGE_TENANTS_KEY = 'tharunya_salon_tenants_v5_official';
const STORAGE_ACTIVE_TENANT_KEY = 'tharunya_salon_active_tenant_v5_official';
const STORAGE_SERVICES_KEY = 'tharunya_salon_services_v5_official';
const STORAGE_STAFF_KEY = 'tharunya_salon_staff_v5_official';
const STORAGE_APPOINTMENTS_KEY = 'tharunya_salon_appointments_v5_official';
const STORAGE_LOCKS_KEY = 'tharunya_salon_locks_v5_official';
const STORAGE_PAYOUTS_KEY = 'tharunya_salon_payouts_v5_official';
const STORAGE_CUSTOMERS_KEY = 'tharunya_salon_customers_v5_official';

// Schema version for Firestore + localStorage migration tracking.
// Increment this whenever the data model changes and add a migration step.
const SCHEMA_VERSION = 2;

/**
 * Applies incremental schema migrations to a tenant document.
 * Each migration step runs only if the tenant's schemaVersion is less than
 * the step's target version. This ensures safe, idempotent evolution of
 * existing tenant records without data loss.
 *
 * Steps:
 *   v1: Add default timezone ('Asia/Colombo') and schemaVersion = 1
 *   v2: Add default themeMode ('dark') for tenants missing the field
 */
function migrateTenant(tenant: Tenant): Tenant {
  let migrated = { ...tenant };

  // v1: Add default timezone if missing
  if ((migrated.schemaVersion ?? 0) < 1) {
    if (!migrated.timezone) {
      migrated.timezone = 'Asia/Colombo';
    }
    migrated.schemaVersion = 1;
  }

  // v2: Add default themeMode ('dark') if missing
  if ((migrated.schemaVersion ?? 0) < 2) {
    if (!migrated.themeMode) {
      migrated.themeMode = 'dark';
    }
    migrated.schemaVersion = SCHEMA_VERSION;
  }

  return migrated;
}

class BookingService {
  private tenants: Tenant[] = [];
  private activeTenantId: string = 'salon-tharunya';
  private services: Service[] = [];
  private staff: StaffMember[] = [];
  private appointments: Appointment[] = [];
  private slotLocks: SlotLock[] = [];
  private payouts: PlatformPayoutRecord[] = [];
  private customers: Customer[] = [];
  private listeners: Set<() => void> = new Set();

  private appointmentListeners: Map<string, () => void> = new Map();

  constructor() {
    this.loadInitialState();
    this.initFirestoreSync();
    this.initCrossTabSync();
  }

  /**
   * Listens for localStorage changes from other browser tabs and refreshes
   * local state to provide cross-tab consistency for slot locks and bookings.
   */
  private initCrossTabSync() {
    if (typeof window === 'undefined') return;
    const handleStorageEvent = (event: StorageEvent) => {
      // Only react to changes in our storage keys
      const relevantKeys = [
        STORAGE_TENANTS_KEY,
        STORAGE_SERVICES_KEY,
        STORAGE_STAFF_KEY,
        STORAGE_APPOINTMENTS_KEY,
        STORAGE_LOCKS_KEY,
        STORAGE_CUSTOMERS_KEY,
        STORAGE_PAYOUTS_KEY,
        STORAGE_ACTIVE_TENANT_KEY,
      ];
      if (event.key && relevantKeys.includes(event.key)) {
        this.loadInitialState();
        this.notifyListeners();
      }
    };
    window.addEventListener('storage', handleStorageEvent);
  }

  private initFirestoreSync() {
    if (!db) return;
    try {
      const tenantsCol = collection(db, 'tenants');
      onSnapshot(tenantsCol, (snapshot) => {
        if (!snapshot.empty) {
          let hasChanges = false;
          snapshot.forEach((docSnap) => {
            const data = normalizeFirestoreTimestamps(docSnap.data()) as Tenant;
            let tenantObj: Tenant = { ...data, id: docSnap.id };

            // Apply schema migration to remote tenant data
            tenantObj = migrateTenant(tenantObj);

            const idx = this.tenants.findIndex((t) => t.id === tenantObj.id);
            if (idx >= 0) {
              // Only overwrite local if remote updatedAt is newer (last-write-wins)
              const remoteUpdated = tenantObj.updatedAt ? new Date(tenantObj.updatedAt).getTime() : 0;
              const localUpdated = this.tenants[idx].updatedAt ? new Date(this.tenants[idx].updatedAt).getTime() : 0;
              if (remoteUpdated > localUpdated) {
                this.tenants[idx] = { ...this.tenants[idx], ...tenantObj };
                hasChanges = true;
              }
            } else {
              this.tenants.push(tenantObj);
              hasChanges = true;
            }

            // Attach listeners for this tenant's subcollections
            this.syncTenantAppointments(tenantObj.id);
            this.syncTenantSubcollection<Service>(tenantObj.id, 'services', (items) => {
              this.services = items.reduce((acc, item) => this.safeMergeWithUpdatedAt(acc, item), this.services);
            });
            this.syncTenantSubcollection<StaffMember>(tenantObj.id, 'staff', (items) => {
              this.staff = items.reduce((acc, item) => this.safeMergeWithUpdatedAt(acc, item), this.staff);
            });
            this.syncTenantSubcollection<Customer>(tenantObj.id, 'customers', (items) => {
              this.customers = items.reduce((acc, item) => this.safeMergeWithUpdatedAt(acc, item), this.customers);
            });
          });
          if (hasChanges) {
            this.saveState();
          }
        }
      }, (err) => {
        console.warn('Firestore tenants real-time sync notification:', err.message);
      });

      // Listen for global payouts collection (requires authenticated access; no public read rule exists)
      if (auth?.currentUser) {
        const payoutsCol = collection(db, 'payouts');
        onSnapshot(payoutsCol, (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            const payout = normalizeFirestoreTimestamps({ ...change.doc.data(), id: change.doc.id }) as PlatformPayoutRecord;
            const idx = this.payouts.findIndex((p) => p.id === payout.id);
            if (change.type === 'added' || change.type === 'modified') {
              if (idx >= 0) {
                const remoteUpdated = payout.updatedAt ? new Date(payout.updatedAt).getTime() : 0;
                const localUpdated = this.payouts[idx].updatedAt ? new Date(this.payouts[idx].updatedAt).getTime() : 0;
                if (remoteUpdated > localUpdated) {
                  this.payouts[idx] = payout;
                }
              } else {
                this.payouts.unshift(payout);
              }
            } else if (change.type === 'removed') {
              if (idx >= 0) this.payouts.splice(idx, 1);
            }
          });
          this.saveState();
        }, (err) => {
          console.warn('Firestore payouts sync error:', err.message);
        });
      }

      // Also ensure active tenant's appointments are actively listened to
      this.syncTenantAppointments(this.activeTenantId);
    } catch (e) {
      console.warn('Failed to attach Firestore sync listeners:', e);
    }
  }

  private syncedSubcollections: Set<string> = new Set();

  private syncTenantSubcollection<T extends { id: string }>(
    tenantId: string,
    subcollection: string,
    onData: (items: T[]) => void
  ) {
    const key = `${tenantId}/${subcollection}`;
    if (!db || this.syncedSubcollections.has(key)) return;
    this.syncedSubcollections.add(key);
    try {
      const col = collection(db, `tenants/${tenantId}/${subcollection}`);
      onSnapshot(col, (snapshot) => {
        const items: T[] = snapshot.docs.map((d) => normalizeFirestoreTimestamps({ ...d.data(), id: d.id } as T));
        if (items.length > 0) {
          onData(items);
          this.saveState();
        }
      }, (err) => {
        console.warn(`Firestore ${subcollection} sync error for ${tenantId}:`, err.message);
      });
    } catch (e) {
      console.warn(`Could not attach ${subcollection} listener for ${tenantId}:`, e);
    }
  }

  public syncTenantAppointments(tenantId: string) {
    if (!db || !tenantId || this.appointmentListeners.has(tenantId)) return;
    try {
      const apptsCol = collection(db, `tenants/${tenantId}/appointments`);
      const unsub = onSnapshot(apptsCol, (snapshot) => {
        let hasChanges = false;
        snapshot.docChanges().forEach((change) => {
          const remoteAppt = normalizeAppointment({ ...change.doc.data(), id: change.doc.id } as Appointment);
          const idx = this.appointments.findIndex((a) => a.id === remoteAppt.id);

          if (change.type === 'added' || change.type === 'modified') {
            if (idx >= 0) {
              // Only overwrite local if remote updatedAt is newer (last-write-wins)
              const remoteUpdated = remoteAppt.updatedAt ? new Date(remoteAppt.updatedAt).getTime() : 0;
              const localUpdated = this.appointments[idx].updatedAt ? new Date(this.appointments[idx].updatedAt).getTime() : 0;
              if (remoteUpdated > localUpdated) {
                this.appointments[idx] = { ...this.appointments[idx], ...remoteAppt };
                hasChanges = true;
              }
            } else {
              this.appointments.unshift(remoteAppt);
              hasChanges = true;
            }

            // Also ensure slot lock is maintained in memory for this appointment
            if (remoteAppt.lockDocumentId) {
              const lockIdx = this.slotLocks.findIndex((l) => l.id === remoteAppt.lockDocumentId);
              if (lockIdx === -1) {
                this.slotLocks.push({
                  id: remoteAppt.lockDocumentId,
                  tenantId: remoteAppt.tenantId || tenantId,
                  appointmentId: remoteAppt.id,
                  staffId: remoteAppt.staffId,
                  slotTimestamp: remoteAppt.startTime,
                  expiresAt: remoteAppt.expiresAt,
                  createdAt: remoteAppt.createdAt || new Date().toISOString(),
                });
              }
            }
          } else if (change.type === 'removed') {
            if (idx >= 0) {
              const removed = this.appointments[idx];
              if (removed.lockDocumentId) {
                this.slotLocks = this.slotLocks.filter((l) => l.id !== removed.lockDocumentId);
              }
              this.appointments.splice(idx, 1);
              hasChanges = true;
            }
          }
        });

        if (hasChanges) {
          this.saveState();
        }
      }, (err) => {
        console.warn(`Firestore appointments listener error for ${tenantId}:`, err.message);
      });

      this.appointmentListeners.set(tenantId, unsub);
    } catch (e) {
      console.warn(`Could not attach appointment listener for ${tenantId}:`, e);
    }
  }

  public generateReferenceNumber(tenant?: Tenant): string {
    const t = tenant || this.getActiveTenant();
    let prefix = 'ST';
    if (t?.slug) {
      const parts = t.slug.split('-').filter(Boolean);
      if (parts.length >= 2) {
        prefix = (parts[0][0] + parts[1][0]).toUpperCase();
      } else if (parts[0]) {
        prefix = parts[0].substring(0, 3).toUpperCase();
      }
    }
    const now = new Date();
    const yearMonth = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${yearMonth}-${randomDigits}`;
  }

  private loadInitialState() {
    try {
      const storedTenants = localStorage.getItem(STORAGE_TENANTS_KEY);
      this.tenants = storedTenants ? JSON.parse(storedTenants) : INITIAL_TENANTS;

      // Always ensure salon-tharunya is present
      if (!this.tenants.some((t) => t.id === 'salon-tharunya')) {
        this.tenants = INITIAL_TENANTS;
      }

      // Merge defaults from INITIAL_TENANTS (like bank details, deposit configs)
      this.tenants = this.tenants.map((t) => {
        const initMatch = INITIAL_TENANTS.find((it) => it.id === t.id);
        if (initMatch) {
          return {
            ...initMatch,
            ...t,
            depositRequired: t.depositRequired ?? initMatch.depositRequired ?? true,
            depositAmount: t.depositAmount ?? initMatch.depositAmount ?? 500,
            depositPaymentMethod: t.depositPaymentMethod ?? initMatch.depositPaymentMethod ?? 'both',
            bankDetails: t.bankDetails || initMatch.bankDetails,
          };
        }
        return t;
      });

      // Apply schema migrations to all tenants
      this.tenants = this.tenants.map((t) => migrateTenant(t));

      const storedActiveTenant = localStorage.getItem(STORAGE_ACTIVE_TENANT_KEY);
      if (storedActiveTenant && this.tenants.some((t) => t.id === storedActiveTenant)) {
        this.activeTenantId = storedActiveTenant;
      } else {
        this.activeTenantId = this.tenants[0]?.id || 'salon-tharunya';
      }

      const storedServices = localStorage.getItem(STORAGE_SERVICES_KEY);
      let parsedServices: Service[] = storedServices ? JSON.parse(storedServices) : [];
      // Fall back to mock data if localStorage is empty or missing tharunya services
      // (can happen if a prior Firestore fetch wiped the local cache via replace behavior)
      if (!parsedServices.length || !parsedServices.some((s) => s.tenantId === 'salon-tharunya')) {
        parsedServices = [...INITIAL_SERVICES, ...ROYAL_SALON_SERVICES];
      }
      this.services = parsedServices;

      const storedStaff = localStorage.getItem(STORAGE_STAFF_KEY);
      let parsedStaff: StaffMember[] = storedStaff ? JSON.parse(storedStaff) : [];
      if (!parsedStaff.length || !parsedStaff.some((st) => st.tenantId === 'salon-tharunya')) {
        parsedStaff = INITIAL_STAFF;
      }
      this.staff = parsedStaff;

      const storedAppointments = localStorage.getItem(STORAGE_APPOINTMENTS_KEY);
      // Normalize any Firestore Timestamp objects that may have been cached before the
      // normalizeFirestoreTimestamps fix was applied. Without this, cached appointments
      // written by Cloud Functions (which use admin.firestore.Timestamp) would have their
      // date fields stored as {seconds, nanoseconds} JSON objects, causing isSameDay() and
      // date comparisons to silently return NaN / false.
      this.appointments = storedAppointments
        ? (JSON.parse(storedAppointments) as Appointment[]).map((a) =>
          normalizeAppointment(a)
        )
        : INITIAL_APPOINTMENTS;

      const storedLocks = localStorage.getItem(STORAGE_LOCKS_KEY);
      this.slotLocks = storedLocks
        ? (JSON.parse(storedLocks) as SlotLock[]).map((l) =>
          normalizeFirestoreTimestamps(l)
        )
        : INITIAL_SLOT_LOCKS;

      const storedPayouts = localStorage.getItem(STORAGE_PAYOUTS_KEY);
      this.payouts = storedPayouts ? JSON.parse(storedPayouts) : [
        {
          id: 'payout_1',
          tenantId: 'salon-tharunya',
          tenantName: 'Salon Tharunya',
          amount: 5000,
          status: 'processed',
          processedAt: new Date(Date.now() - 7 * 86400000).toISOString(),
          note: 'Bi-weekly advance deposit disbursement',
          createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
        }
      ];

      const storedCustomers = localStorage.getItem(STORAGE_CUSTOMERS_KEY);
      this.customers = storedCustomers ? JSON.parse(storedCustomers) : [];
    } catch (e) {
      this.tenants = INITIAL_TENANTS;
      this.activeTenantId = 'salon-tharunya';
      this.services = INITIAL_SERVICES;
      this.staff = INITIAL_STAFF;
      this.appointments = INITIAL_APPOINTMENTS;
      this.slotLocks = INITIAL_SLOT_LOCKS;
      this.payouts = [];
      this.customers = [];
    }
  }

  private saveState() {
    try {
      localStorage.setItem(STORAGE_TENANTS_KEY, JSON.stringify(this.tenants));
      localStorage.setItem(STORAGE_ACTIVE_TENANT_KEY, this.activeTenantId);
      localStorage.setItem(STORAGE_SERVICES_KEY, JSON.stringify(this.services));
      localStorage.setItem(STORAGE_STAFF_KEY, JSON.stringify(this.staff));
      localStorage.setItem(STORAGE_APPOINTMENTS_KEY, JSON.stringify(this.appointments));
      localStorage.setItem(STORAGE_LOCKS_KEY, JSON.stringify(this.slotLocks));
      localStorage.setItem(STORAGE_PAYOUTS_KEY, JSON.stringify(this.payouts));
      localStorage.setItem(STORAGE_CUSTOMERS_KEY, JSON.stringify(this.customers));
      this.notifyListeners();
    } catch (e) {
      console.error('Error persisting salon multi-tenant state:', e);
    }
  }

  public subscribe(callback: () => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  private notifyListeners() {
    this.listeners.forEach((cb) => cb());
  }

  /**
   * Executes a Firestore write operation with exponential backoff retry.
   * Reduces data inconsistency from transient network/Firestore failures.
   */
  private async writeWithRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number = 3,
    baseDelayMs: number = 1000
  ): Promise<T> {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await operation();
      } catch (err: any) {
        lastError = err;
        if (attempt < maxRetries - 1) {
          const delay = baseDelayMs * Math.pow(2, attempt);
          console.warn(
            `[BookingService] Firestore write attempt ${attempt + 1}/${maxRetries} failed, retrying in ${delay}ms:`,
            err.message
          );
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }
    throw lastError!;
  }

  // ==========================================
  // --- TENANT MANAGEMENT ---
  // ==========================================

  public getTenants(): Tenant[] {
    return this.tenants;
  }

  public getTenantById(id: string): Tenant | undefined {
    return this.tenants.find((t) => t.id === id);
  }

  public getTenantBySlug(slug: string): Tenant | undefined {
    const cleanSlug = slug.toLowerCase().trim();
    return this.tenants.find((t) => t.slug.toLowerCase() === cleanSlug || t.id.toLowerCase() === cleanSlug);
  }

  public getActiveTenant(): Tenant {
    const match = this.getTenantById(this.activeTenantId);
    if (match) return match;
    return this.tenants[0] || INITIAL_TENANTS[0];
  }

  public setActiveTenant(tenantId: string) {
    if (this.tenants.some((t) => t.id === tenantId)) {
      this.activeTenantId = tenantId;
      this.saveState();
    }
  }

  public saveTenant(tenant: Tenant) {
    const idx = this.tenants.findIndex((t) => t.id === tenant.id);
    let updatedTenant: Tenant;
    if (idx >= 0) {
      updatedTenant = {
        ...this.tenants[idx],
        ...tenant,
        updatedAt: new Date().toISOString(),
        schemaVersion: SCHEMA_VERSION,
      };
      this.tenants[idx] = updatedTenant;
    } else {
      updatedTenant = {
        ...tenant,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        schemaVersion: SCHEMA_VERSION,
      };
      this.tenants.push(updatedTenant);

      // Auto-seed new tenant with base service catalog (same as Salon Tharunya)
      // Each service gets a new ID scoped to the new tenant
      const baseServices = INITIAL_SERVICES.filter((s) => s.tenantId === 'salon-tharunya');
      baseServices.forEach((baseSvc) => {
        const newService: Service = {
          ...baseSvc,
          id: `srv_${updatedTenant.id}_${baseSvc.id.replace('srv_th_', '')}`,
          tenantId: updatedTenant.id,
        };
        this.saveService(newService);
      });
    }
    this.saveState();

    if (db) {
      try {
        setDoc(doc(db, 'tenants', updatedTenant.id), updatedTenant, { merge: true }).catch((err) => {
          console.warn('Firestore setDoc tenant note:', err.message);
        });
      } catch (e) {
        // Fallback to local storage
      }
    }
  }

  public updateTenantDepositSettings(tenantId: string, depositRequired: boolean, depositAmount: number) {
    const idx = this.tenants.findIndex((t) => t.id === tenantId);
    if (idx >= 0) {
      this.tenants[idx].depositRequired = depositRequired;
      this.tenants[idx].depositAmount = depositAmount;
      this.tenants[idx].updatedAt = new Date().toISOString();
      this.saveState();

      if (db) {
        try {
          setDoc(doc(db, 'tenants', tenantId), {
            depositRequired,
            depositAmount,
            updatedAt: this.tenants[idx].updatedAt
          }, { merge: true }).catch((err) => {
            console.warn('Firestore updateTenantDepositSettings note:', err.message);
          });
        } catch (e) { }
      }
    }
  }

  public updateTenantPaymentSettings(
    tenantId: string,
    settings: {
      depositRequired: boolean;
      depositAmount: number;
      depositPaymentMethod?: 'bank_transfer' | 'payhere' | 'both';
      bankDetails?: BankDetails;
    }
  ) {
    const idx = this.tenants.findIndex((t) => t.id === tenantId);
    if (idx >= 0) {
      this.tenants[idx] = {
        ...this.tenants[idx],
        depositRequired: settings.depositRequired,
        depositAmount: settings.depositAmount,
        depositPaymentMethod: settings.depositPaymentMethod || this.tenants[idx].depositPaymentMethod || 'both',
        bankDetails: settings.bankDetails || this.tenants[idx].bankDetails,
        updatedAt: new Date().toISOString(),
      };
      this.saveState();

      if (db) {
        try {
          setDoc(doc(db, 'tenants', tenantId), {
            depositRequired: settings.depositRequired,
            depositAmount: settings.depositAmount,
            depositPaymentMethod: this.tenants[idx].depositPaymentMethod,
            bankDetails: this.tenants[idx].bankDetails,
            updatedAt: this.tenants[idx].updatedAt,
          }, { merge: true }).catch((err) => {
            console.warn('Firestore updateTenantPaymentSettings note:', err.message);
          });
        } catch (e) { }
      }
    }
  }

  // ==========================================
  // --- SERVICES (Tenant Scoped) ---
  // ==========================================

  public getServices(tenantId?: string): Service[] {
    const targetTenant = tenantId || this.activeTenantId;
    return this.services.filter((s) => s.isActive && (!s.tenantId || s.tenantId === targetTenant));
  }

  public getAllServices(tenantId?: string): Service[] {
    const targetTenant = tenantId || this.activeTenantId;
    return this.services.filter((s) => !s.tenantId || s.tenantId === targetTenant);
  }

  /**
   * Cloud-first: Fetch services directly from Firestore.
   */
  public async fetchServicesFromFirestore(tenantId?: string): Promise<Service[]> {
    const targetTenant = tenantId || this.activeTenantId;
    if (!db) {
      return this.getAllServices(targetTenant);
    }
    try {
      const svcsCol = collection(db, `tenants/${targetTenant}/services`);
      const snapshot = await getDocs(svcsCol);
      const services: Service[] = snapshot.docs.map((d) =>
        normalizeFirestoreTimestamps({ ...d.data(), id: d.id }) as Service
      );
      // Update local cache — merge tenant-specific services, preserving other tenants' data
      this.services = this.services.filter((s) => s.tenantId !== targetTenant).concat(services);
      this.saveState();
      this.notifyListeners();
      return services;
    } catch (err: any) {
      console.warn('Firestore services fetch failed, using local cache:', err.message);
      return this.getAllServices(targetTenant);
    }
  }

  public getServicesPaginated(
    tenantId?: string,
    page: number = 1,
    pageSize: number = 20
  ): PaginatedResult<Service> {
    const targetTenant = tenantId || this.activeTenantId;
    const all = this.services.filter((s) => !s.tenantId || s.tenantId === targetTenant);
    const totalItems = all.length;
    const totalPages = Math.ceil(totalItems / pageSize);
    const startIndex = (page - 1) * pageSize;
    const data = all.slice(startIndex, startIndex + pageSize);
    return {
      data,
      page,
      pageSize,
      totalItems,
      totalPages,
      hasMore: page < totalPages,
    };
  }

  public getServiceById(id: string, tenantId?: string): Service | undefined {
    return this.services.find((s) => s.id === id && (!tenantId || !s.tenantId || s.tenantId === tenantId));
  }

  public saveService(service: Service) {
    const targetTenant = service.tenantId || this.activeTenantId;
    const srvWithTenant = { ...service, tenantId: targetTenant, updatedAt: new Date().toISOString() };
    const index = this.services.findIndex((s) => s.id === service.id);
    if (index >= 0) {
      this.services[index] = srvWithTenant;
    } else {
      this.services.push(srvWithTenant);
    }
    this.saveState();

    // Sync service to Firestore under tenants/{tenantId}/services
    if (db) {
      setDoc(doc(db, `tenants/${targetTenant}/services`, srvWithTenant.id), srvWithTenant, { merge: true }).catch((err) => {
        console.warn('Firestore saveService error:', err.message);
      });
    }
  }

  public deleteService(id: string) {
    const service = this.services.find((s) => s.id === id);
    this.services = this.services.filter((s) => s.id !== id);
    this.saveState();

    // Remove from Firestore
    if (db && service) {
      const tenantId = service.tenantId || this.activeTenantId;
      deleteDoc(doc(db, `tenants/${tenantId}/services`, id)).catch((err) => {
        console.warn('Firestore deleteService error:', err.message);
      });
    }
  }

  // ==========================================
  // --- STAFF (Tenant Scoped) ---
  // ==========================================

  public getStaff(tenantId?: string): StaffMember[] {
    const targetTenant = tenantId || this.activeTenantId;
    return this.staff.filter((st) => st.isActive && (!st.tenantId || st.tenantId === targetTenant));
  }

  public getAllStaff(tenantId?: string): StaffMember[] {
    const targetTenant = tenantId || this.activeTenantId;
    return this.staff.filter((st) => !st.tenantId || st.tenantId === targetTenant);
  }

  /**
   * Cloud-first: Fetch staff directly from Firestore.
   */
  public async fetchStaffFromFirestore(tenantId?: string): Promise<StaffMember[]> {
    const targetTenant = tenantId || this.activeTenantId;
    if (!db) {
      return this.getAllStaff(targetTenant);
    }
    try {
      const staffCol = collection(db, `tenants/${targetTenant}/staff`);
      const snapshot = await getDocs(staffCol);
      const staff: StaffMember[] = snapshot.docs.map((d) =>
        normalizeFirestoreTimestamps({ ...d.data(), id: d.id }) as StaffMember
      );
      // Update local cache — merge tenant-specific staff, preserving other tenants' data
      this.staff = this.staff.filter((st) => st.tenantId !== targetTenant).concat(staff);
      this.saveState();
      this.notifyListeners();
      return staff;
    } catch (err: any) {
      console.warn('Firestore staff fetch failed, using local cache:', err.message);
      return this.getAllStaff(targetTenant);
    }
  }

  public getStaffPaginated(
    tenantId?: string,
    page: number = 1,
    pageSize: number = 20
  ): PaginatedResult<StaffMember> {
    const targetTenant = tenantId || this.activeTenantId;
    const all = this.staff.filter((st) => !st.tenantId || st.tenantId === targetTenant);
    const totalItems = all.length;
    const totalPages = Math.ceil(totalItems / pageSize);
    const startIndex = (page - 1) * pageSize;
    const data = all.slice(startIndex, startIndex + pageSize);
    return {
      data,
      page,
      pageSize,
      totalItems,
      totalPages,
      hasMore: page < totalPages,
    };
  }

  public getStaffById(id: string, tenantId?: string): StaffMember | undefined {
    return this.staff.find((st) => st.id === id && (!tenantId || !st.tenantId || st.tenantId === tenantId));
  }

  public saveStaff(staffMember: StaffMember) {
    const targetTenant = staffMember.tenantId || this.activeTenantId;
    const staffWithTenant = { ...staffMember, tenantId: targetTenant, updatedAt: new Date().toISOString() };
    const index = this.staff.findIndex((st) => st.id === staffMember.id);
    if (index >= 0) {
      this.staff[index] = staffWithTenant;
    } else {
      this.staff.push(staffWithTenant);
    }
    this.saveState();

    // Sync staff to Firestore under tenants/{tenantId}/staff
    if (db) {
      setDoc(doc(db, `tenants/${targetTenant}/staff`, staffWithTenant.id), staffWithTenant, { merge: true }).catch((err) => {
        console.warn('Firestore saveStaff error:', err.message);
      });
    }
  }

  public deleteStaff(id: string) {
    const member = this.staff.find((st) => st.id === id);
    this.staff = this.staff.filter((st) => st.id !== id);
    this.saveState();

    // Remove from Firestore
    if (db && member) {
      const tenantId = member.tenantId || this.activeTenantId;
      deleteDoc(doc(db, `tenants/${tenantId}/staff`, id)).catch((err) => {
        console.warn('Firestore deleteStaff error:', err.message);
      });
    }
  }

  // ==========================================
  // --- CUSTOMER MANAGEMENT (Multi-Tenant) ---
  // ==========================================

  public getCustomers(tenantId?: string, includeAllForSuperAdmin: boolean = false): Customer[] {
    const targetTenant = tenantId || this.activeTenantId;
    if (includeAllForSuperAdmin) {
      return [...this.customers].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return this.customers
      .filter((c) => c.tenantId === targetTenant)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public getCustomersPaginated(
    tenantId?: string,
    page: number = 1,
    pageSize: number = 20,
    includeAllForSuperAdmin: boolean = false
  ): PaginatedResult<Customer> {
    const targetTenant = tenantId || this.activeTenantId;
    let all: Customer[];
    if (includeAllForSuperAdmin) {
      all = [...this.customers].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else {
      all = this.customers
        .filter((c) => c.tenantId === targetTenant)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    const totalItems = all.length;
    const totalPages = Math.ceil(totalItems / pageSize);
    const startIndex = (page - 1) * pageSize;
    const data = all.slice(startIndex, startIndex + pageSize);
    return {
      data,
      page,
      pageSize,
      totalItems,
      totalPages,
      hasMore: page < totalPages,
    };
  }

  /**
   * Cloud-first: Fetch customers directly from Firestore.
   */
  public async fetchCustomersFromFirestore(tenantId?: string, includeAllForSuperAdmin: boolean = false): Promise<Customer[]> {
    const targetTenant = tenantId || this.activeTenantId;
    if (!db) {
      return this.getCustomers(targetTenant, includeAllForSuperAdmin);
    }
    try {
      const queryConstraint = includeAllForSuperAdmin
        ? query(collectionGroup(db, 'customers'), orderBy('createdAt', 'desc'))
        : query(collection(db, `tenants/${targetTenant}/customers`), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(queryConstraint);
      const customers: Customer[] = snapshot.docs.map((d) =>
        normalizeFirestoreTimestamps({ ...d.data(), id: d.id }) as Customer
      );
      // Update local cache
      this.customers = customers;
      this.saveState();
      this.notifyListeners();
      return customers;
    } catch (err: any) {
      console.warn('Firestore customers fetch failed, using local cache:', err.message);
      return this.getCustomers(targetTenant, includeAllForSuperAdmin);
    }
  }

  public getCustomerById(id: string, tenantId?: string): Customer | undefined {
    const targetTenant = tenantId || this.activeTenantId;
    return this.customers.find((c) => c.id === id && c.tenantId === targetTenant);
  }

  public getCustomerByPhone(phone: string, tenantId?: string): Customer | undefined {
    const targetTenant = tenantId || this.activeTenantId;
    const normalizedPhone = phone.replace(/[^0-9]/g, '');
    return this.customers.find((c) =>
      c.tenantId === targetTenant && c.phone.replace(/[^0-9]/g, '') === normalizedPhone
    );
  }

  public getCustomerByPhoneAcrossTenants(phone: string): Customer | undefined {
    const normalizedPhone = phone.replace(/[^0-9]/g, '');
    return this.customers.find((c) => c.phone.replace(/[^0-9]/g, '') === normalizedPhone);
  }

  public saveCustomer(customer: Customer) {
    const index = this.customers.findIndex((c) => c.id === customer.id);
    const now = new Date().toISOString();
    const updated: Customer = index >= 0
      ? { ...customer, updatedAt: now }
      : { ...customer, createdAt: now, updatedAt: now };

    if (index >= 0) {
      this.customers[index] = updated;
    } else {
      this.customers.push(updated);
    }
    this.saveState();

    // Sync customer to Firestore under tenants/{tenantId}/customers
    if (db) {
      const tenantId = updated.tenantId || this.activeTenantId;
      setDoc(doc(db, `tenants/${tenantId}/customers`, updated.id), updated, { merge: true }).catch((err) => {
        console.warn('Firestore saveCustomer error:', err.message);
      });
    }
  }

  public deleteCustomer(id: string, tenantId?: string) {
    const targetTenant = tenantId || this.activeTenantId;
    this.customers = this.customers.filter((c) => !(c.id === id && c.tenantId === targetTenant));
    this.saveState();

    // Remove from Firestore
    if (db) {
      deleteDoc(doc(db, `tenants/${targetTenant}/customers`, id)).catch((err) => {
        console.warn('Firestore deleteCustomer error:', err.message);
      });
    }
  }

  public deleteCustomerBySuperAdmin(id: string) {
    const customer = this.customers.find((c) => c.id === id);
    this.customers = this.customers.filter((c) => c.id !== id);
    this.saveState();

    // Remove from Firestore (we need the tenantId to know the path)
    if (db && customer?.tenantId) {
      deleteDoc(doc(db, `tenants/${customer.tenantId}/customers`, id)).catch((err) => {
        console.warn('Firestore deleteCustomerBySuperAdmin error:', err.message);
      });
    }
  }

  public createOrUpdateCustomerFromAppointment(appointment: Appointment) {
    const tenantId = appointment.tenantId || this.activeTenantId;
    const existing = this.getCustomerByPhone(appointment.customerPhone, tenantId);

    if (existing) {
      // Update existing customer
      const updated: Customer = {
        ...existing,
        name: appointment.customerName,
        email: appointment.customerEmail || existing.email,
        totalVisits: existing.totalVisits + 1,
        totalSpent: existing.totalSpent + (appointment.totalServicePrice || appointment.servicePrice),
        lastVisit: appointment.startTime,
        preferredStaffId: appointment.staffId,
        preferredServices: [...new Set([...existing.preferredServices, appointment.serviceId])],
        updatedAt: new Date().toISOString(),
      };
      this.saveCustomer(updated);
      return updated;
    } else {
      // Create new customer
      const newCustomer: Customer = {
        id: `cust_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`,
        tenantId,
        name: appointment.customerName,
        phone: appointment.customerPhone,
        email: appointment.customerEmail,
        totalVisits: 1,
        totalSpent: appointment.totalServicePrice || appointment.servicePrice,
        lastVisit: appointment.startTime,
        firstVisit: appointment.startTime,
        preferredStaffId: appointment.staffId,
        preferredServices: [appointment.serviceId],
        tags: [appointment.bookingChannel === 'walk-in' ? 'Walk-in' : 'Online Booking'],
        source: appointment.bookingChannel,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      this.saveCustomer(newCustomer);
      return newCustomer;
    }
  }

  public getCustomerStats(tenantId?: string, includeAllForSuperAdmin: boolean = false): {
    totalCustomers: number;
    totalRevenue: number;
    avgVisits: number;
    avgSpent: number;
    newThisMonth: number;
  } {
    const customers = this.getCustomers(tenantId, includeAllForSuperAdmin);
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const newThisMonth = customers.filter(c => new Date(c.createdAt) >= startOfMonth).length;
    const totalRevenue = customers.reduce((sum, c) => sum + c.totalSpent, 0);
    const totalVisits = customers.reduce((sum, c) => sum + c.totalVisits, 0);

    return {
      totalCustomers: customers.length,
      totalRevenue,
      avgVisits: customers.length > 0 ? totalVisits / customers.length : 0,
      avgSpent: customers.length > 0 ? totalRevenue / customers.length : 0,
      newThisMonth,
    };
  }

  // ==========================================
  // --- SLOT LOCKS & AVAILABILITY ---
  // ==========================================

  public getSlotLockKey(staffId: string, startTimeIso: string): string {
    const startTime = new Date(startTimeIso);
    const normalizedTimeKey = startTime.toISOString().replace(/[:.]/g, '-');
    return `lock_${staffId}_${normalizedTimeKey}`;
  }

  /**
   * Converts a UTC date to the equivalent local time in the given IANA timezone.
   * Returns a Date object whose getDay()/getHours()/getMinutes() reflect the target timezone.
   */
  private getDateInTimezone(date: Date, timezone: string): Date {
    return new Date(date.toLocaleString('en-US', { timeZone: timezone }));
  }

  /**
   * Safely merges a remote item into a local array, only overwriting if the
   * remote item's updatedAt is newer than the local item's updatedAt.
   * Provides basic last-write-wins conflict resolution for dual-write sync.
   */
  private safeMergeWithUpdatedAt<T extends { id: string; updatedAt?: string }>(
    local: T[],
    remote: T
  ): T[] {
    const idx = local.findIndex((item) => item.id === remote.id);
    if (idx === -1) {
      return [...local, remote];
    }
    const localItem = local[idx];
    const remoteUpdated = remote.updatedAt ? new Date(remote.updatedAt).getTime() : 0;
    const localUpdated = localItem.updatedAt ? new Date(localItem.updatedAt).getTime() : 0;
    if (remoteUpdated > localUpdated) {
      return local.map((item, i) => (i === idx ? { ...localItem, ...remote } : item));
    }
    return local;
  }

  public getSlotLocks(tenantId?: string): SlotLock[] {
    const targetTenant = tenantId || this.activeTenantId;
    return this.slotLocks.filter((l) => !l.tenantId || l.tenantId === targetTenant);
  }

  public computeAvailableSlots(
    date: Date,
    staffId: string,
    serviceDurationMinutes: number,
    tenantId?: string
  ): TimeSlot[] {
    const targetTenant = tenantId || this.activeTenantId;
    const tenant = this.getTenantById(targetTenant);
    const timezone = tenant?.timezone || 'Asia/Colombo';

    // Convert the selected date to the tenant's local timezone so day-of-week and hours
    // are computed against the salon's local time, not the browser's timezone.
    const localDate = this.getDateInTimezone(date, timezone);
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
    const dayName = dayNames[localDate.getDay()];

    let targetStaffList = this.getStaff(targetTenant);
    if (staffId !== 'any') {
      const member = targetStaffList.find((s) => s.id === staffId);
      targetStaffList = member ? [member] : [];
    }

    if (targetStaffList.length === 0) return [];

    const slots: TimeSlot[] = [];
    const now = this.getDateInTimezone(new Date(), timezone);

    for (let hour = 9; hour < 19; hour++) {
      for (let min of [0, 30]) {
        const slotDate = new Date(date);
        slotDate.setHours(hour, min, 0, 0);

        const slotTimeIso = slotDate.toISOString();
        const displayTime = slotDate.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        });

        let period: 'morning' | 'afternoon' | 'evening' = 'morning';
        if (hour >= 12 && hour < 17) period = 'afternoon';
        else if (hour >= 17) period = 'evening';

        let isAvailable = false;
        let lockReason = '';

        for (const staffMember of targetStaffList) {
          const schedule = staffMember.workingHours[dayName];
          if (!schedule || !schedule.isOpen) {
            lockReason = 'Salon / Stylist Closed';
            continue;
          }

          if (hour < schedule.startHour || hour >= schedule.endHour) {
            lockReason = 'Outside working hours';
            continue;
          }

          const slotTimeString = `${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`;
          const inBreak = staffMember.breakIntervals?.some(
            (b) => slotTimeString >= b.start && slotTimeString < b.end
          );
          if (inBreak) {
            lockReason = 'Stylist break';
            continue;
          }

          const lockKey = this.getSlotLockKey(staffMember.id, slotTimeIso);
          const hasLock = this.slotLocks.some((lock) => {
            if (lock.id !== lockKey) return false;
            // Check if lock is expired (15-min hold)
            if (lock.expiresAt && new Date(lock.expiresAt) < now) return false;
            return true;
          });

          const slotEndTime = new Date(slotDate.getTime() + serviceDurationMinutes * 60000);
          const hasApptConflict = this.appointments.some((appt) => {
            if (appt.staffId !== staffMember.id || appt.status === 'cancelled' || appt.bookingStatus === 'cancelled') return false;
            if (appt.tenantId && appt.tenantId !== targetTenant) return false;
            const apptStart = new Date(appt.startTime).getTime();
            const apptEnd = new Date(appt.endTime).getTime();
            const currentStart = slotDate.getTime();
            const currentEnd = slotEndTime.getTime();
            return currentStart < apptEnd && currentEnd > apptStart;
          });

          if (!hasLock && !hasApptConflict) {
            isAvailable = true;
            lockReason = '';
            break;
          } else {
            lockReason = 'Slot already reserved';
          }
        }

        if (slotDate.getTime() < now.getTime() + 15 * 60 * 1000) {
          isAvailable = false;
          lockReason = 'Time has passed';
        }

        slots.push({
          timeIso: slotTimeIso,
          displayTime,
          period,
          isAvailable,
          lockReason: isAvailable ? undefined : lockReason,
        });
      }
    }

    return slots;
  }

  // ==========================================
  // --- APPOINTMENTS & MULTI-TENANT RESERVATION ENGINE ---
  // ==========================================

  public getAppointments(tenantId?: string): Appointment[] {
    const targetTenant = tenantId || this.activeTenantId;
    return this.appointments
      .filter((a) => !a.tenantId || a.tenantId === targetTenant)
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
  }

  /**
   * Cloud-first: Fetch appointments directly from Firestore.
   * Falls back to local cache if Firestore is unavailable.
   */
  public async fetchAppointmentsFromFirestore(tenantId?: string): Promise<Appointment[]> {
    const targetTenant = tenantId || this.activeTenantId;
    if (!db) {
      return this.getAppointments(targetTenant);
    }
    try {
      const apptsCol = collection(db, `tenants/${targetTenant}/appointments`);
      const q = query(apptsCol, orderBy('startTime', 'desc'));
      const snapshot = await getDocs(q);
      const appointments: Appointment[] = snapshot.docs.map((d) => {
        const data = normalizeFirestoreTimestamps({ ...d.data(), id: d.id }) as Appointment;
        return normalizeAppointment(data);
      });
      // Update local cache — merge tenant-specific appointments, preserving other tenants' data
      this.appointments = this.appointments.filter((a) => a.tenantId !== targetTenant).concat(appointments);
      this.saveState();
      this.notifyListeners();
      return appointments;
    } catch (err: any) {
      console.warn('Firestore appointments fetch failed, using local cache:', err.message);
      return this.getAppointments(targetTenant);
    }
  }

  /**
   * Cloud-first: Fetch all system appointments (for super admin).
   */
  public async fetchAllAppointmentsFromFirestore(): Promise<Appointment[]> {
    if (!db) {
      return this.getAllSystemAppointments();
    }
    try {
      // Collection group query across all tenants
      const q = query(collectionGroup(db, 'appointments'), orderBy('startTime', 'desc'));
      const snapshot = await getDocs(q);
      const appointments: Appointment[] = snapshot.docs.map((d) => {
        const data = normalizeFirestoreTimestamps({ ...d.data(), id: d.id }) as Appointment;
        return normalizeAppointment(data);
      });
      // Update local cache
      this.appointments = appointments;
      this.saveState();
      this.notifyListeners();
      return appointments;
    } catch (err: any) {
      console.warn('Firestore all appointments fetch failed, using local cache:', err.message);
      return this.getAllSystemAppointments();
    }
  }

  public getAppointmentsPaginated(
    tenantId?: string,
    page: number = 1,
    pageSize: number = 20
  ): PaginatedResult<Appointment> {
    const targetTenant = tenantId || this.activeTenantId;
    const all = this.appointments
      .filter((a) => !a.tenantId || a.tenantId === targetTenant)
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
    const totalItems = all.length;
    const totalPages = Math.ceil(totalItems / pageSize);
    const startIndex = (page - 1) * pageSize;
    const data = all.slice(startIndex, startIndex + pageSize);
    return {
      data,
      page,
      pageSize,
      totalItems,
      totalPages,
      hasMore: page < totalPages,
    };
  }

  public getAllSystemAppointments(): Appointment[] {
    return [...this.appointments].sort(
      (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
    );
  }

  public getAppointmentById(id: string): Appointment | undefined {
    return this.appointments.find((a) => a.id === id);
  }

  public getAppointmentsByPhone(phone: string, tenantId?: string): Appointment[] {
    const cleaned = phone.replace(/[^0-9]/g, '');
    const targetTenant = tenantId || this.activeTenantId;
    return this.appointments.filter((a) => {
      if (tenantId && a.tenantId && a.tenantId !== targetTenant) return false;
      const apptCleaned = a.customerPhone.replace(/[^0-9]/g, '');
      return apptCleaned.includes(cleaned) || cleaned.includes(apptCleaned);
    });
  }

  /**
   * Multi-Tenant Booking Engine (with Optional Deposit + PayHere Checkout generation)
   */
  public async bookAppointment(payload: ReservationRequest): Promise<ReservationResult> {
    const tenantId = payload.tenantId || this.activeTenantId;
    const tenant = this.getTenantById(tenantId) || this.getActiveTenant();

    // 1. If live Firebase is configured, try Cloud Function v2
    if (isFirebaseConfigured && functions) {
      try {
        const bookFn = httpsCallable<any, any>(functions, 'initiateDepositBooking');
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Cloud function timeout')), 8000)
        );
        const response = await Promise.race([
          bookFn({
            ...payload,
            tenantId,
          }),
          timeoutPromise,
        ]);

        const resData = response.data;
        const result = {
          success: true,
          confirmationId: resData.confirmationId || resData.appointmentId,
          appointmentId: resData.appointmentId,
          scheduledStart: resData.scheduledStart,
          scheduledEnd: resData.scheduledEnd,
          status: resData.status,
          bookingStatus: resData.bookingStatus,
          serviceName: resData.serviceName,
          staffName: resData.staffName,
          depositAmount: resData.depositAmount,
          advanceAmount: resData.depositAmount,
          remainingBalance: resData.remainingBalance,
          requiresPayment: resData.requiresPayment,
          payhereConfig: resData.requiresPayment ? {
            orderId: resData.orderId,
            amount: resData.amount,
            currency: resData.currency,
            hash: resData.hash,
            merchantId: resData.merchantId,
            appointmentId: resData.appointmentId,
          } : undefined,
        };

        // Update local state so the appointment appears immediately in the salon
        // owner's dashboard without waiting for the Firestore onSnapshot listener.
        try {
          const service = this.getServiceById(payload.serviceId, tenantId) || { id: payload.serviceId, name: payload.serviceId, price: 0, durationMinutes: 30 };
          const staffMember = this.getStaffById(payload.staffId, tenantId);
          const staffName = staffMember?.name || 'Master Specialist';
          const startTime = new Date(payload.startTimeIso);
          const endTime = new Date(startTime.getTime() + (service.durationMinutes || 30) * 60000);
          const shouldChargeDeposit = (tenant.depositRequired ?? true) && (payload.payDeposit !== false) && (tenant.depositAmount > 0);
          const depositAmountNum = shouldChargeDeposit ? (tenant.depositAmount || 500) : 0;
          const referenceNumber = payload.referenceNumber || this.generateReferenceNumber(tenant);
          const lockKey = `lock_${payload.staffId}_${payload.startTimeIso.replace(/[:.]/g, '-')}`;

          const localAppointment: Appointment = {
            id: resData.appointmentId,
            referenceNumber,
            tenantId,
            customerName: payload.customerName,
            customerPhone: payload.customerPhone,
            customerEmail: payload.customerEmail || '',
            serviceId: payload.serviceId,
            serviceName: service.name || payload.serviceId,
            servicePrice: service.price || 0,
            totalServicePrice: service.price || 0,
            durationMinutes: service.durationMinutes || 30,
            staffId: payload.staffId || 'any',
            staffName,
            startTime: startTime.toISOString(),
            endTime: endTime.toISOString(),
            status: resData.status === 'pending_payment' ? 'confirmed' : resData.status,
            bookingStatus: resData.bookingStatus ?? 'confirmed',
            bookingChannel: (payload.channel as BookingChannel) || 'web',
            depositAmount: depositAmountNum,
            depositRequired: shouldChargeDeposit,
            paymentStatus: shouldChargeDeposit ? 'pending' : 'paid',
            advanceAmount: depositAmountNum,
            advancePaymentStatus: shouldChargeDeposit ? 'pending' : 'paid',
            advancePaymentMethod: payload.paymentMethod || 'cash',
            advanceTransactionId: shouldChargeDeposit ? `PH-${Math.floor(100000 + Math.random() * 900000)}` : undefined,
            remainingBalance: resData.remainingBalance,
            expiresAt: shouldChargeDeposit ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : undefined,
            notes: payload.notes || '',
            lockDocumentId: lockKey,
            createdAt: new Date().toISOString(),
            paidAt: undefined,
            updatedAt: new Date().toISOString(),
          };

          this.appointments.unshift(localAppointment);
          this.createOrUpdateCustomerFromAppointment(localAppointment);
          this.saveState();
          this.notifyListeners();
        } catch (localErr: any) {
          console.warn('Failed to update local state after Cloud Function booking:', localErr.message);
        }

        return result;
      } catch (error: any) {
        console.warn('Cloud function unavailable, falling back to local engine:', error.message);
        // Fall through to local engine instead of returning error
      }
    }

    // 2. Local Multi-Tenant Engine (Sandbox simulation / fallback)
    const {
      serviceId,
      staffId,
      startTimeIso,
      customerName,
      customerPhone,
      customerEmail = 'customer@gmail.com',
      channel = 'web',
      payDeposit = true,
      notes = ''
    } = payload;

    const service = this.getServiceById(serviceId, tenantId);
    if (!service) {
      return { success: false, error: 'Selected service does not exist.' };
    }

    let assignedStaffId = staffId;
    if (staffId === 'any') {
      const activeStaff = this.getStaff(tenantId);
      const availableStaff = activeStaff.find((st) => {
        const lockKey = this.getSlotLockKey(st.id, startTimeIso);
        return !this.slotLocks.some((l) => l.id === lockKey && (!l.expiresAt || new Date(l.expiresAt) > new Date()));
      });
      if (!availableStaff) {
        return { success: false, error: 'No specialists available at the selected time.' };
      }
      assignedStaffId = availableStaff.id;
    }

    const staffMember = this.getStaffById(assignedStaffId, tenantId);
    const staffName = staffMember ? staffMember.name : 'Master Specialist';

    const startTime = new Date(startTimeIso);
    const endTime = new Date(startTime.getTime() + service.durationMinutes * 60000);

    const lockKey = this.getSlotLockKey(assignedStaffId, startTimeIso);
    const existingLock = this.slotLocks.find((l) => l.id === lockKey && (!l.expiresAt || new Date(l.expiresAt) > new Date()));
    if (existingLock) {
      return {
        success: false,
        error: 'The requested time window is already reserved. Please choose another slot.',
      };
    }

    const shouldChargeDeposit = (tenant.depositRequired ?? true) && (payDeposit !== false) && (tenant.depositAmount > 0);
    const depositAmountNum = shouldChargeDeposit ? (tenant.depositAmount || 500) : 0;
    const remainingBalance = Math.max(0, service.price - depositAmountNum);
    const referenceNumber = payload.referenceNumber || this.generateReferenceNumber(tenant);
    const appointmentId = `appt_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const orderId = `BOOKING_${referenceNumber}`;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const paymentMethod = payload.paymentMethod || (shouldChargeDeposit ? 'bank_transfer' : 'walk-in');
    const isBankTransfer = paymentMethod === 'bank_transfer';

    const newLock: SlotLock = {
      id: lockKey,
      tenantId,
      appointmentId,
      staffId: assignedStaffId,
      slotTimestamp: startTimeIso,
      expiresAt: shouldChargeDeposit ? expiresAt : undefined,
      createdAt: new Date().toISOString(),
    };

    const newAppointment: Appointment = {
      id: appointmentId,
      referenceNumber,
      tenantId,
      customerName,
      customerPhone,
      customerEmail,
      serviceId,
      serviceName: service.name,
      servicePrice: service.price,
      totalServicePrice: service.price,
      durationMinutes: service.durationMinutes,
      staffId: assignedStaffId,
      staffName,
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      status: 'confirmed',
      bookingStatus: shouldChargeDeposit && isBankTransfer ? 'pending_payment' : 'confirmed',
      bookingChannel: channel,
      depositAmount: depositAmountNum,
      depositRequired: shouldChargeDeposit,
      paymentStatus: shouldChargeDeposit ? (isBankTransfer ? 'pending' : 'paid') : 'paid',
      advanceAmount: depositAmountNum,
      advancePaymentStatus: shouldChargeDeposit ? (isBankTransfer ? 'pending' : 'paid') : 'paid',
      advancePaymentMethod: paymentMethod,
      advanceTransactionId: isBankTransfer ? `BT-${referenceNumber}` : `PH-${Math.floor(100000 + Math.random() * 900000)}`,
      payhereOrderId: orderId,
      remainingBalance,
      expiresAt: shouldChargeDeposit ? expiresAt : undefined,
      notes: notes || '',
      lockDocumentId: lockKey,
      createdAt: new Date().toISOString(),
      paidAt: isBankTransfer ? undefined : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.slotLocks.push(newLock);
    this.appointments.unshift(newAppointment);

    // Auto-create or update customer from appointment
    this.createOrUpdateCustomerFromAppointment(newAppointment);

    // If deposit was collected via online/payhere, increment tenant balanceOwed
    if (shouldChargeDeposit && depositAmountNum > 0 && !isBankTransfer) {
      const tIdx = this.tenants.findIndex((t) => t.id === tenantId);
      if (tIdx >= 0) {
        this.tenants[tIdx].balanceOwed = (this.tenants[tIdx].balanceOwed || 0) + depositAmountNum;
      }
    }

    this.saveState();

    if (db) {
      try {
        // Write appointment with retry for resilience against transient failures
        await this.writeWithRetry(async () => {
          await setDoc(doc(db, `tenants/${tenantId}/appointments`, appointmentId), newAppointment, { merge: true });
        });

        // Sync Slot Lock to Firestore with retry
        await this.writeWithRetry(async () => {
          await setDoc(doc(db, `tenants/${tenantId}/slot_locks`, lockKey), newLock, { merge: true });
        });
      } catch (e) {
        console.error('Firestore write failed after retries:', e);
        // Local state is already saved; cloud will be reconciled on next sync
      }
    }

    return {
      success: true,
      confirmationId: referenceNumber,
      referenceNumber,
      appointmentId,
      scheduledStart: newAppointment.startTime,
      scheduledEnd: newAppointment.endTime,
      status: 'confirmed',
      bookingStatus: newAppointment.bookingStatus,
      serviceName: service.name,
      staffName,
      paymentStatus: newAppointment.paymentStatus,
      depositAmount: depositAmountNum,
      advanceAmount: depositAmountNum,
      advancePaymentStatus: newAppointment.advancePaymentStatus,
      advanceTransactionId: newAppointment.advanceTransactionId,
      paymentMethod,
      bankDetails: tenant.bankDetails,
      remainingBalance,
      requiresPayment: shouldChargeDeposit,
      payhereConfig: shouldChargeDeposit && paymentMethod === 'payhere' ? {
        orderId,
        amount: depositAmountNum.toFixed(2),
        currency: 'LKR',
        hash: 'MOCK_PAYHERE_HASH_SANDBOX',
        merchantId: '1211140',
        appointmentId,
      } : undefined,
    };
  }

  /**
   * Confirms payment via PayHere webhook / client SDK callback
   */
  public async confirmPayHerePayment(appointmentId: string, paymentId: string, tenantId?: string) {
    const idx = this.appointments.findIndex((a) => a.id === appointmentId);
    if (idx !== -1) {
      const appt = this.appointments[idx];
      const targetTenant = tenantId || appt.tenantId || this.activeTenantId;

      this.appointments[idx] = {
        ...appt,
        paymentStatus: 'paid',
        bookingStatus: 'confirmed',
        status: 'confirmed',
        payherePaymentId: paymentId,
        paidAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Remove lock expiration
      if (appt.lockDocumentId) {
        const lockIdx = this.slotLocks.findIndex((l) => l.id === appt.lockDocumentId);
        if (lockIdx !== -1) {
          this.slotLocks[lockIdx].expiresAt = undefined;
        }
      }

      this.saveState();

      // Sync payment confirmation to Firestore
      if (db) {
        setDoc(doc(db, `tenants/${targetTenant}/appointments`, appointmentId), {
          paymentStatus: 'paid',
          bookingStatus: 'confirmed',
          status: 'confirmed',
          payherePaymentId: paymentId,
          paidAt: this.appointments[idx].paidAt,
          updatedAt: this.appointments[idx].updatedAt,
        }, { merge: true }).catch((err) => {
          console.warn('Firestore confirmPayHerePayment error:', err.message);
        });
      }

      return true;
    }
    return false;
  }

  /**
   * Cancels an appointment and releases its deterministic slot lock
   */
  public async cancelAppointment(appointmentId: string, reason = '', tenantId?: string): Promise<{ success: boolean; error?: string }> {
    if (isFirebaseConfigured && functions) {
      try {
        const cancelFn = httpsCallable<any, any>(functions, 'cancelAppointment');
        await cancelFn({ appointmentId, reason, tenantId: tenantId || this.activeTenantId });
        return { success: true };
      } catch (error: any) {
        // Fall through to local engine on failure
        console.warn('cancelAppointment cloud function unavailable, using local engine:', error.message);
      }
    }

    const index = this.appointments.findIndex((a) => a.id === appointmentId);
    if (index === -1) {
      return { success: false, error: 'Appointment not found.' };
    }

    const appt = this.appointments[index];
    const targetTenant = tenantId || appt.tenantId || this.activeTenantId;

    if (appt.lockDocumentId) {
      this.slotLocks = this.slotLocks.filter((l) => l.id !== appt.lockDocumentId);
    }

    const now = new Date().toISOString();
    this.appointments[index] = {
      ...appt,
      status: 'cancelled',
      bookingStatus: 'cancelled',
      cancellationReason: reason,
      updatedAt: now,
    };

    this.saveState();

    // Sync cancellation to Firestore
    if (db) {
      setDoc(doc(db, `tenants/${targetTenant}/appointments`, appointmentId), {
        status: 'cancelled',
        bookingStatus: 'cancelled',
        cancellationReason: reason,
        updatedAt: now,
      }, { merge: true }).catch((err) => {
        console.warn('Firestore cancelAppointment error:', err.message);
      });

      // Also delete the slot lock document if it exists
      if (appt.lockDocumentId) {
        deleteDoc(doc(db, `tenants/${targetTenant}/slot_locks`, appt.lockDocumentId)).catch(() => { });
      }
    }

    return { success: true };
  }

  public updateAppointmentStatus(appointmentId: string, status: AppointmentStatus) {
    const index = this.appointments.findIndex((a) => a.id === appointmentId);
    if (index !== -1) {
      const appt = this.appointments[index];
      if (status === 'cancelled' && appt.lockDocumentId) {
        this.slotLocks = this.slotLocks.filter((l) => l.id !== appt.lockDocumentId);
      }
      this.appointments[index] = {
        ...appt,
        status,
        bookingStatus: status === 'cancelled' ? 'cancelled' : 'confirmed',
        updatedAt: new Date().toISOString(),
      };
      this.saveState();

      if (db) {
        const tenantId = appt.tenantId || this.activeTenantId;
        setDoc(doc(db, `tenants/${tenantId}/appointments`, appointmentId), {
          status,
          bookingStatus: status === 'cancelled' ? 'cancelled' : 'confirmed',
          updatedAt: new Date().toISOString(),
        }, { merge: true }).catch((err) => {
          console.warn('Firestore update appointment status failed:', err.message);
        });
      }
    }
  }

  public updateAdvanceStatus(appointmentId: string, paymentStatus: AdvancePaymentStatus) {
    const index = this.appointments.findIndex((a) => a.id === appointmentId);
    if (index !== -1) {
      const appt = this.appointments[index];
      this.appointments[index] = {
        ...appt,
        paymentStatus,
        advancePaymentStatus: paymentStatus,
        updatedAt: new Date().toISOString(),
      };
      this.saveState();

      if (db) {
        const tenantId = appt.tenantId || this.activeTenantId;
        setDoc(doc(db, `tenants/${tenantId}/appointments`, appointmentId), {
          paymentStatus,
          advancePaymentStatus: paymentStatus,
          updatedAt: new Date().toISOString(),
        }, { merge: true }).catch((err) => {
          console.warn('Firestore update advance status failed:', err.message);
        });
      }
    }
  }

  // ==========================================
  // --- PLATFORM PAYOUTS & DISBURSEMENTS ---
  // ==========================================

  public recordTenantPayout(tenantId: string, amount: number, note = 'Bi-weekly payout') {
    const tenant = this.getTenantById(tenantId);
    if (!tenant) return;

    const newPayout: PlatformPayoutRecord = {
      id: `payout_${Date.now()}`,
      tenantId,
      tenantName: tenant.name,
      amount,
      status: 'processed',
      processedAt: new Date().toISOString(),
      note,
      createdAt: new Date().toISOString(),
    };

    this.payouts.unshift(newPayout);

    // Deduct from tenant balanceOwed
    const tIdx = this.tenants.findIndex((t) => t.id === tenantId);
    if (tIdx >= 0) {
      this.tenants[tIdx].balanceOwed = Math.max(0, (this.tenants[tIdx].balanceOwed || 0) - amount);
    }

    this.saveState();

    // Sync payout record and updated tenant balance to Firestore
    if (db) {
      // Write payout to global payouts collection
      setDoc(doc(db, 'payouts', newPayout.id), newPayout).catch((err) => {
        console.warn('Firestore recordTenantPayout (payout doc) error:', err.message);
      });

      // Update tenant balanceOwed in Firestore
      if (tIdx >= 0) {
        setDoc(doc(db, 'tenants', tenantId), {
          balanceOwed: this.tenants[tIdx].balanceOwed,
          updatedAt: new Date().toISOString(),
        }, { merge: true }).catch((err) => {
          console.warn('Firestore recordTenantPayout (tenant balance) error:', err.message);
        });
      }
    }
  }

  public getPayoutHistory(tenantId?: string): PlatformPayoutRecord[] {
    if (tenantId) {
      return this.payouts.filter((p) => p.tenantId === tenantId);
    }
    return this.payouts;
  }

  public getPayoutsPaginated(
    tenantId?: string,
    page: number = 1,
    pageSize: number = 20
  ): PaginatedResult<PlatformPayoutRecord> {
    let all: PlatformPayoutRecord[];
    if (tenantId) {
      all = this.payouts.filter((p) => p.tenantId === tenantId);
    } else {
      all = this.payouts;
    }
    const totalItems = all.length;
    const totalPages = Math.ceil(totalItems / pageSize);
    const startIndex = (page - 1) * pageSize;
    const data = all.slice(startIndex, startIndex + pageSize);
    return {
      data,
      page,
      pageSize,
      totalItems,
      totalPages,
      hasMore: page < totalPages,
    };
  }

  // ==========================================
  // --- RESET & UTILITIES ---
  // ==========================================

  /**
   * Cleans up all Firestore real-time listeners and resets subscription tracking.
   * Should be called on user logout to prevent memory leaks and stale reads
   * from listeners attached to the previous user's tenant data.
   */
  public cleanup() {
    // Unsubscribe all tenant appointment listeners
    this.appointmentListeners.forEach((unsub, tenantId) => {
      try {
        unsub();
      } catch (e) {
        console.warn(`Error unsubscribing appointments for ${tenantId}:`, e);
      }
    });
    this.appointmentListeners.clear();

    // Reset subcollection tracking so new users can re-subscribe
    this.syncedSubcollections.clear();

    console.log('BookingService: All Firestore listeners cleaned up.');
  }

  public resetToDefaults() {
    // Use spread syntax to create shallow copies, preventing mutation of
    // the shared INITIAL_* arrays when bookAppointment unshifts/pushes to them.
    this.tenants = [...INITIAL_TENANTS];
    this.activeTenantId = 'royal-salon';
    this.services = [...INITIAL_SERVICES];
    this.staff = [...INITIAL_STAFF];
    this.appointments = [...INITIAL_APPOINTMENTS];
    this.slotLocks = [...INITIAL_SLOT_LOCKS];
    this.payouts = [];
    this.customers = [];
    this.saveState();
  }

  public buildWhatsAppChatLink(phone: string, appointmentDetails: {
    customerName: string;
    serviceName: string;
    staffName: string;
    startTimeIso: string;
    confirmationId: string;
    servicePrice?: number;
    depositAmount?: number;
    advanceAmount?: number;
    remainingBalance?: number;
    transactionId?: string;
    tenantName?: string;
    referenceNumber?: string;
    paymentMethod?: string;
  }): string {
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const startTime = new Date(appointmentDetails.startTimeIso);
    const dateFormatted = startTime.toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    const timeFormatted = startTime.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const deposit = appointmentDetails.depositAmount ?? appointmentDetails.advanceAmount ?? 0;
    const priceText = appointmentDetails.servicePrice ? `LKR ${appointmentDetails.servicePrice.toLocaleString()}` : '';
    const balance = appointmentDetails.remainingBalance ?? (appointmentDetails.servicePrice ? Math.max(0, appointmentDetails.servicePrice - deposit) : undefined);
    const salonName = appointmentDetails.tenantName || 'Salon Tharunya & Academy';
    const refCode = appointmentDetails.referenceNumber || appointmentDetails.confirmationId;
    const isBank = appointmentDetails.paymentMethod === 'bank_transfer';

    let depositText = '💳 *Deposit:* Not Required (Pay at Salon)\n';
    if (deposit > 0) {
      if (isBank) {
        depositText = `💳 *Deposit:* LKR ${deposit.toLocaleString()} (Bank Transfer)\n📎 *Note:* Attaching bank deposit slip with Ref #${refCode}\n`;
      } else {
        depositText = `💳 *Deposit Paid:* LKR ${deposit.toLocaleString()} (Online Card)\n`;
      }
    }

    const message = `✨ *${salonName.toUpperCase()} RESERVATION*\n\n` +
      `Hello ${appointmentDetails.customerName},\n` +
      `Here is my booking confirmation request:\n\n` +
      `🔖 *Booking Reference:* ${refCode}\n` +
      `📌 *Service:* ${appointmentDetails.serviceName}${priceText ? ` (${priceText})` : ''}\n` +
      `👤 *Stylist:* ${appointmentDetails.staffName}\n` +
      `🗓 *Date:* ${dateFormatted} at ${timeFormatted}\n` +
      depositText +
      (balance !== undefined ? `💰 *Balance at Salon:* LKR ${balance.toLocaleString()}\n` : '') +
      (appointmentDetails.transactionId ? `🧾 *Txn:* ${appointmentDetails.transactionId}\n\n` : '\n') +
      `Thank you for booking with ${salonName}.`;

    return `https://wa.me/${cleanPhone || '94742109036'}?text=${encodeURIComponent(message)}`;
  }

  public downloadCalendarIcs(appt: Appointment) {
    const startTime = new Date(appt.startTime);
    const endTime = new Date(appt.endTime);
    const tenant = this.getTenantById(appt.tenantId || this.activeTenantId);
    const salonName = tenant?.name || 'Salon Tharunya & Academy';

    const formatDate = (date: Date) => {
      return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    };

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      `PRODID:-//${salonName}//Appointments//EN`,
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${appt.id}@salontharunya.lk`,
      `DTSTAMP:${formatDate(new Date())}`,
      `DTSTART:${formatDate(startTime)}`,
      `DTEND:${formatDate(endTime)}`,
      `SUMMARY:${salonName}: ${appt.serviceName}`,
      `DESCRIPTION:Appointment with ${appt.staffName} at ${salonName}. Ref: ${appt.id}. Deposit: LKR ${appt.depositAmount || appt.advanceAmount || 0}. Balance Due: LKR ${appt.remainingBalance || 0}`,
      `LOCATION:${tenant?.address || 'Colombo, Sri Lanka'}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `${salonName.replace(/\s+/g, '-')}-${appt.id}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

export const bookingService = new BookingService();
