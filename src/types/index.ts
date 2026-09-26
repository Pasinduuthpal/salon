export type ServiceCategory = 'hair' | 'grooming' | 'facial' | 'spa' | 'color' | 'packages';

export interface Service {
  id: string;
  name: string;
  category: ServiceCategory;
  durationMinutes: number;
  price: number;
  description: string;
  imageUrl?: string;
  isActive: boolean;
  featured?: boolean;
}

export interface DaySchedule {
  isOpen: boolean;
  startHour: number; // e.g. 9 for 09:00
  endHour: number;   // e.g. 19 for 19:00
}

export interface BreakInterval {
  start: string; // e.g. "13:00"
  end: string;   // e.g. "14:00"
  label?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  title: string;
  avatarUrl?: string;
  specialties: string[];
  rating: number;
  reviewCount: number;
  bio?: string;
  workingHours: {
    monday: DaySchedule;
    tuesday: DaySchedule;
    wednesday: DaySchedule;
    thursday: DaySchedule;
    friday: DaySchedule;
    saturday: DaySchedule;
    sunday: DaySchedule;
  };
  breakIntervals: BreakInterval[];
  isActive: boolean;
}

export type AppointmentStatus = 'confirmed' | 'rescheduled' | 'completed' | 'cancelled' | 'no-show';
export type BookingChannel = 'web' | 'whatsapp' | 'admin' | 'walk-in';
export type AdvancePaymentStatus = 'paid' | 'pending' | 'refunded';

export interface Appointment {
  id: string;
  customerName: string;
  customerPhone: string;
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  durationMinutes: number;
  staffId: string;
  staffName: string;
  startTime: string; // ISO string
  endTime: string;   // ISO string
  status: AppointmentStatus;
  bookingChannel: BookingChannel;
  advanceAmount: number; // e.g. 500 LKR
  advancePaymentStatus: AdvancePaymentStatus;
  advancePaymentMethod?: 'card' | 'online' | 'cash' | 'walk-in';
  advanceTransactionId?: string;
  remainingBalance: number; // servicePrice - advanceAmount
  notes?: string;
  lockDocumentId?: string;
  cancellationReason?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SlotLock {
  id: string; // deterministic key: lock_{staffId}_{normalizedIsoTime}
  appointmentId: string;
  staffId: string;
  slotTimestamp: string;
  createdAt: string;
}

export interface TimeSlot {
  timeIso: string;
  displayTime: string;
  period: 'morning' | 'afternoon' | 'evening';
  isAvailable: boolean;
  lockReason?: string;
}

export interface ReservationRequest {
  serviceId: string;
  staffId: string;
  startTimeIso: string;
  customerName: string;
  customerPhone: string;
  channel?: BookingChannel;
  advanceAmount?: number;
  advancePaymentStatus?: AdvancePaymentStatus;
  advancePaymentMethod?: 'card' | 'online' | 'cash' | 'walk-in';
  advanceTransactionId?: string;
  remainingBalance?: number;
  notes?: string;
}

export interface ReservationResult {
  success: boolean;
  confirmationId?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  status?: string;
  serviceName?: string;
  staffName?: string;
  advanceAmount?: number;
  advancePaymentStatus?: AdvancePaymentStatus;
  advanceTransactionId?: string;
  remainingBalance?: number;
  error?: string;
}

export interface AdminProfile {
  id: string;
  email: string;
  displayName: string;
  fcmToken?: string;
  role: 'owner' | 'manager';
}

