export type ServiceCategory = 'bridal' | 'hair' | 'grooming' | 'facial' | 'spa' | 'color' | 'packages';

export interface Service {
  id: string;
  tenantId?: string;
  name: string;
  category: ServiceCategory;
  durationMinutes: number;
  price: number;
  description: string;
  imageUrl?: string;
  isActive: boolean;
  featured?: boolean;
}

export interface Customer {
  id: string;
  tenantId: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  totalVisits: number;
  totalSpent: number;
  lastVisit?: string;
  firstVisit: string;
  preferredStaffId?: string;
  preferredServices: string[];
  tags: string[]; // e.g. ["VIP", "Bridal", "Walk-in"]
  source: 'web' | 'walk-in' | 'whatsapp' | 'admin' | 'referral';
  createdAt: string;
  updatedAt: string;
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
  tenantId?: string;
  name: string;
  title: string;
  gender?: 'female' | 'male';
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

export interface BankDetails {
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  branchName?: string;
  instructions?: string;
}

export type TenantStatus = 'active' | 'past_due' | 'suspended';

export interface Tenant {
  id: string; // e.g. "salon-tharunya"
  name: string;
  slug: string;
  description?: string;
  tagline?: string;
  logoUrl?: string;
  coverUrl?: string;
  ownerUid: string;
  ownerName?: string;
  ownerEmail?: string;
  phone?: string;
  address?: string;
  mapsUrl?: string;
  depositRequired: boolean; // Optional deposit toggle
  depositAmount: number; // e.g. 500
  depositPaymentMethod?: 'bank_transfer' | 'payhere' | 'both';
  bankDetails?: BankDetails;
  status: TenantStatus;
  balanceOwed: number; // Platform collected deposits owed to salon owner
  currency: string; // "LKR"
  timezone?: string; // IANA timezone, e.g. "Asia/Colombo" (default: "Asia/Colombo")
  themeColor?: string;
  themeMode?: 'dark' | 'light';
  socialLinks?: {
    instagram?: string;
    facebook?: string;
    youtube?: string;
    tiktok?: string;
  };
  schemaVersion?: number; // Schema version for migration tracking
  createdAt: string;
  updatedAt?: string;
}

export type AppointmentStatus = 'confirmed' | 'rescheduled' | 'completed' | 'cancelled' | 'no-show';
export type BookingChannel = 'web' | 'whatsapp' | 'admin' | 'walk-in';
export type AdvancePaymentStatus = 'paid' | 'pending' | 'failed' | 'refunded';
export type BookingStatus = 'pending_payment' | 'confirmed' | 'rescheduled' | 'completed' | 'cancelled';

export interface Appointment {
  id: string;
  referenceNumber?: string; // Human-friendly booking reference code (e.g. ST-2611-8492)
  tenantId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  totalServicePrice: number;
  durationMinutes: number;
  staffId: string;
  staffName: string;
  startTime: string; // ISO string
  endTime: string;   // ISO string
  status: AppointmentStatus;
  bookingStatus?: BookingStatus;
  bookingChannel: BookingChannel;
  depositAmount: number; // e.g. 500 LKR or 0
  depositRequired?: boolean;
  paymentStatus: AdvancePaymentStatus;
  advanceAmount: number; // alias for depositAmount
  advancePaymentStatus: AdvancePaymentStatus;
  advancePaymentMethod?: 'card' | 'online' | 'payhere' | 'cash' | 'walk-in' | 'bank_transfer';
  advanceTransactionId?: string;
  payhereOrderId?: string;
  payherePaymentId?: string;
  bankTransferSlipUrl?: string;
  remainingBalance: number; // totalServicePrice - depositAmount
  expiresAt?: string; // 15-minute temporary hold expiry ISO string
  notes?: string;
  lockDocumentId?: string;
  cancellationReason?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SlotLock {
  id: string; // deterministic key: lock_{staffId}_{normalizedIsoTime}
  tenantId?: string;
  appointmentId: string;
  staffId: string;
  slotTimestamp: string;
  expiresAt?: string; // 15-min hold ISO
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
  tenantId?: string;
  serviceId: string;
  staffId: string;
  startTimeIso: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  channel?: BookingChannel;
  depositAmount?: number;
  totalServicePrice?: number;
  payDeposit?: boolean;
  advanceAmount?: number;
  paymentStatus?: AdvancePaymentStatus;
  advancePaymentStatus?: AdvancePaymentStatus;
  advancePaymentMethod?: 'card' | 'online' | 'payhere' | 'cash' | 'walk-in' | 'bank_transfer';
  paymentMethod?: 'bank_transfer' | 'payhere' | 'cash';
  advanceTransactionId?: string;
  remainingBalance?: number;
  referenceNumber?: string;
  notes?: string;
}

export interface ReservationResult {
  success: boolean;
  confirmationId?: string;
  referenceNumber?: string;
  appointmentId?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  status?: string;
  bookingStatus?: BookingStatus;
  serviceName?: string;
  staffName?: string;
  paymentStatus?: AdvancePaymentStatus;
  depositAmount?: number;
  advanceAmount?: number;
  advancePaymentStatus?: AdvancePaymentStatus;
  advanceTransactionId?: string;
  paymentMethod?: 'bank_transfer' | 'payhere' | 'cash' | 'walk-in';
  bankDetails?: BankDetails;
  remainingBalance?: number;
  requiresPayment?: boolean;
  payhereConfig?: {
    orderId: string;
    amount: string;
    currency: string;
    hash: string;
    merchantId: string;
    appointmentId: string;
  };
  error?: string;
}

export interface AdminProfile {
  id: string;
  email: string;
  displayName: string;
  fcmToken?: string;
  role: 'super_admin' | 'owner' | 'manager';
  tenantId?: string;
}

export interface PlatformPayoutRecord {
  id: string;
  tenantId: string;
  tenantName: string;
  amount: number;
  status: 'pending' | 'processed';
  processedAt?: string;
  note?: string;
  createdAt: string;
  updatedAt?: string;
}

/**
 * Result wrapper for paginated queries.
 * page: current page number (1-based)
 * pageSize: items per page
 * totalItems: total count across all pages
 * totalPages: total number of pages
 * data: items for the current page
 * hasMore: true if there are more pages after the current one
 */
export interface PaginatedResult<T> {
  data: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasMore: boolean;
}
