import { 
  Service, 
  StaffMember, 
  Appointment, 
  SlotLock, 
  TimeSlot, 
  ReservationRequest, 
  ReservationResult,
  AppointmentStatus 
} from '../types';
import { 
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
  query, 
  orderBy 
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

// Local Storage Keys for offline/sandbox mode (v2 for LKR and advance payment)
const STORAGE_SERVICES_KEY = 'aura_salon_services_v2';
const STORAGE_STAFF_KEY = 'aura_salon_staff_v2';
const STORAGE_APPOINTMENTS_KEY = 'aura_salon_appointments_v2';
const STORAGE_LOCKS_KEY = 'aura_salon_locks_v2';

class BookingService {
  private services: Service[] = [];
  private staff: StaffMember[] = [];
  private appointments: Appointment[] = [];
  private slotLocks: SlotLock[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadInitialState();
  }

  private loadInitialState() {
    try {
      const storedServices = localStorage.getItem(STORAGE_SERVICES_KEY);
      this.services = storedServices ? JSON.parse(storedServices) : INITIAL_SERVICES;

      const storedStaff = localStorage.getItem(STORAGE_STAFF_KEY);
      this.staff = storedStaff ? JSON.parse(storedStaff) : INITIAL_STAFF;

      const storedAppointments = localStorage.getItem(STORAGE_APPOINTMENTS_KEY);
      this.appointments = storedAppointments ? JSON.parse(storedAppointments) : INITIAL_APPOINTMENTS;

      const storedLocks = localStorage.getItem(STORAGE_LOCKS_KEY);
      this.slotLocks = storedLocks ? JSON.parse(storedLocks) : INITIAL_SLOT_LOCKS;
    } catch (e) {
      this.services = INITIAL_SERVICES;
      this.staff = INITIAL_STAFF;
      this.appointments = INITIAL_APPOINTMENTS;
      this.slotLocks = INITIAL_SLOT_LOCKS;
    }
  }

  private saveState() {
    try {
      localStorage.setItem(STORAGE_SERVICES_KEY, JSON.stringify(this.services));
      localStorage.setItem(STORAGE_STAFF_KEY, JSON.stringify(this.staff));
      localStorage.setItem(STORAGE_APPOINTMENTS_KEY, JSON.stringify(this.appointments));
      localStorage.setItem(STORAGE_LOCKS_KEY, JSON.stringify(this.slotLocks));
      this.notifyListeners();
    } catch (e) {
      console.error('Error persisting salon state:', e);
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
   * Derives deterministic slot lock key: lock_{staffId}_{normalizedIsoTime}
   */
  public getSlotLockKey(staffId: string, startTimeIso: string): string {
    const startTime = new Date(startTimeIso);
    const normalizedTimeKey = startTime.toISOString().replace(/[:.]/g, '-');
    return `lock_${staffId}_${normalizedTimeKey}`;
  }

  // --- Services Queries & Mutators ---
  public getServices(): Service[] {
    return this.services.filter((s) => s.isActive);
  }

  public getAllServices(): Service[] {
    return this.services;
  }

  public getServiceById(id: string): Service | undefined {
    return this.services.find((s) => s.id === id);
  }

  public saveService(service: Service) {
    const index = this.services.findIndex((s) => s.id === service.id);
    if (index >= 0) {
      this.services[index] = service;
    } else {
      this.services.push(service);
    }
    this.saveState();
  }

  public deleteService(id: string) {
    this.services = this.services.filter((s) => s.id !== id);
    this.saveState();
  }

  // --- Staff Queries & Mutators ---
  public getStaff(): StaffMember[] {
    return this.staff.filter((st) => st.isActive);
  }

  public getAllStaff(): StaffMember[] {
    return this.staff;
  }

  public getStaffById(id: string): StaffMember | undefined {
    return this.staff.find((st) => st.id === id);
  }

  public saveStaff(staffMember: StaffMember) {
    const index = this.staff.findIndex((st) => st.id === staffMember.id);
    if (index >= 0) {
      this.staff[index] = staffMember;
    } else {
      this.staff.push(staffMember);
    }
    this.saveState();
  }

  // --- Appointments & Locks Queries ---
  public getAppointments(): Appointment[] {
    return [...this.appointments].sort(
      (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
    );
  }

  public getAppointmentById(id: string): Appointment | undefined {
    return this.appointments.find((a) => a.id === id);
  }

  public getAppointmentsByPhone(phone: string): Appointment[] {
    const cleaned = phone.replace(/[^0-9]/g, '');
    return this.appointments.filter((a) => {
      const apptCleaned = a.customerPhone.replace(/[^0-9]/g, '');
      return apptCleaned.includes(cleaned) || cleaned.includes(apptCleaned);
    });
  }

  public getSlotLocks(): SlotLock[] {
    return this.slotLocks;
  }

  /**
   * Computes dynamic available time slots for a given staff member, date, and service duration.
   */
  public computeAvailableSlots(
    date: Date,
    staffId: string,
    serviceDurationMinutes: number
  ): TimeSlot[] {
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
    const dayName = dayNames[date.getDay()];
    
    // Find staff member
    let targetStaffList = this.getStaff();
    if (staffId !== 'any') {
      const member = targetStaffList.find((s) => s.id === staffId);
      targetStaffList = member ? [member] : targetStaffList;
    }

    if (targetStaffList.length === 0) return [];

    const slotInterval = 30; // 30-minute interval grid
    const slots: TimeSlot[] = [];

    // Base working hours for the date
    // If 'any', check if at least one staff member is available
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

        // Check availability across targeted staff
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

          // Check breaks
          const slotTimeString = `${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`;
          const inBreak = staffMember.breakIntervals?.some(
            (b) => slotTimeString >= b.start && slotTimeString < b.end
          );
          if (inBreak) {
            lockReason = 'Stylist break';
            continue;
          }

          // Check deterministic slot lock
          const lockKey = this.getSlotLockKey(staffMember.id, slotTimeIso);
          const hasLock = this.slotLocks.some((lock) => lock.id === lockKey);

          // Check existing appointment overlap
          const slotEndTime = new Date(slotDate.getTime() + serviceDurationMinutes * 60000);
          const hasApptConflict = this.appointments.some((appt) => {
            if (appt.staffId !== staffMember.id || appt.status === 'cancelled') return false;
            const apptStart = new Date(appt.startTime).getTime();
            const apptEnd = new Date(appt.endTime).getTime();
            const currentStart = slotDate.getTime();
            const currentEnd = slotEndTime.getTime();
            return currentStart < apptEnd && currentEnd > apptStart;
          });

          if (!hasLock && !hasApptConflict) {
            isAvailable = true;
            lockReason = '';
            break; // Found at least one available staff member
          } else {
            lockReason = 'Slot already reserved';
          }
        }

        // Prevent booking times in the past for today
        const now = new Date();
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

  /**
   * Atomic Reservation Engine:
   * Uses Cloud Function if Firebase is active; otherwise runs deterministic in-memory transaction.
   */
  public async bookAppointment(payload: ReservationRequest): Promise<ReservationResult> {
    const advanceAmount = payload.advanceAmount ?? 500;
    const advancePaymentStatus = payload.advancePaymentStatus ?? 'paid';
    const advancePaymentMethod = payload.advancePaymentMethod ?? 'card';
    const advanceTransactionId = payload.advanceTransactionId || `TXN-LKR-${Math.floor(100000 + Math.random() * 900000)}`;

    // 1. If live Firebase is configured, call Cloud Function v2
    if (isFirebaseConfigured && functions) {
      try {
        const bookFn = httpsCallable<ReservationRequest, any>(functions, 'bookAppointment');
        const response = await bookFn({
          ...payload,
          advanceAmount,
          advancePaymentStatus,
          advancePaymentMethod,
          advanceTransactionId,
        });
        return {
          success: true,
          confirmationId: response.data.confirmationId,
          scheduledStart: response.data.scheduledStart,
          scheduledEnd: response.data.scheduledEnd,
          status: response.data.status,
          serviceName: response.data.serviceName,
          staffName: response.data.staffName,
          advanceAmount,
          advancePaymentStatus,
          advanceTransactionId,
          remainingBalance: response.data.remainingBalance,
        };
      } catch (error: any) {
        console.error('Firebase Function Booking Error:', error);
        return {
          success: false,
          error: error.message || 'Failed to book appointment on cloud server.',
        };
      }
    }

    // 2. Local Transactional Engine (Emulates Firestore Atomic Transaction with Deterministic Locks)
    const { serviceId, staffId, startTimeIso, customerName, customerPhone, channel = 'web', notes = '' } = payload;

    const service = this.getServiceById(serviceId);
    if (!service) {
      return { success: false, error: 'Selected service does not exist.' };
    }

    let assignedStaffId = staffId;
    if (staffId === 'any') {
      const activeStaff = this.getStaff();
      // Pick first staff member who is free
      const availableStaff = activeStaff.find((st) => {
        const lockKey = this.getSlotLockKey(st.id, startTimeIso);
        return !this.slotLocks.some((l) => l.id === lockKey);
      });
      if (!availableStaff) {
        return { success: false, error: 'No stylists available at the selected time.' };
      }
      assignedStaffId = availableStaff.id;
    }

    const staffMember = this.getStaffById(assignedStaffId);
    const staffName = staffMember ? staffMember.name : 'Master Specialist';

    const startTime = new Date(startTimeIso);
    const endTime = new Date(startTime.getTime() + service.durationMinutes * 60000);

    // Derive deterministic lock key
    const lockKey = this.getSlotLockKey(assignedStaffId, startTimeIso);

    // Atomic existence check
    const existingLock = this.slotLocks.find((l) => l.id === lockKey);
    if (existingLock) {
      return {
        success: false,
        error: 'The requested time window is already reserved. Please choose another slot.',
      };
    }

    // Commit lock and appointment
    const appointmentId = `appt_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const newLock: SlotLock = {
      id: lockKey,
      appointmentId,
      staffId: assignedStaffId,
      slotTimestamp: startTimeIso,
      createdAt: new Date().toISOString(),
    };

    const remainingBalance = Math.max(0, service.price - advanceAmount);

    const newAppointment: Appointment = {
      id: appointmentId,
      customerName,
      customerPhone,
      serviceId,
      serviceName: service.name,
      servicePrice: service.price,
      durationMinutes: service.durationMinutes,
      staffId: assignedStaffId,
      staffName,
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      status: 'confirmed',
      bookingChannel: channel,
      advanceAmount,
      advancePaymentStatus,
      advancePaymentMethod,
      advanceTransactionId,
      remainingBalance,
      notes: notes || '',
      lockDocumentId: lockKey,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.slotLocks.push(newLock);
    this.appointments.unshift(newAppointment);
    this.saveState();

    return {
      success: true,
      confirmationId: appointmentId,
      scheduledStart: newAppointment.startTime,
      scheduledEnd: newAppointment.endTime,
      status: 'confirmed',
      serviceName: service.name,
      staffName,
      advanceAmount,
      advancePaymentStatus,
      advanceTransactionId,
      remainingBalance,
    };
  }

  /**
   * Cancels an appointment and releases its deterministic slot lock
   */
  public async cancelAppointment(appointmentId: string, reason = ''): Promise<{ success: boolean; error?: string }> {
    if (isFirebaseConfigured && functions) {
      try {
        const cancelFn = httpsCallable<any, any>(functions, 'cancelAppointment');
        await cancelFn({ appointmentId, reason });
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
      cancellationReason: reason,
      updatedAt: new Date().toISOString(),
    };

    this.saveState();
    return { success: true };
  }

  /**
   * Updates an appointment status
   */
  public updateAppointmentStatus(appointmentId: string, status: AppointmentStatus) {
    const index = this.appointments.findIndex((a) => a.id === appointmentId);
    if (index !== -1) {
      const appt = this.appointments[index];
      // If cancelling, release lock
      if (status === 'cancelled' && appt.lockDocumentId) {
        this.slotLocks = this.slotLocks.filter((l) => l.id !== appt.lockDocumentId);
      }
      this.appointments[index] = {
        ...appt,
        status,
        updatedAt: new Date().toISOString(),
      };
      this.saveState();
    }
  }

  /**
   * Updates advance payment status (e.g. from admin panel)
   */
  public updateAdvanceStatus(appointmentId: string, paymentStatus: 'paid' | 'pending' | 'refunded') {
    const index = this.appointments.findIndex((a) => a.id === appointmentId);
    if (index !== -1) {
      const appt = this.appointments[index];
      this.appointments[index] = {
        ...appt,
        advancePaymentStatus: paymentStatus,
        updatedAt: new Date().toISOString(),
      };
      this.saveState();
    }
  }

  /**
   * Resets local mock database to original state
   */
  public resetToDefaults() {
    this.services = INITIAL_SERVICES;
    this.staff = INITIAL_STAFF;
    this.appointments = INITIAL_APPOINTMENTS;
    this.slotLocks = INITIAL_SLOT_LOCKS;
    this.saveState();
  }

  /**
   * Builds direct WhatsApp Click-to-Chat deep link
   */
  public buildWhatsAppChatLink(phone: string, appointmentDetails: {
    customerName: string;
    serviceName: string;
    staffName: string;
    startTimeIso: string;
    confirmationId: string;
    servicePrice?: number;
    advanceAmount?: number;
    remainingBalance?: number;
    transactionId?: string;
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

    const advance = appointmentDetails.advanceAmount ?? 500;
    const priceText = appointmentDetails.servicePrice ? `LKR ${appointmentDetails.servicePrice.toLocaleString()}` : '';
    const balance = appointmentDetails.remainingBalance ?? (appointmentDetails.servicePrice ? Math.max(0, appointmentDetails.servicePrice - advance) : undefined);

    const message = `✨ *AURA SALON RESERVATION*\n\n` +
      `Hello ${appointmentDetails.customerName},\n` +
      `Your appointment has been confirmed!\n\n` +
      `📌 *Service:* ${appointmentDetails.serviceName}${priceText ? ` (${priceText})` : ''}\n` +
      `👤 *Stylist:* ${appointmentDetails.staffName}\n` +
      `🗓 *Date:* ${dateFormatted} at ${timeFormatted}\n` +
      `💳 *Advance Paid:* LKR ${advance.toLocaleString()} (Card Verified)\n` +
      (balance !== undefined ? `💰 *Balance at Salon:* LKR ${balance.toLocaleString()}\n` : '') +
      `🔖 *Ref:* ${appointmentDetails.confirmationId}\n` +
      (appointmentDetails.transactionId ? `🧾 *Txn ID:* ${appointmentDetails.transactionId}\n\n` : '\n') +
      `To manage or reschedule, visit our portal or reply to this chat.`;

    return `https://wa.me/${cleanPhone || '94771234567'}?text=${encodeURIComponent(message)}`;
  }

  /**
   * Generates and downloads an .ics iCalendar file for client
   */
  public downloadCalendarIcs(appt: Appointment) {
    const startTime = new Date(appt.startTime);
    const endTime = new Date(appt.endTime);

    const formatDate = (date: Date) => {
      return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    };

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//AURA Haute Salon//Appointments//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${appt.id}@aurasalon.com`,
      `DTSTAMP:${formatDate(new Date())}`,
      `DTSTART:${formatDate(startTime)}`,
      `DTEND:${formatDate(endTime)}`,
      `SUMMARY:AURA Salon: ${appt.serviceName}`,
      `DESCRIPTION:Appointment with ${appt.staffName} at AURA Salon. Ref: ${appt.id}. Advance Paid: LKR ${appt.advanceAmount || 500}. Balance Due: LKR ${appt.remainingBalance || 0}`,
      `LOCATION:AURA Haute Salon, 500 Luxury Blvd, Suite 100`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `AURA-Appointment-${appt.id}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

export const bookingService = new BookingService();
