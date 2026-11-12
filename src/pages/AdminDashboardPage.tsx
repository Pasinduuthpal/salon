import React, { useState, useEffect } from 'react';
import { 
  Appointment, 
  Service, 
  StaffMember, 
  SlotLock, 
  AppointmentStatus,
  ServiceCategory,
  Tenant,
  PlatformPayoutRecord,
  TimeSlot,
  BreakInterval
} from '../types';
import { bookingService } from '../services/bookingService';
import { isFirebaseConfigured } from '../firebase/config';
import { 
  Calendar, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Plus, 
  MessageCircle, 
  Phone, 
  ShieldCheck, 
  Users, 
  Scissors, 
  Lock, 
  Unlock, 
  DollarSign, 
  TrendingUp, 
  Bell, 
  RefreshCw, 
  Sliders, 
  Edit3, 
  Trash2, 
  Sparkles,
  ExternalLink,
  Store,
  CreditCard,
  Building,
  ArrowUpRight,
  Wallet,
  Receipt,
  CheckCircle,
  Landmark,
  X,
  ArrowRight,
  ArrowLeft,
  Sun,
  Sunset,
  Moon,
  User as UserIcon,
  Coffee
} from 'lucide-react';
import { format, isSameDay, addDays } from 'date-fns';

export const AdminDashboardPage: React.FC = () => {
  // Navigation tabs in Admin
  const [activeTab, setActiveTab] = useState<'agenda' | 'services' | 'staff' | 'payouts' | 'locks' | 'settings'>('agenda');

  // Tenant state
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [activeTenant, setActiveTenant] = useState<Tenant>(bookingService.getActiveTenant());

  // Salon Data
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [slotLocks, setSlotLocks] = useState<SlotLock[]>([]);
  const [payouts, setPayouts] = useState<PlatformPayoutRecord[]>([]);

  // Agenda Filter states
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [filterStaffId, setFilterStaffId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Deposit & Bank Settings state
  const [depositRequired, setDepositRequired] = useState<boolean>(activeTenant.depositRequired ?? true);
  const [depositAmount, setDepositAmount] = useState<number>(activeTenant.depositAmount ?? 500);
  const [depositPaymentMethod, setDepositPaymentMethod] = useState<'bank_transfer' | 'payhere' | 'both'>(activeTenant.depositPaymentMethod ?? 'both');
  const [bankName, setBankName] = useState(activeTenant.bankDetails?.bankName || 'Commercial Bank of Ceylon');
  const [accountNumber, setAccountNumber] = useState(activeTenant.bankDetails?.accountNumber || '800 1234 5678');
  const [accountHolderName, setAccountHolderName] = useState(activeTenant.bankDetails?.accountHolderName || activeTenant.name);
  const [branchName, setBranchName] = useState(activeTenant.bankDetails?.branchName || 'Minuwangoda Branch');
  const [bankInstructions, setBankInstructions] = useState(activeTenant.bankDetails?.instructions || 'Please transfer your advance deposit within 2 hours of booking. State your Booking Reference Number in remarks.');

  // Modal states
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [notificationToast, setNotificationToast] = useState<string | null>(null);

  // Load state & subscribe
  const loadData = () => {
    const allTenants = bookingService.getTenants();
    setTenants(allTenants);

    const currentT = bookingService.getActiveTenant();
    setActiveTenant(currentT);
    setDepositRequired(currentT.depositRequired ?? true);
    setDepositAmount(currentT.depositAmount ?? 500);
    setDepositPaymentMethod(currentT.depositPaymentMethod ?? 'both');
    setBankName(currentT.bankDetails?.bankName || 'Commercial Bank of Ceylon');
    setAccountNumber(currentT.bankDetails?.accountNumber || '800 1234 5678');
    setAccountHolderName(currentT.bankDetails?.accountHolderName || currentT.name);
    setBranchName(currentT.bankDetails?.branchName || 'Minuwangoda Branch');
    setBankInstructions(currentT.bankDetails?.instructions || 'Please transfer your advance deposit within 2 hours of booking. State your Booking Reference Number in remarks.');

    setAppointments(bookingService.getAppointments(currentT.id));
    setServices(bookingService.getAllServices(currentT.id));
    setStaff(bookingService.getAllStaff(currentT.id));
    setSlotLocks(bookingService.getSlotLocks(currentT.id));
    setPayouts(bookingService.getPayoutHistory(currentT.id));
  };

  useEffect(() => {
    loadData();
    const unsub = bookingService.subscribe(loadData);
    return () => unsub();
  }, []);

  const handleSwitchTenant = (tenantId: string) => {
    bookingService.setActiveTenant(tenantId);
    loadData();
    showToast(`Switched salon to ${bookingService.getTenantById(tenantId)?.name}`);
  };

  const showToast = (msg: string) => {
    setNotificationToast(msg);
    setTimeout(() => setNotificationToast(null), 3000);
  };

  const handleSaveDepositSettings = (e: React.FormEvent) => {
    e.preventDefault();
    bookingService.updateTenantPaymentSettings(activeTenant.id, {
      depositRequired,
      depositAmount: depositRequired ? depositAmount : 0,
      depositPaymentMethod,
      bankDetails: {
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        accountHolderName: accountHolderName.trim() || activeTenant.name,
        branchName: branchName.trim(),
        instructions: bankInstructions.trim(),
      }
    });
    showToast(`Deposit settings and bank account details updated for ${activeTenant.name}!`);
  };

  // KPI Calculations
  const todayAppts = appointments.filter((a) => isSameDay(new Date(a.startTime), new Date()));
  const todayConfirmed = todayAppts.filter((a) => a.status === 'confirmed' || a.status === 'rescheduled');
  const todayCompleted = todayAppts.filter((a) => a.status === 'completed');
  const todayRevenue = todayAppts
    .filter((a) => a.status !== 'cancelled')
    .reduce((acc, curr) => acc + (curr.servicePrice || curr.totalServicePrice || 0), 0);
  const todayAdvanceCollected = todayAppts
    .filter((a) => a.status !== 'cancelled' && (a.paymentStatus === 'paid' || a.advancePaymentStatus === 'paid'))
    .reduce((acc, curr) => acc + (curr.depositAmount || curr.advanceAmount || 0), 0);

  // Total collected deposits across all appointments
  const totalPlatformDeposits = appointments
    .filter((a) => a.paymentStatus === 'paid' || a.advancePaymentStatus === 'paid')
    .reduce((acc, curr) => acc + (curr.depositAmount || curr.advanceAmount || 0), 0);

  // Filtered Appointments for Agenda
  const agendaAppts = appointments.filter((appt) => {
    const apptDate = new Date(appt.startTime);
    const dateMatch = isSameDay(apptDate, selectedDate);
    const staffMatch = filterStaffId === 'all' || appt.staffId === filterStaffId;
    const statusMatch = filterStatus === 'all' || appt.status === filterStatus;
    return dateMatch && staffMatch && statusMatch;
  });

  // Handle status modifier
  const handleUpdateStatus = (id: string, status: AppointmentStatus) => {
    bookingService.updateAppointmentStatus(id, status);
    showToast(`Appointment status updated to ${status}.`);
  };

  // Handle advance status toggle
  const handleToggleAdvance = (id: string, currentStatus: 'paid' | 'pending' | 'failed' | 'refunded') => {
    const nextStatus = currentStatus === 'paid' ? 'pending' : 'paid';
    bookingService.updateAdvanceStatus(id, nextStatus as any);
    showToast(`Payment status changed to ${nextStatus.toUpperCase()}.`);
  };

  // Handle slot lock unlock
  const handleForceReleaseLock = async (apptId: string) => {
    await bookingService.cancelAppointment(apptId, 'Admin force released lock', activeTenant.id);
    showToast('Slot lock released and appointment marked cancelled.');
  };

  // Test Web Push / Alert trigger
  const handleTriggerTestPush = () => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(`✦ ${activeTenant.name} Alert`, {
        body: 'New booking confirmed with 500 LKR advance received via PayHere!',
        icon: '/favicon.ico',
      });
    } else if ('Notification' in window) {
      Notification.requestPermission().then((permission) => {
        if (permission === 'granted') {
          new Notification(`✦ ${activeTenant.name} Alert`, {
            body: 'FCM push notifications enabled successfully!',
            icon: '/favicon.ico',
          });
        }
      });
    }
    showToast('FCM push notification alert dispatched to salon owner device.');
  };

  return (
    <div className="min-h-[calc(100vh-80px)] py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 animate-fade-in">
      
      {/* Toast Notification */}
      {notificationToast && (
        <div className="fixed top-24 right-6 z-50 p-4 rounded-2xl bg-gold-500 text-salon-950 font-bold text-xs shadow-2xl shadow-gold-500/20 flex items-center gap-2 animate-slide-up border border-gold-400">
          <Sparkles className="w-4 h-4" />
          <span>{notificationToast}</span>
        </div>
      )}

      {/* Top Multi-Tenant Salon Selector & Switcher */}
      <div className="glass-panel rounded-2xl p-4 border border-gold-500/30 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-salon-950 via-salon-900 to-salon-950">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-gold-300">
            <Building className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-salon-400 font-semibold uppercase tracking-wider">Active Salon Tenant:</span>
              <span className="text-[11px] font-mono bg-salon-800 px-2 py-0.5 rounded text-gold-300 border border-salon-700">
                tenants/{activeTenant.id}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-100 font-serif">{activeTenant.name}</h2>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <label className="text-xs text-salon-400 font-semibold">Switch Tenant:</label>
          <select
            value={activeTenant.id}
            onChange={(e) => handleSwitchTenant(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-salon-900 border border-gold-500/40 text-xs text-gold-300 font-semibold focus:outline-none focus:border-gold-400"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.slug})
              </option>
            ))}
          </select>

          <a
            href={`/book/${activeTenant.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gold-500/15 text-gold-300 border border-gold-500/40 hover:bg-gold-500/25 text-xs font-semibold"
          >
            <span>Live Booking Page</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Top Banner & Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-salon-800 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-serif text-3xl font-bold text-slate-100">
              Salon Owner Dashboard
            </h1>
            <span className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Live Sync
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-salon-800 text-salon-300 border border-salon-700 font-mono">
              {isFirebaseConfigured ? 'Firebase Cloud' : 'Local Sandbox Mode'}
            </span>
          </div>
          <p className="text-xs text-salon-400 mt-1">
            Real-time schedule synchronization, PayHere upfront 500 LKR deposit ledger, and automated WhatsApp concierge.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleTriggerTestPush}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-salon-900 hover:bg-salon-800 text-gold-300 border border-gold-500/30 text-xs font-semibold transition-colors"
          >
            <Bell className="w-3.5 h-3.5 text-gold-400" />
            <span>Test Push Alert</span>
          </button>

          <button
            onClick={() => setShowWalkInModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl gold-gradient-button text-salon-950 text-xs font-bold shadow-md transition-transform active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>New Walk-in Booking</span>
          </button>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-5 border border-salon-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-salon-400 uppercase tracking-wider font-semibold">
              Today's Bookings
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-serif text-3xl font-bold text-slate-100">{todayAppts.length}</span>
              <span className="text-xs text-emerald-400 font-semibold">{todayConfirmed.length} active</span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-gold-300">
            <Calendar className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-salon-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-salon-400 uppercase tracking-wider font-semibold">
              Today's Deposits Collected
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-serif text-2xl sm:text-3xl font-bold text-emerald-400">
                LKR {todayAdvanceCollected.toLocaleString()}
              </span>
              <span className="text-xs text-salon-500">PayHere</span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-salon-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-salon-400 uppercase tracking-wider font-semibold">
              Platform Balance Owed
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-serif text-2xl sm:text-3xl font-bold gold-gradient-text">
                LKR {(activeTenant.balanceOwed || 0).toLocaleString()}
              </span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-gold-400">
            <Wallet className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-salon-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-salon-400 uppercase tracking-wider font-semibold">
              Active Slot Locks
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-serif text-3xl font-bold text-gold-300">{slotLocks.length}</span>
              <span className="text-xs text-emerald-400 font-semibold">0 collisions</span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-salon-800 border border-salon-700 flex items-center justify-center text-gold-400">
            <Lock className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-salon-800 overflow-x-auto pb-2 scrollbar-none">
        {[
          { key: 'agenda', label: 'Schedule Agenda', icon: Calendar },
          { key: 'payouts', label: 'Platform Earnings & Ledger', icon: Receipt },
          { key: 'services', label: 'Services Catalog', icon: Scissors },
          { key: 'staff', label: 'Stylists & Hours', icon: Users },
          { key: 'locks', label: 'Slot Locks & Concurrency', icon: Lock },
          { key: 'settings', label: 'Deposit & WhatsApp Config', icon: Sliders },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-gold-500 text-salon-950 shadow-glow-gold'
                  : 'text-salon-400 hover:text-slate-200 hover:bg-salon-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: AGENDA VIEW */}
      {activeTab === 'agenda' && (
        <div className="space-y-6">
          {/* Agenda Filter Controls */}
          <div className="glass-panel rounded-2xl p-4 border border-salon-800 flex flex-wrap items-center justify-between gap-4">
            
            {/* Date Pickers */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedDate(new Date())}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  isSameDay(selectedDate, new Date())
                    ? 'bg-gold-500/20 text-gold-300 border-gold-500/50'
                    : 'bg-salon-900 text-salon-400 border-salon-800 hover:text-white'
                }`}
              >
                Today
              </button>

              <input
                type="date"
                value={format(selectedDate, 'yyyy-MM-dd')}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedDate(new Date(e.target.value + 'T00:00:00'));
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-salon-900 border border-salon-700 text-xs text-slate-100 focus:outline-none focus:border-gold-400"
              />
            </div>

            {/* Filter Dropdowns */}
            <div className="flex items-center gap-3">
              <select
                value={filterStaffId}
                onChange={(e) => setFilterStaffId(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-salon-900 border border-salon-700 text-xs text-slate-200 focus:outline-none focus:border-gold-400"
              >
                <option value="all">All Specialists</option>
                {staff.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-salon-900 border border-salon-700 text-xs text-slate-200 focus:outline-none focus:border-gold-400"
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="rescheduled">Rescheduled</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {/* Appointments Agenda Timeline List */}
          {agendaAppts.length === 0 ? (
            <div className="glass-panel rounded-2xl p-12 text-center border border-salon-800 space-y-3">
              <Calendar className="w-8 h-8 text-salon-600 mx-auto" />
              <h3 className="font-serif text-lg font-bold text-slate-200">No Appointments Scheduled</h3>
              <p className="text-xs text-salon-400 max-w-sm mx-auto">
                There are no client appointments matching the filters for {format(selectedDate, 'MMMM d, yyyy')}.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {agendaAppts.map((appt) => {
                const startTime = new Date(appt.startTime);
                const isPaid = appt.paymentStatus === 'paid' || appt.advancePaymentStatus === 'paid';
                const totalServicePrice = appt.totalServicePrice || appt.servicePrice || 0;
                const depositCollected = (isPaid ? (appt.depositAmount ?? appt.advanceAmount ?? 0) : 0);
                const balanceDueAtCounter = appt.remainingBalance !== undefined 
                  ? appt.remainingBalance 
                  : Math.max(0, totalServicePrice - (isPaid ? (appt.depositAmount || appt.advanceAmount || 0) : 0));

                const whatsAppLink = bookingService.buildWhatsAppChatLink(appt.customerPhone, {
                  customerName: appt.customerName,
                  serviceName: appt.serviceName,
                  staffName: appt.staffName,
                  startTimeIso: appt.startTime,
                  confirmationId: appt.id,
                  servicePrice: totalServicePrice,
                  depositAmount: appt.depositAmount || appt.advanceAmount || 0,
                  remainingBalance: balanceDueAtCounter,
                  transactionId: appt.payherePaymentId || appt.advanceTransactionId,
                  tenantName: activeTenant.name,
                });

                return (
                  <div
                    key={appt.id}
                    className="glass-panel rounded-2xl p-5 border border-salon-800 hover:border-gold-500/40 transition-all space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      
                      {/* Left: Time & Client */}
                      <div className="flex items-start gap-4">
                        <div className="px-3.5 py-2 rounded-xl bg-salon-900 border border-gold-500/20 text-center shrink-0">
                          <span className="text-sm font-bold text-gold-300 font-serif block">
                            {format(startTime, 'hh:mm a')}
                          </span>
                          <span className="text-[10px] text-salon-400">
                            {appt.durationMinutes} min
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-serif text-base font-bold text-slate-100">
                              {appt.customerName}
                            </h3>
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                                appt.status === 'confirmed'
                                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                  : appt.status === 'completed'
                                  ? 'bg-blue-500/15 text-blue-400 border-blue-500/30'
                                  : appt.status === 'rescheduled'
                                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                                  : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                              }`}
                            >
                              {appt.status}
                            </span>
                            <span className="text-[10px] text-salon-500 uppercase font-mono">
                              via {appt.bookingChannel}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-salon-900 border border-gold-500/30 text-gold-300 font-mono text-[10px] font-bold">
                              #{appt.referenceNumber || appt.id}
                            </span>
                          </div>

                          <p className="text-xs text-gold-300/90 font-medium">
                            {appt.serviceName} • <span className="text-salon-400">with {appt.staffName}</span>
                          </p>

                          {/* 1. Total Service Price | 2. Advance Deposit Collected | 3. Balance to Collect at Counter */}
                          <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
                            <span className="px-2.5 py-1 rounded-lg bg-salon-900 border border-salon-750 text-salon-300 font-medium">
                              Total Price: <strong className="text-slate-100">LKR {totalServicePrice.toLocaleString()}</strong>
                            </span>

                            <button
                              onClick={() => handleToggleAdvance(appt.id, appt.paymentStatus || appt.advancePaymentStatus || 'paid')}
                              className={`px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1.5 transition-colors ${
                                isPaid
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                              }`}
                              title="Click to toggle deposit payment status"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>
                                Deposit: <strong>LKR {appt.depositAmount || appt.advanceAmount || 0}</strong> ({
                                  isPaid
                                    ? (appt.advancePaymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Online Paid')
                                    : (appt.advancePaymentMethod === 'bank_transfer' ? 'Pending Bank Slip' : 'Pending')
                                })
                              </span>
                            </button>

                            <span className="px-2.5 py-1 rounded-lg bg-gold-500/10 border border-gold-500/30 text-gold-300 font-medium">
                              Balance at Counter: <strong className="text-white">LKR {balanceDueAtCounter.toLocaleString()}</strong>
                            </span>

                            {(appt.payherePaymentId || appt.advanceTransactionId) && (
                              <span className="text-[10px] font-mono text-salon-500">
                                Ref: {appt.payherePaymentId || appt.advanceTransactionId}
                              </span>
                            )}
                          </div>

                          {appt.notes && (
                            <p className="text-[11px] text-salon-400 mt-1 italic">
                              "{appt.notes}"
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Right: Actions */}
                      <div className="flex items-center gap-2">
                        <a
                          href={whatsAppLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 transition-colors"
                          title="Chat with Customer on WhatsApp"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>

                        <a
                          href={`tel:${appt.customerPhone}`}
                          className="p-2 rounded-xl bg-salon-800 hover:bg-salon-750 text-salon-300 border border-salon-700 transition-colors"
                          title="Call Customer"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      </div>

                    </div>

                    {/* Quick Modifier Action Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-salon-800/80 text-xs">
                      <span className="text-[10px] font-mono text-salon-500">
                        Hold Ref: {appt.payhereOrderId || appt.lockDocumentId || appt.id}
                      </span>

                      <div className="flex items-center gap-2">
                        {appt.status !== 'completed' && appt.status !== 'cancelled' && (
                          <button
                            onClick={() => handleUpdateStatus(appt.id, 'completed')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/30 font-semibold"
                          >
                            Mark Completed
                          </button>
                        )}

                        {appt.status !== 'cancelled' && (
                          <button
                            onClick={() => handleForceReleaseLock(appt.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/30 font-semibold"
                          >
                            Cancel & Release Slot
                          </button>
                        )}

                        <button
                          onClick={() => bookingService.downloadCalendarIcs(appt)}
                          className="px-2.5 py-1 rounded-lg bg-salon-800 text-salon-300 hover:text-white border border-salon-700"
                        >
                          Export .ics
                        </button>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PLATFORM EARNINGS / PAYOUTS LEDGER */}
      {activeTab === 'payouts' && (
        <div className="space-y-6">
          {/* Main Earnings & Balance Ledger Card */}
          <div className="glass-panel rounded-2xl p-6 border border-gold-500/30 space-y-4 bg-gradient-to-br from-salon-900 via-salon-950 to-salon-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-salon-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-gold-300">
                  <Wallet className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-bold text-slate-100">
                    Platform Earnings & Payout Ledger
                  </h2>
                  <p className="text-xs text-salon-400">
                    Tracks collected PayHere customer deposits credited to {activeTenant.name}, subscription offsets, and bi-weekly bank disbursements.
                  </p>
                </div>
              </div>

              <div className="text-right">
                <span className="text-xs text-salon-400 uppercase tracking-wider block font-semibold">
                  Accumulated Payout Balance Owed:
                </span>
                <span className="font-serif text-3xl font-bold gold-gradient-text">
                  LKR {(activeTenant.balanceOwed || 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-salon-950 border border-salon-800 space-y-1">
                <span className="text-xs text-salon-400 font-semibold">Total Deposits Processed</span>
                <div className="font-serif text-2xl font-bold text-emerald-400">
                  LKR {totalPlatformDeposits.toLocaleString()}
                </div>
                <p className="text-[11px] text-salon-500">Collected online via PayHere Sri Lanka</p>
              </div>

              <div className="p-4 rounded-xl bg-salon-950 border border-salon-800 space-y-1">
                <span className="text-xs text-salon-400 font-semibold">Payout Schedule</span>
                <div className="font-serif text-base font-bold text-slate-200">
                  Bi-Weekly (1st & 15th)
                </div>
                <p className="text-[11px] text-salon-500">Direct Bank Transfer (SLIPS/CEFT)</p>
              </div>

              <div className="p-4 rounded-xl bg-salon-950 border border-salon-800 space-y-1">
                <span className="text-xs text-salon-400 font-semibold">Settlement Bank Account</span>
                <div className="font-serif text-sm font-bold text-gold-300">
                  Commercial Bank • Acct #8849201140
                </div>
                <p className="text-[11px] text-salon-500">Beneficiary: {activeTenant.name}</p>
              </div>
            </div>
          </div>

          {/* Payout Disbursements History Table */}
          <div className="glass-panel rounded-2xl p-5 border border-salon-800 space-y-4">
            <h3 className="font-serif text-base font-bold text-slate-100 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-gold-400" />
              <span>Disbursement & Remittance History</span>
            </h3>

            {payouts.length === 0 ? (
              <div className="p-8 text-center text-salon-400 text-xs">
                No past payout records found for this salon tenant.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-salon-800 text-salon-400 uppercase tracking-wider">
                      <th className="py-2.5 px-3">Payout ID</th>
                      <th className="py-2.5 px-3">Date Disbursed</th>
                      <th className="py-2.5 px-3">Note / Memo</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Amount (LKR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-salon-850">
                    {payouts.map((p) => (
                      <tr key={p.id} className="hover:bg-salon-900/50">
                        <td className="py-3 px-3 font-mono text-gold-300">{p.id}</td>
                        <td className="py-3 px-3 text-slate-300">
                          {p.processedAt ? format(new Date(p.processedAt), 'MMM d, yyyy') : 'Pending'}
                        </td>
                        <td className="py-3 px-3 text-salon-300">{p.note}</td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                            {p.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-serif font-bold text-slate-100">
                          LKR {p.amount.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SERVICES CATALOG */}
      {activeTab === 'services' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-slate-100">
              Active Salon Services & Offerings ({services.length})
            </h2>
            <button
              onClick={() => {
                setEditingService({
                  id: `srv_${Date.now()}`,
                  name: '',
                  category: 'hair',
                  durationMinutes: 45,
                  price: 2500,
                  description: '',
                  isActive: true,
                  tenantId: activeTenant.id,
                });
                setShowServiceModal(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Service</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {services.map((srv) => (
              <div
                key={srv.id}
                className="glass-panel rounded-2xl p-5 border border-salon-800 space-y-3 relative group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-base font-bold text-slate-100">{srv.name}</h3>
                    <span className="text-[10px] uppercase font-bold text-gold-400 tracking-wider">
                      {srv.category} • {srv.durationMinutes} mins
                    </span>
                  </div>
                  <span className="font-serif text-lg font-bold gold-gradient-text">
                    LKR {srv.price.toLocaleString()}
                  </span>
                </div>

                <p className="text-xs text-salon-400 line-clamp-2">
                  {srv.description}
                </p>

                <div className="flex items-center justify-between pt-3 border-t border-salon-800 text-xs">
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      srv.isActive
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-rose-500/15 text-rose-400'
                    }`}
                  >
                    {srv.isActive ? 'Active' : 'Disabled'}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setEditingService(srv);
                        setShowServiceModal(true);
                      }}
                      className="p-1.5 rounded-lg bg-salon-800 hover:bg-salon-700 text-slate-300"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        bookingService.deleteService(srv.id);
                        showToast(`Deleted service ${srv.name}`);
                      }}
                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: STAFF & HOURS */}
      {activeTab === 'staff' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-slate-100">
              Specialists & Working Shifts ({staff.length})
            </h2>
            <button
              onClick={() => {
                setEditingStaff({
                  id: `staff_${Date.now()}`,
                  tenantId: activeTenant.id,
                  name: '',
                  title: '',
                  gender: 'female',
                  avatarUrl: '',
                  specialties: [],
                  rating: 5.0,
                  reviewCount: 0,
                  bio: '',
                  workingHours: {
                    monday: { isOpen: true, startHour: 9, endHour: 19 },
                    tuesday: { isOpen: true, startHour: 9, endHour: 19 },
                    wednesday: { isOpen: true, startHour: 9, endHour: 19 },
                    thursday: { isOpen: true, startHour: 9, endHour: 19 },
                    friday: { isOpen: true, startHour: 9, endHour: 19 },
                    saturday: { isOpen: true, startHour: 9, endHour: 18 },
                    sunday: { isOpen: false, startHour: 9, endHour: 18 },
                  },
                  breakIntervals: [{ start: '13:00', end: '14:00', label: 'Lunch Break' }],
                  isActive: true,
                });
                setShowStaffModal(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Specialist</span>
            </button>
          </div>

          {staff.length === 0 ? (
            <div className="glass-panel rounded-2xl p-12 text-center border border-salon-800 space-y-3">
              <Users className="w-8 h-8 text-salon-600 mx-auto" />
              <h3 className="font-serif text-lg font-bold text-slate-200">No Specialists Added Yet</h3>
              <p className="text-xs text-salon-400 max-w-sm mx-auto">
                Click "Add Specialist" to create your first stylist profile with working hours and break schedules.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {staff.map((st) => (
                <div
                  key={st.id}
                  className="glass-panel rounded-2xl p-5 border border-salon-800 space-y-4 hover:border-gold-500/40 transition-all"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <img
                        src={st.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'}
                        alt={st.name}
                        className="w-12 h-12 rounded-full object-cover border border-gold-500/30 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-serif text-base font-bold text-slate-100 truncate">{st.name}</h3>
                          {st.gender && (
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                              st.gender === 'female' 
                                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30' 
                                : 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                            }`}>
                              {st.gender === 'female' ? 'Female' : 'Male'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gold-400 truncate">{st.title}</p>
                        <p className="text-[11px] text-salon-400 mt-0.5">★ {st.rating} ({st.reviewCount} reviews)</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => {
                          setEditingStaff({ ...st });
                          setShowStaffModal(true);
                        }}
                        className="p-1.5 rounded-lg bg-salon-800 hover:bg-salon-700 text-slate-300 transition-colors"
                        title="Edit Specialist"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Delete ${st.name}? This will also remove their schedule and any future bookings.`)) {
                            bookingService.deleteStaff(st.id);
                            showToast(`Deleted specialist ${st.name}`);
                          }
                        }}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                        title="Delete Specialist"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-salon-900/60 border border-salon-800/80 text-xs space-y-2">
                    <div className="grid grid-cols-2 gap-2 text-salon-300">
                      <span>Mon - Fri:</span>
                      <span className="font-semibold text-slate-100 text-right">
                        {st.workingHours.monday.isOpen 
                          ? `${st.workingHours.monday.startHour}:00 - ${st.workingHours.monday.endHour}:00`
                          : 'Closed'}
                      </span>
                      <span>Saturday:</span>
                      <span className="font-semibold text-slate-100 text-right">
                        {st.workingHours.saturday.isOpen 
                          ? `${st.workingHours.saturday.startHour}:00 - ${st.workingHours.saturday.endHour}:00`
                          : 'Closed'}
                      </span>
                      <span>Sunday:</span>
                      <span className="font-semibold text-slate-100 text-right">
                        {st.workingHours.sunday.isOpen 
                          ? `${st.workingHours.sunday.startHour}:00 - ${st.workingHours.sunday.endHour}:00`
                          : 'Closed'}
                      </span>
                    </div>
                    
                    {st.breakIntervals.length > 0 && (
                      <div className="border-t border-salon-800 pt-2 space-y-1">
                        <div className="flex items-center gap-2 text-amber-400 font-semibold text-xs">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Break Intervals:</span>
                        </div>
                        {st.breakIntervals.map((br, idx) => (
                          <div key={idx} className="pl-6 flex items-center gap-2 text-salon-300">
                            <span className="font-mono text-amber-300">{br.start} - {br.end}</span>
                            <span className="text-[10px] text-salon-500">({br.label || 'Break'})</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {st.specialties.map((spec, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-md bg-salon-800 text-salon-300 text-[10px]"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: SLOT LOCKS & CONCURRENCY */}
      {activeTab === 'locks' && (
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-6 border border-salon-800 space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-gold-400" />
              <h2 className="font-serif text-xl font-bold text-slate-100">
                Deterministic Slot Locks Engine (Multi-Tenant Isolated)
              </h2>
            </div>
            <p className="text-xs text-salon-300 leading-relaxed">
              Every appointment reservation derives a deterministic temporal key formatted as{' '}
              <code className="px-2 py-0.5 rounded bg-salon-900 border border-salon-700 text-gold-300 font-mono">
                tenants/{activeTenant.id}/slot_locks/lock_[staffId]_[YYYY-MM-DD-HH-mm]
              </code>
              . Transactions verify non-existence before writing, ensuring 100% collision-free scheduling across concurrent web bookings, WhatsApp interactions, and walk-ins. Holds expire in 15 minutes if PayHere payment is not completed.
            </p>
          </div>

          <div className="glass-panel rounded-2xl p-5 border border-salon-800 space-y-4">
            <div className="flex items-center justify-between border-b border-salon-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100">
                Active Slot Locks for {activeTenant.name} ({slotLocks.length})
              </h3>
              <button
                onClick={() => bookingService.resetToDefaults()}
                className="px-3 py-1.5 rounded-xl bg-salon-800 hover:bg-salon-700 text-xs text-slate-300 flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset Demo State</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-salon-800 text-salon-400 uppercase tracking-wider">
                    <th className="py-2.5 px-3">Lock Document Key</th>
                    <th className="py-2.5 px-3">Stylist ID</th>
                    <th className="py-2.5 px-3">Slot Timestamp</th>
                    <th className="py-2.5 px-3">Appointment Ref</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-salon-850">
                  {slotLocks.map((lock) => (
                    <tr key={lock.id} className="hover:bg-salon-900/50">
                      <td className="py-3 px-3 font-mono text-gold-300">{lock.id}</td>
                      <td className="py-3 px-3 text-slate-300">{lock.staffId}</td>
                      <td className="py-3 px-3 text-slate-300">
                        {format(new Date(lock.slotTimestamp), 'MMM d, hh:mm a')}
                      </td>
                      <td className="py-3 px-3 font-mono text-salon-400">{lock.appointmentId}</td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => handleForceReleaseLock(lock.appointmentId)}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px] font-semibold"
                        >
                          Release Lock
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: SETTINGS & DEPOSIT CONFIGURATION */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          {/* Deposit Policy & Bank Details Card */}
          <div className="glass-panel rounded-2xl p-6 border border-gold-500/30 space-y-5">
            <div className="flex items-center justify-between pb-2 border-b border-salon-800">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-gold-400" />
                <h2 className="font-serif text-xl font-bold text-slate-100">
                  Deposit Policy & Bank Transfer Settings
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-gold-400 font-mono">
                {activeTenant.name}
              </span>
            </div>

            <p className="text-xs text-salon-300">
              Configure whether client bookings for <strong>{activeTenant.name}</strong> require an advance deposit, and define your salon bank account details for direct client transfers.
            </p>

            <form onSubmit={handleSaveDepositSettings} className="space-y-4 pt-1">
              
              {/* Deposit Toggle */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-salon-900 border border-salon-800">
                <div>
                  <span className="text-sm font-bold text-slate-100 block">Require Upfront Advance Deposit</span>
                  <span className="text-xs text-salon-400">
                    When enabled, clients must deposit an advance fee (via Bank Transfer or Card) to guarantee their booking.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={depositRequired}
                  onChange={(e) => setDepositRequired(e.target.checked)}
                  className="w-5 h-5 accent-gold-500 rounded cursor-pointer"
                />
              </div>

              {depositRequired && (
                <>
                  <div className="p-4 rounded-xl bg-salon-900 border border-salon-800 space-y-2">
                    <label className="text-xs font-semibold text-salon-300 block">
                      Advance Deposit Amount (LKR)
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="number"
                        min="100"
                        step="50"
                        value={depositAmount}
                        onChange={(e) => setDepositAmount(Number(e.target.value))}
                        className="w-48 px-3.5 py-2 rounded-xl bg-salon-950 border border-salon-700 text-gold-300 font-bold text-sm focus:outline-none focus:border-gold-400"
                      />
                      <span className="text-xs text-salon-400">LKR (Sri Lankan Rupees)</span>
                    </div>
                  </div>

                  {/* Salon Bank Account Details */}
                  <div className="p-5 rounded-2xl bg-salon-900/90 border border-gold-500/25 space-y-4">
                    <div className="flex items-center gap-2 text-gold-300 font-bold text-xs uppercase tracking-wider">
                      <Landmark className="w-4 h-4" />
                      <span>Salon Bank Account Details (Displayed to Clients)</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-salon-300 font-medium mb-1">Bank Name</label>
                        <input
                          type="text"
                          required={depositRequired}
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                          placeholder="e.g. Commercial Bank of Ceylon / Sampath Bank"
                          className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs focus:outline-none focus:border-gold-400"
                        />
                      </div>

                      <div>
                        <label className="block text-salon-300 font-medium mb-1">Account Number</label>
                        <input
                          type="text"
                          required={depositRequired}
                          value={accountNumber}
                          onChange={(e) => setAccountNumber(e.target.value)}
                          placeholder="e.g. 800 1234 5678"
                          className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-gold-300 font-mono font-bold text-xs focus:outline-none focus:border-gold-400"
                        />
                      </div>

                      <div>
                        <label className="block text-salon-300 font-medium mb-1">Account Holder Name</label>
                        <input
                          type="text"
                          required={depositRequired}
                          value={accountHolderName}
                          onChange={(e) => setAccountHolderName(e.target.value)}
                          placeholder="e.g. Salon Tharunya & Academy"
                          className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs focus:outline-none focus:border-gold-400"
                        />
                      </div>

                      <div>
                        <label className="block text-salon-300 font-medium mb-1">Branch Name</label>
                        <input
                          type="text"
                          value={branchName}
                          onChange={(e) => setBranchName(e.target.value)}
                          placeholder="e.g. Minuwangoda Branch"
                          className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs focus:outline-none focus:border-gold-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-salon-300 font-medium mb-1 text-xs">
                        Bank Transfer Instructions for Clients
                      </label>
                      <textarea
                        rows={2}
                        value={bankInstructions}
                        onChange={(e) => setBankInstructions(e.target.value)}
                        placeholder="e.g. Please transfer the deposit within 2 hours. Mention your Booking Reference Number in the deposit slip remarks and share via WhatsApp."
                        className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs focus:outline-none focus:border-gold-400 resize-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-md"
              >
                Save Payment & Bank Settings
              </button>
            </form>
          </div>

          {/* Meta WhatsApp Cloud API Settings */}
          <div className="glass-panel rounded-2xl p-6 border border-salon-800 space-y-4">
            <h2 className="font-serif text-xl font-bold text-slate-100 flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-emerald-400" />
              <span>Meta WhatsApp Cloud API & Webhook Configuration</span>
            </h2>
            <p className="text-xs text-salon-300 leading-relaxed">
              Meta incoming messages trigger the <code className="text-gold-300">whatsappWebhook</code> Cloud Function. Customer messages are validated and reserved against the same atomic slot locks database.
            </p>

            <div className="space-y-3 text-xs pt-2">
              <div className="p-3.5 rounded-xl bg-salon-900 border border-salon-800 flex items-center justify-between">
                <div>
                  <span className="text-salon-400 block font-semibold">PayHere Webhook Endpoint URL (notify_url):</span>
                  <code className="text-emerald-400 font-mono text-xs">
                    https://us-central1-salon-booking-system.cloudfunctions.net/payhereNotifyWebhook
                  </code>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                  MD5 Signature Verified
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-salon-900 border border-salon-800 flex items-center justify-between">
                <div>
                  <span className="text-salon-400 block font-semibold">WhatsApp Cloud API Webhook:</span>
                  <code className="text-gold-300 font-mono text-xs">
                    https://us-central1-salon-booking-system.cloudfunctions.net/whatsappWebhook
                  </code>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-salon-800 text-salon-300 text-[10px]">
                  Configured
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WALK-IN QUICK BOOKING MODAL */}
      {showWalkInModal && (
        <WalkInBookingModal
          tenant={activeTenant}
          services={services.filter((s) => s.isActive)}
          staff={staff.filter((s) => s.isActive)}
          onClose={() => setShowWalkInModal(false)}
          onSuccess={() => {
            setShowWalkInModal(false);
            showToast('Walk-in booking created and locked successfully!');
          }}
        />
      )}

      {/* EDIT SERVICE MODAL */}
      {showServiceModal && editingService && (
        <ServiceEditModal
          service={editingService}
          onClose={() => {
            setShowServiceModal(false);
            setEditingService(null);
          }}
          onSave={(updated) => {
            bookingService.saveService(updated);
            setShowServiceModal(false);
            setEditingService(null);
            showToast(`Saved service ${updated.name}`);
          }}
        />
      )}

    </div>
  );
};

// Subcomponent: Walk-in Quick Booking Modal
const WalkInBookingModal: React.FC<{
  tenant: Tenant;
  services: Service[];
  staff: StaffMember[];
  onClose: () => void;
  onSuccess: () => void;
}> = ({ tenant, services, staff, onClose, onSuccess }) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [serviceId, setServiceId] = useState(services[0]?.id || '');
  const [staffId, setStaffId] = useState(staff[0]?.id || '');
  const [timeIso, setTimeIso] = useState(new Date().toISOString());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedService = services.find((s) => s.id === serviceId);
  const totalServicePrice = selectedService?.price || 2500;
  const depositAmount = tenant.depositAmount ?? 500;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const res = await bookingService.bookAppointment({
      serviceId,
      staffId,
      startTimeIso: timeIso,
      customerName,
      customerPhone,
      channel: 'walk-in',
      tenantId: tenant.id,
      depositAmount: tenant.depositRequired ? depositAmount : 0,
      advanceAmount: tenant.depositRequired ? depositAmount : 0,
      totalServicePrice,
      paymentStatus: 'paid',
      advancePaymentStatus: 'paid',
      advancePaymentMethod: 'cash',
      remainingBalance: Math.max(0, totalServicePrice - (tenant.depositRequired ? depositAmount : 0)),
      notes: `Reception walk-in appointment (${tenant.depositRequired ? `LKR ${depositAmount} advance recorded` : 'Direct counter booking'})`,
    });

    setIsSubmitting(false);
    if (res.success) {
      onSuccess();
    } else {
      setError(res.error || 'Failed to book walk-in slot.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-salon-950/80 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-lg rounded-2xl p-6 bg-salon-900 border border-gold-500/30 text-slate-100 shadow-2xl space-y-4">
        <h3 className="font-serif text-xl font-bold gold-gradient-text">
          Create Walk-in / Reception Booking ({tenant.name})
        </h3>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block text-salon-300 font-semibold mb-1">Customer Name</label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Kasun Silva"
              className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
            />
          </div>

          <div>
            <label className="block text-salon-300 font-semibold mb-1">Phone Number</label>
            <input
              type="tel"
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+94 77 123 4567"
              className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-salon-300 font-semibold mb-1">Service Offering</label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (LKR {s.price.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-salon-300 font-semibold mb-1">Specialist</label>
              <select
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
              >
                {staff.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-salon-950 border border-gold-500/20 text-[11px] flex justify-between items-center text-salon-300">
            <span>
              Advance Deposit: <strong className="text-emerald-400">{tenant.depositRequired ? `LKR ${depositAmount}` : 'None (Pay at Counter)'}</strong>
            </span>
            <span>Recorded as: <strong>Reception Walk-in</strong></span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-salon-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-salon-800 text-salon-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl gold-gradient-button text-salon-950 font-bold"
            >
              {isSubmitting ? 'Locking Slot...' : 'Commit Reservation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Subcomponent: Service Edit Modal
const ServiceEditModal: React.FC<{
  service: Service;
  onClose: () => void;
  onSave: (service: Service) => void;
}> = ({ service, onClose, onSave }) => {
  const [form, setForm] = useState<Service>({ ...service });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-salon-950/80 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-lg rounded-2xl p-6 bg-salon-900 border border-gold-500/30 text-slate-100 shadow-2xl space-y-4">
        <h3 className="font-serif text-xl font-bold gold-gradient-text">
          {service.name ? 'Edit Service Offering' : 'Add New Service'}
        </h3>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-salon-300 font-semibold mb-1">Service Title</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-salon-300 font-semibold mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ServiceCategory })}
                className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100"
              >
                <option value="bridal">Bridal & Weddings</option>
                <option value="hair">Hair</option>
                <option value="grooming">Grooming</option>
                <option value="color">Color</option>
                <option value="facial">Facial</option>
                <option value="spa">Spa</option>
                <option value="packages">Packages</option>
              </select>
            </div>

            <div>
              <label className="block text-salon-300 font-semibold mb-1">Duration (min)</label>
              <input
                type="number"
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100"
              />
            </div>

            <div>
              <label className="block text-salon-300 font-semibold mb-1">Price (LKR)</label>
              <input
                type="number"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-salon-300 font-semibold mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 resize-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-salon-800">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-salon-800 text-salon-300 hover:text-white"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(form)}
            className="px-4 py-2 rounded-xl gold-gradient-button text-salon-950 font-bold"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};

// Subcomponent: Staff Edit Modal
const StaffEditModal: React.FC<{
  staff: StaffMember;
  activeTenant: Tenant;
  onClose: () => void;
  onSave: (staff: StaffMember) => void;
}> = ({ staff, activeTenant, onClose, onSave }) => {
  const [form, setForm] = useState<StaffMember>({ ...staff });
  const [breakIntervals, setBreakIntervals] = useState<BreakInterval[]>(staff.breakIntervals || [{ start: '13:00', end: '14:00', label: 'Lunch Break' }]);

  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;

  const addBreakInterval = () => {
    setBreakIntervals([...breakIntervals, { start: '13:00', end: '14:00', label: 'Break' }]);
  };

  const removeBreakInterval = (index: number) => {
    setBreakIntervals(breakIntervals.filter((_, i) => i !== index));
  };

  const updateBreakInterval = (index: number, field: keyof BreakInterval, value: string) => {
    const updated = [...breakIntervals];
    updated[index] = { ...updated[index], [field]: value };
    setBreakIntervals(updated);
  };

  const handleSave = () => {
    const updatedStaff = {
      ...form,
      breakIntervals,
      tenantId: form.tenantId || activeTenant.id,
    };
    onSave(updatedStaff);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-salon-950/80 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl p-6 bg-salon-900 border border-gold-500/30 text-slate-100 shadow-2xl space-y-4 overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-xl font-bold gold-gradient-text">
            {staff.name ? 'Edit Specialist' : 'Add New Specialist'}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-full text-salon-400 hover:text-white hover:bg-salon-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Basic Info */}
          <div className="p-4 rounded-xl bg-salon-950 border border-salon-800 space-y-3">
            <h4 className="font-bold text-gold-400 flex items-center gap-2">
              <UserIcon className="w-4 h-4" />
              Basic Information
            </h4>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Full Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                  required
                />
              </div>
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Title / Role</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Senior Hair Stylist"
                  className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Gender</label>
                <select
                  value={form.gender || 'female'}
                  onChange={(e) => setForm({ ...form, gender: e.target.value as 'female' | 'male' })}
                  className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                >
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </div>
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Avatar URL</label>
                <input
                  type="url"
                  value={form.avatarUrl || ''}
                  onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-salon-300 font-semibold mb-1">Bio / Description</label>
              <textarea
                rows={2}
                value={form.bio || ''}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                placeholder="Brief description for customer-facing profile"
                className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400 resize-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Rating</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="5"
                  value={form.rating}
                  onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                />
              </div>
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Review Count</label>
                <input
                  type="number"
                  min="0"
                  value={form.reviewCount}
                  onChange={(e) => setForm({ ...form, reviewCount: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                />
              </div>
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Status</label>
                <select
                  value={form.isActive ? 'active' : 'inactive'}
                  onChange={(e) => setForm({ ...form, isActive: e.target.value === 'active' })}
                  className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          {/* Specialties */}
          <div className="p-4 rounded-xl bg-salon-950 border border-salon-800 space-y-3">
            <h4 className="font-bold text-gold-400 flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              Specialties (comma-separated)
            </h4>
            <input
              type="text"
              value={form.specialties.join(', ')}
              onChange={(e) => setForm({ ...form, specialties: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
              placeholder="Bridal Dressing, Hair Colour, Keratin Treatment, Gents Cut & Beard"
              className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
            />
          </div>

          {/* Working Hours */}
          <div className="p-4 rounded-xl bg-salon-950 border border-salon-800 space-y-3">
            <h4 className="font-bold text-gold-400 flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Working Hours (per day)
            </h4>
            <div className="space-y-2">
              {days.map((day) => {
                const daySchedule = form.workingHours[day];
                const capitalizedDay = day.charAt(0).toUpperCase() + day.slice(1);
                return (
                  <div key={day} className="grid grid-cols-4 gap-2 items-center p-2 rounded-lg bg-salon-900/50 border border-salon-800/50">
                    <label className="text-xs text-salon-300 font-medium w-full sm:w-auto">
                      <input
                        type="checkbox"
                        checked={daySchedule.isOpen}
                        onChange={(e) => setForm({ 
                          ...form, 
                          workingHours: { 
                            ...form.workingHours, 
                            [day]: { ...daySchedule, isOpen: e.target.checked } 
                          } 
                        })}
                        className="w-4 h-4 accent-gold-500 mr-2"
                      />
                      <span className="font-semibold">{capitalizedDay}</span>
                    </label>
                    {daySchedule.isOpen && (
                      <>
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-salon-400">From</span>
                          <select
                            value={daySchedule.startHour}
                            onChange={(e) => setForm({ 
                              ...form, 
                              workingHours: { 
                                ...form.workingHours, 
                                [day]: { ...daySchedule, startHour: Number(e.target.value) } 
                              } 
                            })}
                            className="px-2 py-1.5 rounded bg-salon-800 border border-salon-700 text-slate-100 text-xs focus:outline-none focus:border-gold-400"
                          >
                            {Array.from({ length: 14 }, (_, i) => i + 6).map(h => (
                              <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-salon-400">To</span>
                          <select
                            value={daySchedule.endHour}
                            onChange={(e) => setForm({ 
                              ...form, 
                              workingHours: { 
                                ...form.workingHours, 
                                [day]: { ...daySchedule, endHour: Number(e.target.value) } 
                              } 
                            })}
                            className="px-2 py-1.5 rounded bg-salon-800 border border-salon-700 text-slate-100 text-xs focus:outline-none focus:border-gold-400"
                          >
                            {Array.from({ length: 14 }, (_, i) => i + 11).map(h => (
                              <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>
                            ))}
                          </select>
                        </div>
                      </>
                    )}
                    {!daySchedule.isOpen && (
                      <span className="text-xs text-salon-500 col-span-3">Closed</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Break Intervals */}
          <div className="p-4 rounded-xl bg-salon-950 border border-salon-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-gold-400 flex items-center gap-2">
                <Coffee className="w-4 h-4" />
                Break Intervals (Lunch / Breaks)
              </h4>
              <button
                type="button"
                onClick={addBreakInterval}
                className="px-3 py-1.5 rounded-lg bg-gold-500/15 text-gold-300 border border-gold-500/30 text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Break
              </button>
            </div>

            {breakIntervals.length === 0 ? (
              <p className="text-xs text-salon-400 text-center py-4">No break intervals configured. Click "Add Break" to create one.</p>
            ) : (
              <div className="space-y-2">
                {breakIntervals.map((br, idx) => (
                  <div key={idx} className="flex items-center gap-2 p-2 rounded-lg bg-salon-900 border border-salon-800">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-salon-400">Start</span>
                      <input
                        type="time"
                        value={br.start}
                        onChange={(e) => updateBreakInterval(idx, 'start', e.target.value)}
                        className="px-2 py-1.5 rounded bg-salon-800 border border-salon-700 text-slate-100 text-xs font-mono focus:outline-none focus:border-gold-400 w-24"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-salon-400">End</span>
                      <input
                        type="time"
                        value={br.end}
                        onChange={(e) => updateBreakInterval(idx, 'end', e.target.value)}
                        className="px-2 py-1.5 rounded bg-salon-800 border border-salon-700 text-slate-100 text-xs font-mono focus:outline-none focus:border-gold-400 w-24"
                      />
                    </div>
                    <div className="flex items-center gap-2 flex-1">
                      <span className="text-xs text-salon-400">Label</span>
                      <input
                        type="text"
                        value={br.label || ''}
                        onChange={(e) => updateBreakInterval(idx, 'label', e.target.value)}
                        placeholder="e.g. Lunch Break"
                        className="w-full px-2 py-1.5 rounded bg-salon-800 border border-salon-700 text-slate-100 text-xs focus:outline-none focus:border-gold-400"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeBreakInterval(idx)}
                      className="p-1.5 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                      title="Remove break"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-salon-800">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-salon-800 text-salon-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 rounded-xl gold-gradient-button text-salon-950 font-bold"
            >
              Save Specialist
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
