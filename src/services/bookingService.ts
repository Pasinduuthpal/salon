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
  PlatformPayoutRecord
} from '../types';
import { 
  INITIAL_TENANTS,
  INITIAL_SERVICES, 
  INITIAL_STAFF, 
  INITIAL_APPOINTMENTS, 
  INITIAL_SLOT_LOCKS 
} from './mockData';
import { isFirebaseConfigured, db, functions } from '../firebase/config';
import { 
  collection, 
  doc, 
  onSnapshot, 
  getDocs, 
  setDoc,
  query, 
  orderBy 
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

// Local Storage Keys (v5 for Official Salon Tharunya & Academy Menu + Multi-Tenancy)
const STORAGE_TENANTS_KEY = 'tharunya_salon_tenants_v5_official';
const STORAGE_ACTIVE_TENANT_KEY = 'tharunya_salon_active_tenant_v5_official';
const STORAGE_SERVICES_KEY = 'tharunya_salon_services_v5_official';
const STORAGE_STAFF_KEY = 'tharunya_salon_staff_v5_official';
const STORAGE_APPOINTMENTS_KEY = 'tharunya_salon_appointments_v5_official';
const STORAGE_LOCKS_KEY = 'tharunya_salon_locks_v5_official';
const STORAGE_PAYOUTS_KEY = 'tharunya_salon_payouts_v5_official';

class BookingService {
  private tenants: Tenant[] = [];
  private activeTenantId: string = 'salon-tharunya';
  private services: Service[] = [];
  private staff: StaffMember[] = [];
  private appointments: Appointment[] = [];
  private slotLocks: SlotLock[] = [];
  private payouts: PlatformPayoutRecord[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadInitialState();
    this.initFirestoreSync();
  }

  private initFirestoreSync() {
    if (!db) return;
    try {
      const tenantsCol = collection(db, 'tenants');
      onSnapshot(tenantsCol, (snapshot) => {
        if (!snapshot.empty) {
          let hasChanges = false;
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as Tenant;
            const tenantObj: Tenant = { ...data, id: docSnap.id };
            const idx = this.tenants.findIndex((t) => t.id === tenantObj.id);
            if (idx >= 0) {
              this.tenants[idx] = { ...this.tenants[idx], ...tenantObj };
              hasChanges = true;
            } else {
              this.tenants.push(tenantObj);
              hasChanges = true;
            }
          });
          if (hasChanges) {
            this.saveState();
          }
        }
      }, (err) => {
        console.warn('Firestore tenants real-time sync notification:', err.message);
      });
    } catch (e) {
      console.warn('Failed to attach Firestore tenants listener:', e);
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
      
      const storedActiveTenant = localStorage.getItem(STORAGE_ACTIVE_TENANT_KEY);
      if (storedActiveTenant && this.tenants.some((t) => t.id === storedActiveTenant)) {
        this.activeTenantId = storedActiveTenant;
      } else {
        this.activeTenantId = this.tenants[0]?.id || 'salon-tharunya';
      }

      const storedServices = localStorage.getItem(STORAGE_SERVICES_KEY);
      this.services = storedServices ? JSON.parse(storedServices) : INITIAL_SERVICES;

      const storedStaff = localStorage.getItem(STORAGE_STAFF_KEY);
      this.staff = storedStaff ? JSON.parse(storedStaff) : INITIAL_STAFF;

      const storedAppointments = localStorage.getItem(STORAGE_APPOINTMENTS_KEY);
      this.appointments = storedAppointments ? JSON.parse(storedAppointments) : INITIAL_APPOINTMENTS;

      const storedLocks = localStorage.getItem(STORAGE_LOCKS_KEY);
      this.slotLocks = storedLocks ? JSON.parse(storedLocks) : INITIAL_SLOT_LOCKS;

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
    } catch (e) {
      this.tenants = INITIAL_TENANTS;
      this.activeTenantId = 'salon-tharunya';
      this.services = INITIAL_SERVICES;
      this.staff = INITIAL_STAFF;
      this.appointments = INITIAL_APPOINTMENTS;
      this.slotLocks = INITIAL_SLOT_LOCKS;
      this.payouts = [];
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
      updatedTenant = { ...this.tenants[idx], ...tenant, updatedAt: new Date().toISOString() };
      this.tenants[idx] = updatedTenant;
    } else {
      updatedTenant = { ...tenant, createdAt: new Date().toISOString() };
      this.tenants.push(updatedTenant);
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
        } catch (e) {}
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
        } catch (e) {}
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

  public getServiceById(id: string, tenantId?: string): Service | undefined {
    return this.services.find((s) => s.id === id && (!tenantId || !s.tenantId || s.tenantId === tenantId));
  }

  public saveService(service: Service) {
    const targetTenant = service.tenantId || this.activeTenantId;
    const srvWithTenant = { ...service, tenantId: targetTenant };
    const index = this.services.findIndex((s) => s.id === service.id);
    if (index >= 0) {
      this.services[index] = srvWithTenant;
    } else {
      this.services.push(srvWithTenant);
    }
    this.saveState();
  }

  public deleteService(id: string) {
    this.services = this.services.filter((s) => s.id !== id);
    this.saveState();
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

  public getStaffById(id: string, tenantId?: string): StaffMember | undefined {
    return this.staff.find((st) => st.id === id && (!tenantId || !st.tenantId || st.tenantId === tenantId));
  }

  public saveStaff(staffMember: StaffMember) {
    const targetTenant = staffMember.tenantId || this.activeTenantId;
    const staffWithTenant = { ...staffMember, tenantId: targetTenant };
    const index = this.staff.findIndex((st) => st.id === staffMember.id);
    if (index >= 0) {
      this.staff[index] = staffWithTenant;
    } else {
      this.staff.push(staffWithTenant);
    }
    this.saveState();
  }

  public deleteStaff(id: string) {
    this.staff = this.staff.filter((st) => st.id !== id);
    this.saveState();
  }

  // ==========================================
  // --- SLOT LOCKS & AVAILABILITY ---
  // ==========================================

  public getSlotLockKey(staffId: string, startTimeIso: string): string {
    const startTime = new Date(startTimeIso);
    const normalizedTimeKey = startTime.toISOString().replace(/[:.]/g, '-');
    return `lock_${staffId}_${normalizedTimeKey}`;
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
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
    const dayName = dayNames[date.getDay()];
    
    let targetStaffList = this.getStaff(targetTenant);
    if (staffId !== 'any') {
      const member = targetStaffList.find((s) => s.id === staffId);
      targetStaffList = member ? [member] : targetStaffList;
    }

    if (targetStaffList.length === 0) return [];

    const slots: TimeSlot[] = [];
    const now = new Date();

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

    // 1. If live Firebase is configured, call Cloud Function v2
    if (isFirebaseConfigured && functions) {
      try {
        const bookFn = httpsCallable<any, any>(functions, 'initiateDepositBooking');
        const response = await bookFn({
          ...payload,
          tenantId,
        });

        const resData = response.data;
        return {
          success: true,
          confirmationId: resData.confirmationId || resData.appointmentId,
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
      } catch (error: any) {
        console.error('Cloud initiateDepositBooking Error:', error);
        return {
          success: false,
          error: error.message || 'Failed to initialize booking on server.',
        };
      }
    }

    // 2. Local Multi-Tenant Engine (Sandbox simulation)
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
        setDoc(doc(db, `tenants/${tenantId}/appointments`, appointmentId), newAppointment, { merge: true }).catch((err) => {
          console.warn('Firestore setDoc appointment note:', err.message);
        });
      } catch (e) {}
    }

    return {
      success: true,
      confirmationId: referenceNumber,
      referenceNumber,
      scheduledStart: newAppointment.startTime,
      scheduledEnd: newAppointment.endTime,
      status: 'confirmed',
      bookingStatus: newAppointment.bookingStatus,
      serviceName: service.name,
      staffName,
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
        return { success: false, error: error.message };
      }
    }

    const index = this.appointments.findIndex((a) => a.id === appointmentId);
    if (index === -1) {
      return { success: false, error: 'Appointment not found.' };
    }

    const appt = this.appointments[index];
    if (appt.lockDocumentId) {
      this.slotLocks = this.slotLocks.filter((l) => l.id !== appt.lockDocumentId);
    }

    this.appointments[index] = {
      ...appt,
      status: 'cancelled',
      bookingStatus: 'cancelled',
      cancellationReason: reason,
      updatedAt: new Date().toISOString(),
    };

    this.saveState();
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
  }

  public getPayoutHistory(tenantId?: string): PlatformPayoutRecord[] {
    if (tenantId) {
      return this.payouts.filter((p) => p.tenantId === tenantId);
    }
    return this.payouts;
  }

  // ==========================================
  // --- RESET & UTILITIES ---
  // ==========================================

  public resetToDefaults() {
    this.tenants = INITIAL_TENANTS;
    this.activeTenantId = 'royal-salon';
    this.services = INITIAL_SERVICES;
    this.staff = INITIAL_STAFF;
    this.appointments = INITIAL_APPOINTMENTS;
    this.slotLocks = INITIAL_SLOT_LOCKS;
    this.payouts = [];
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
