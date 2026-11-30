import { describe, it, expect, beforeEach, vi } from 'vitest';
import { bookingService } from '../services/bookingService';
import { Service, StaffMember, Customer, Tenant } from '../types';

// Mock Firebase modules
vi.mock('../firebase/config', () => ({
  isFirebaseConfigured: false,
  db: null,
  functions: null,
  auth: null,
}));

// Helper to create a test service
const makeService = (overrides: Partial<Service> = {}): Service => ({
  id: 'srv_test',
  tenantId: 'test-tenant',
  name: 'Test Service',
  category: 'hair',
  durationMinutes: 30,
  price: 1000,
  description: 'Test',
  imageUrl: undefined,
  isActive: true,
  featured: false,
  ...overrides,
});

// Helper to create test staff (Mon-Fri 9-5, Asia/Colombo timezone)
const makeStaff = (overrides: Partial<StaffMember> = {}): StaffMember => {
  const workingHours = {
    monday: { isOpen: true, startHour: 9, endHour: 17 },
    tuesday: { isOpen: true, startHour: 9, endHour: 17 },
    wednesday: { isOpen: true, startHour: 9, endHour: 17 },
    thursday: { isOpen: true, startHour: 9, endHour: 17 },
    friday: { isOpen: true, startHour: 9, endHour: 17 },
    saturday: { isOpen: false, startHour: 9, endHour: 17 },
    sunday: { isOpen: false, startHour: 9, endHour: 17 },
  };
  return {
    id: 'staff_test',
    tenantId: 'test-tenant',
    name: 'Test Staff',
    title: 'Stylist',
    gender: 'female',
    avatarUrl: undefined,
    specialties: ['hair'],
    rating: 5.0,
    reviewCount: 0,
    bio: 'Test',
    workingHours,
    breakIntervals: [],
    isActive: true,
    ...overrides,
  };
};

// Helper to create a test tenant (no deposit required)
const makeTenant = (overrides: Partial<Tenant> = {}): Tenant => ({
  id: 'test-tenant',
  name: 'Test Tenant',
  slug: 'test-tenant',
  ownerUid: 'owner_1',
  depositRequired: false,
  depositAmount: 0,
  depositPaymentMethod: 'both',
  status: 'active',
  balanceOwed: 0,
  currency: 'LKR',
  timezone: 'Asia/Colombo',
  createdAt: new Date().toISOString(),
  ...overrides,
});

// UTC helper: Nov 23 2026 is a Monday. 4:30 AM UTC = 10:00 AM Asia/Colombo.
// NOTE: Tests run against "now", so slot dates must be computed relative to the
// current date to avoid the "Time has passed" check masking the behaviour under test.
const nextColomboSlot = (weekday: number, hour: number, minute = 0): Date => {
  const now = new Date();
  const colomboNow = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Colombo' }));
  const d = new Date(colomboNow);
  d.setHours(hour, minute, 0, 0);
  let shift = weekday - d.getDay();
  if (shift < 0) shift += 7;
  d.setDate(d.getDate() + shift);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 7);
  return d;
};

// Monday = 1, Saturday = 6 (getDay convention)
const MONDAY_10AM_COLOMBO = nextColomboSlot(1, 10, 0); // 10:00 AM Colombo
const MONDAY_8PM_COLOMBO = nextColomboSlot(1, 20, 0); // 8:00 PM Colombo (after hours)
const SATURDAY_10AM_COLOMBO = nextColomboSlot(6, 10, 0); // 10:00 AM Colombo Saturday (closed)

describe('BookingService', () => {
  beforeEach(() => {
    bookingService.resetToDefaults();
  });

  describe('computeAvailableSlots', () => {
    it('should return available slots during working hours', () => {
      const service = makeService({ durationMinutes: 30 });
      const staff = makeStaff();
      bookingService.saveService(service);
      bookingService.saveStaff(staff);

      const slots = bookingService.computeAvailableSlots(MONDAY_10AM_COLOMBO, 'staff_test', 30, 'test-tenant');

      const tenAM = slots.find((s) => s.displayTime.includes('10:00 AM'));
      expect(tenAM).toBeDefined();
      expect(tenAM?.isAvailable).toBe(true);
    });

    it('should return unavailable slots outside working hours', () => {
      const service = makeService({ durationMinutes: 30 });
      const staff = makeStaff();
      bookingService.saveService(service);
      bookingService.saveStaff(staff);

      const slots = bookingService.computeAvailableSlots(MONDAY_8PM_COLOMBO, 'staff_test', 30, 'test-tenant');

      // Slots are only generated within working hours.
      // 8 PM should not appear in the slot list at all.
      const eightPM = slots.find((s) => s.displayTime.includes('8:00 PM'));
      expect(eightPM).toBeUndefined();

      // All slots should be before 8 PM
      slots.forEach((s) => {
        expect(s.displayTime).not.toContain('8:00 PM');
        expect(s.displayTime).not.toContain('8:30 PM');
      });
    });

    it('should return unavailable slots on closed days', () => {
      const service = makeService({ durationMinutes: 30 });
      const staff = makeStaff();
      bookingService.saveService(service);
      bookingService.saveStaff(staff);

      const slots = bookingService.computeAvailableSlots(SATURDAY_10AM_COLOMBO, 'staff_test', 30, 'test-tenant');

      const tenAM = slots.find((s) => s.displayTime.includes('10:00 AM'));
      expect(tenAM).toBeDefined();
      expect(tenAM?.isAvailable).toBe(false);
      expect(tenAM?.lockReason).toBe('Salon / Stylist Closed');
    });

    it('should block slots during break intervals', () => {
      const service = makeService({ durationMinutes: 30 });
      const staff = makeStaff({
        breakIntervals: [{ start: '13:00', end: '14:00', label: 'Lunch' }],
      });
      bookingService.saveService(service);
      bookingService.saveStaff(staff);

      // 1:00 PM Colombo (Monday), within the lunch break 13:00-14:00
      const onePM = nextColomboSlot(1, 13, 0);
      const slots = bookingService.computeAvailableSlots(onePM, 'staff_test', 30, 'test-tenant');

      const onePMSlot = slots.find((s) => s.displayTime.includes('1:00 PM'));
      expect(onePMSlot).toBeDefined();
      expect(onePMSlot?.isAvailable).toBe(false);
      expect(onePMSlot?.lockReason).toBe('Stylist break');
    });

    it('should return empty array when no staff available', () => {
      const service = makeService({ durationMinutes: 30 });
      bookingService.saveService(service);

      const slots = bookingService.computeAvailableSlots(MONDAY_10AM_COLOMBO, 'nonexistent_staff', 30, 'test-tenant');

      expect(slots).toEqual([]);
    });
  });

  describe('bookAppointment', () => {
    it('should create a confirmed appointment without deposit', async () => {
      const service = makeService({ durationMinutes: 30, price: 1000 });
      const staff = makeStaff();
      bookingService.saveService(service);
      bookingService.saveStaff(staff);
      bookingService.saveTenant(makeTenant());

      const result = await bookingService.bookAppointment({
        tenantId: 'test-tenant',
        serviceId: 'srv_test',
        staffId: 'staff_test',
        startTimeIso: MONDAY_10AM_COLOMBO.toISOString(),
        customerName: 'John Doe',
        customerPhone: '+94 77 100 0001',
        channel: 'web',
        payDeposit: false,
      });

      expect(result.success).toBe(true);
      expect(result.appointmentId).toBeDefined();
      expect(result.referenceNumber).toBeDefined();
      expect(result.status).toBe('confirmed');
      expect(result.paymentStatus).toBe('paid');
    });

    it('should prevent double-booking the same slot', async () => {
      const service = makeService({ durationMinutes: 30 });
      const staff = makeStaff();
      bookingService.saveService(service);
      bookingService.saveStaff(staff);
      bookingService.saveTenant(makeTenant());

      const result1 = await bookingService.bookAppointment({
        tenantId: 'test-tenant',
        serviceId: 'srv_test',
        staffId: 'staff_test',
        startTimeIso: MONDAY_10AM_COLOMBO.toISOString(),
        customerName: 'Customer A',
        customerPhone: '+94 77 100 0002',
        channel: 'web',
        payDeposit: false,
      });

      // If first booking succeeded, second should fail
      if (result1.success) {
        const result2 = await bookingService.bookAppointment({
          tenantId: 'test-tenant',
          serviceId: 'srv_test',
          staffId: 'staff_test',
          startTimeIso: MONDAY_10AM_COLOMBO.toISOString(),
          customerName: 'Customer B',
          customerPhone: '+94 77 100 0003',
          channel: 'web',
          payDeposit: false,
        });

        expect(result2.success).toBe(false);
        expect(result2.error).toContain('reserved');
      } else {
        // If first booking failed, log why for debugging
        console.warn('First booking failed:', result1.error);
        expect(result1.success).toBe(true);
      }
    });

    it('should create a customer record from appointment', async () => {
      const service = makeService({ durationMinutes: 30, price: 1000 });
      const staff = makeStaff();
      bookingService.saveService(service);
      bookingService.saveStaff(staff);
      bookingService.saveTenant(makeTenant());

      await bookingService.bookAppointment({
        tenantId: 'test-tenant',
        serviceId: 'srv_test',
        staffId: 'staff_test',
        startTimeIso: MONDAY_10AM_COLOMBO.toISOString(),
        customerName: 'Jane Smith',
        customerPhone: '+94 77 100 0004',
        channel: 'web',
        payDeposit: false,
      });

      const customers = bookingService.getCustomers('test-tenant');
      expect(customers.length).toBe(1);
      expect(customers[0].name).toBe('Jane Smith');
      expect(customers[0].phone).toBe('+94 77 100 0004');
      expect(customers[0].totalVisits).toBe(1);
    });
  });

  describe('customer management', () => {
    it('should save and retrieve customers', () => {
      const customer: Customer = {
        id: 'cust_1',
        tenantId: 'test-tenant',
        name: 'Alice Wong',
        phone: '+94 77 999 9999',
        email: 'alice@example.com',
        totalVisits: 3,
        totalSpent: 5000,
        firstVisit: new Date().toISOString(),
        lastVisit: new Date().toISOString(),
        preferredStaffId: 'staff_test',
        preferredServices: ['srv_1'],
        tags: ['VIP'],
        source: 'web',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      bookingService.saveCustomer(customer);
      const retrieved = bookingService.getCustomerById('cust_1', 'test-tenant');
      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe('Alice Wong');
    });

    it('should find customer by phone', () => {
      const customer: Customer = {
        id: 'cust_2',
        tenantId: 'test-tenant',
        name: 'Bob Kumar',
        phone: '+94 77 888 8888',
        totalVisits: 1,
        totalSpent: 1000,
        firstVisit: new Date().toISOString(),
        lastVisit: new Date().toISOString(),
        preferredStaffId: undefined,
        preferredServices: [],
        tags: [],
        source: 'walk-in',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      bookingService.saveCustomer(customer);
      const found = bookingService.getCustomerByPhone('+94 77 888 8888', 'test-tenant');
      expect(found).toBeDefined();
      expect(found?.name).toBe('Bob Kumar');
    });

    it('should isolate customers by tenant', () => {
      const customerA: Customer = {
        id: 'cust_a',
        tenantId: 'tenant-a',
        name: 'Customer A',
        phone: '+94 77 111 1111',
        totalVisits: 1,
        totalSpent: 1000,
        firstVisit: new Date().toISOString(),
        lastVisit: new Date().toISOString(),
        preferredStaffId: undefined,
        preferredServices: [],
        tags: [],
        source: 'web',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const customerB: Customer = {
        id: 'cust_b',
        tenantId: 'tenant-b',
        name: 'Customer B',
        phone: '+94 77 222 2222',
        totalVisits: 1,
        totalSpent: 1000,
        firstVisit: new Date().toISOString(),
        lastVisit: new Date().toISOString(),
        preferredStaffId: undefined,
        preferredServices: [],
        tags: [],
        source: 'web',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      bookingService.saveCustomer(customerA);
      bookingService.saveCustomer(customerB);

      const tenantsA = bookingService.getCustomers('tenant-a');
      const tenantsB = bookingService.getCustomers('tenant-b');

      expect(tenantsA.length).toBe(1);
      expect(tenantsA[0].name).toBe('Customer A');
      expect(tenantsB.length).toBe(1);
      expect(tenantsB[0].name).toBe('Customer B');
    });
  });

  describe('safeMergeWithUpdatedAt', () => {
    it('should add new items', () => {
      const local: any[] = [];
      const remote = { id: '1', name: 'Remote', updatedAt: '2026-01-01T10:00:00Z' };
      const result = bookingService['safeMergeWithUpdatedAt'](local, remote);
      expect(result.length).toBe(1);
      expect(result[0].name).toBe('Remote');
    });

    it('should overwrite local when remote updatedAt is newer', () => {
      const local: any[] = [
        { id: '1', name: 'Local Old', updatedAt: '2026-01-01T09:00:00Z' },
      ];
      const remote = { id: '1', name: 'Remote New', updatedAt: '2026-01-01T10:00:00Z' };
      const result = bookingService['safeMergeWithUpdatedAt'](local, remote);
      expect(result[0].name).toBe('Remote New');
    });

    it('should NOT overwrite local when remote updatedAt is older', () => {
      const local: any[] = [
        { id: '1', name: 'Local New', updatedAt: '2026-01-01T11:00:00Z' },
      ];
      const remote = { id: '1', name: 'Remote Old', updatedAt: '2026-01-01T10:00:00Z' };
      const result = bookingService['safeMergeWithUpdatedAt'](local, remote);
      expect(result[0].name).toBe('Local New');
    });
  });

  describe('pagination', () => {
    beforeEach(() => {
      // Directly manipulate internal state for predictable pagination tests
      ;(bookingService as any).services = [];
      ;(bookingService as any).activeTenantId = 'test-tenant';

      // Add 5 test services
      const testServices = Array.from({ length: 5 }, (_, i) => makeService({
        id: `srv_pag_${i + 1}`,
        name: `Service ${i + 1}`,
        price: (i + 1) * 1000,
      }));
      ;(bookingService as any).services = testServices;

      // Create 5 staff members
      ;(bookingService as any).staff = Array.from({ length: 5 }, (_, i) => makeStaff({
        id: `staff_pag_${i}`,
        name: `Staff ${i + 1}`,
      }));

      // Create 5 customers
      ;(bookingService as any).customers = Array.from({ length: 5 }, (_, i) => ({
        id: `cust_pag_${i}`,
        tenantId: 'test-tenant',
        name: `Customer ${i + 1}`,
        phone: `+94 77 100 000${i + 1}`,
        totalVisits: i + 1,
        totalSpent: (i + 1) * 1000,
        firstVisit: new Date().toISOString(),
        lastVisit: new Date().toISOString(),
        preferredStaffId: undefined,
        preferredServices: [],
        tags: [],
        source: 'web',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
    });

    it('getServicesPaginated should return page 1 with pageSize 2', () => {
      const result = bookingService.getServicesPaginated('test-tenant', 1, 2);
      expect(result.data.length).toBe(2);
      expect(result.totalItems).toBe(5);
      expect(result.totalPages).toBe(3);
      expect(result.hasMore).toBe(true);
    });

    it('getServicesPaginated should return last page with remaining items', () => {
      const result = bookingService.getServicesPaginated('test-tenant', 3, 2);
      expect(result.data.length).toBe(1);
      expect(result.hasMore).toBe(false);
    });

    it('getServicesPaginated should return empty when page exceeds total', () => {
      const result = bookingService.getServicesPaginated('test-tenant', 5, 2);
      expect(result.data.length).toBe(0);
      expect(result.hasMore).toBe(false);
    });

    it('getStaffPaginated should paginate staff', () => {
      const result = bookingService.getStaffPaginated('test-tenant', 1, 3);
      expect(result.data.length).toBe(3);
      expect(result.totalItems).toBe(5);
      expect(result.totalPages).toBe(2);
      expect(result.hasMore).toBe(true);
    });

    it('getCustomersPaginated should paginate customers', () => {
      const result = bookingService.getCustomersPaginated('test-tenant', 1, 2);
      expect(result.data.length).toBe(2);
      expect(result.totalItems).toBe(5);
      expect(result.hasMore).toBe(true);
    });

    it('getCustomersPaginated with includeAllForSuperAdmin', () => {
      const result = bookingService.getCustomersPaginated('test-tenant', 1, 10, true);
      expect(result.data.length).toBe(5);
      expect(result.hasMore).toBe(false);
    });

    it('getPayoutsPaginated should paginate payouts', () => {
      ;(bookingService as any).payouts = [
        { id: 'p_1', tenantId: 'test-tenant', tenantName: 'Test', amount: 1000, status: 'processed', createdAt: new Date().toISOString() },
        { id: 'p_2', tenantId: 'test-tenant', tenantName: 'Test', amount: 2000, status: 'processed', createdAt: new Date().toISOString() },
      ];

      const result = bookingService.getPayoutsPaginated('test-tenant', 1, 1);
      expect(result.data.length).toBe(1);
      expect(result.totalItems).toBe(2);
      expect(result.hasMore).toBe(true);
    });
  });

  describe('service seeding for new tenants', () => {
    it('should auto-seed base services when a new tenant is created', () => {
      // Create a new tenant
      bookingService.saveTenant({
        id: 'new-salon',
        name: 'New Beauty Salon',
        slug: 'new-salon',
        ownerUid: 'owner_new_uid',
        depositRequired: true,
        depositAmount: 500,
        depositPaymentMethod: 'both',
        status: 'active',
        balanceOwed: 0,
        currency: 'LKR',
        timezone: 'Asia/Colombo',
        createdAt: new Date().toISOString(),
      } as any);

      // Verify services were auto-seeded for the new tenant
      const newTenantServices = bookingService.getAllServices('new-salon');
      expect(newTenantServices.length).toBeGreaterThan(0);

      // Verify all seeded services belong to the new tenant
      newTenantServices.forEach((svc) => {
        expect(svc.tenantId).toBe('new-salon');
        expect(svc.id.startsWith('srv_new-salon_')).toBe(true);
      });

      // Verify services have the same properties as base services
      const ladiesHaircut = newTenantServices.find((s) => s.name === 'Ladies Haircut');
      expect(ladiesHaircut).toBeDefined();
      expect(ladiesHaircut?.category).toBe('hair');
      expect(ladiesHaircut?.durationMinutes).toBe(45);
      expect(ladiesHaircut?.price).toBe(1000);
      expect(ladiesHaircut?.isActive).toBe(true);
    });

    it('should not duplicate services when updating existing tenant', () => {
      const initialCount = bookingService.getAllServices('salon-tharunya').length;

      bookingService.saveTenant({
        id: 'salon-tharunya',
        name: 'Salon Tharunya & Academy (Updated)',
        slug: 'salon-tharunya',
        ownerUid: 'owner_tharunya_uid',
        depositRequired: true,
        depositAmount: 500,
        depositPaymentMethod: 'both',
        status: 'active',
        balanceOwed: 5000,
        currency: 'LKR',
        timezone: 'Asia/Colombo',
        createdAt: new Date().toISOString(),
      } as any);

      const afterCount = bookingService.getAllServices('salon-tharunya').length;
      expect(afterCount).toBe(initialCount);
    });
  });
});
