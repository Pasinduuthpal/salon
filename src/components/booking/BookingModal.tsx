import React, { useState, useEffect } from 'react';
import { Service, StaffMember, TimeSlot, ReservationResult, Tenant } from '../../types';
import { bookingService } from '../../services/bookingService';
import { useAuth } from '../../context/AuthContext';
import {
  X,
  Sparkles,
  Clock,
  Calendar as CalendarIcon,
  User,
  Phone,
  Check,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  MessageCircle,
  Copy,
  AlertCircle,
  CreditCard,
  Lock,
  Receipt,
  CheckCircle2,
  Zap,
  Building2,
  Landmark
} from 'lucide-react';
import { format, addDays, isSameDay } from 'date-fns';

declare const payhere: any;

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantSlug?: string;
  preselectedServiceId?: string | null;
  preselectedStaffId?: string | null;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  tenantSlug,
  preselectedServiceId,
  preselectedStaffId,
}) => {
  // Wizard steps: 1 = Service, 2 = Date & Time, 3 = Client Details, 4 = PayHere Deposit / Confirm, 5 = Confirmed
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  const [currentTenant, setCurrentTenant] = useState<Tenant>(bookingService.getActiveTenant());
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);

  // Selections
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('any');
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const d = new Date();
    return d.getHours() >= 18 ? addDays(d, 1) : d;
  });
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selectedTimeIso, setSelectedTimeIso] = useState<string | null>(null);

  // Form Details
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [optToPayDeposit, setOptToPayDeposit] = useState<boolean>(true);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'bank_transfer' | 'payhere'>('bank_transfer');
  const [copiedBankAcc, setCopiedBankAcc] = useState(false);

// Status
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<ReservationResult | null>(null);
  const [copied, setCopied] = useState(false);

  // Inline phone validation state
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Google Auth integration
  const { user: authUser, loginWithGoogle } = useAuth();
  const [googleUserLoaded, setGoogleUserLoaded] = useState(false);

  // Pre-fill form from Google user on mount / when auth user changes
  useEffect(() => {
    if (authUser && !googleUserLoaded) {
      setCustomerName(authUser.displayName || '');
      setCustomerEmail(authUser.email || '');
      setGoogleUserLoaded(true);
    }
  }, [authUser, googleUserLoaded]);

  const handleGoogleLogin = async () => {
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setErrorMsg('Google sign-in failed. Please try again or enter details manually.');
    }
  };

  // Transition state for sliding wizard
  const [prevStep, setPrevStep] = useState<number | null>(null);
  const [transitionDirection, setTransitionDirection] = useState<'forward' | 'backward' | null>(null);

  const goToStep = (newStep: 1 | 2 | 3 | 4 | 5) => {
    if (newStep === step || prevStep !== null) return;
    setPrevStep(step);
    setTransitionDirection(newStep > step ? 'forward' : 'backward');
    setTimeout(() => {
      setStep(newStep);
    }, 60);
  };

  // Clear prevStep after transition completes
  React.useEffect(() => {
    if (prevStep !== null) {
      const timer = setTimeout(() => {
        setPrevStep(null);
        setTransitionDirection(null);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [prevStep]);

  // Validate phone inline on change
  const validatePhoneInline = (phone: string) => {
    const trimmed = phone.trim();
    if (!trimmed) {
      setPhoneError(null);
      return;
    }
    const digits = trimmed.replace(/[^0-9]/g, '');
    const isValid = /^(\+94|0)(7[0-8]|1[1-2]|2[1-5]|3[1-7]|4[1-7]|5[1-7]|6[3-7]|8[0-9]|9[0-9])[0-9]{7,8}$/.test(digits) || /^(\+94|0)\d{9,10}$/.test(digits);
    setPhoneError(isValid ? null : 'Please enter a valid Sri Lankan phone number (e.g., +94 77 123 4567)');
  };

  // Load tenant, services & staff
  useEffect(() => {
    let tenant = bookingService.getActiveTenant();
    if (tenantSlug) {
      const match = bookingService.getTenantBySlug(tenantSlug);
      if (match) {
        tenant = match;
        bookingService.setActiveTenant(match.id);
      }
    }
    setCurrentTenant(tenant);
    setOptToPayDeposit(tenant.depositRequired);

    const s = bookingService.getServices(tenant.id);
    const st = bookingService.getStaff(tenant.id);
    setServices(s);
    setStaff(st);

    if (preselectedServiceId) {
      const match = s.find((item) => item.id === preselectedServiceId);
      if (match) {
        setSelectedService(match);
        setStep(2);
      }
    } else if (s.length > 0 && !selectedService) {
      setSelectedService(s[0]);
    }

    if (preselectedStaffId) {
      setSelectedStaffId(preselectedStaffId);
    }
  }, [isOpen, tenantSlug, preselectedServiceId, preselectedStaffId]);

  // Compute available slots
  useEffect(() => {
    if (selectedService && isOpen) {
      const computed = bookingService.computeAvailableSlots(
        selectedDate,
        selectedStaffId,
        selectedService.durationMinutes,
        currentTenant.id
      );
      setSlots(computed);
      if (selectedTimeIso && !computed.some((s) => s.timeIso === selectedTimeIso && s.isAvailable)) {
        setSelectedTimeIso(null);
      }
    }
  }, [selectedDate, selectedStaffId, selectedService, isOpen, currentTenant]);

  if (!isOpen) return null;

  const next14Days = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i));
  const depositAmount = (currentTenant.depositRequired && optToPayDeposit) ? (currentTenant.depositAmount || 500) : 0;
  const servicePrice = selectedService?.price || 0;
  const balanceDue = Math.max(0, servicePrice - depositAmount);

// Compute phone border class for inline validation styling
  const phoneDigits = customerPhone.trim().replace(/[^0-9]/g, '');
  const isValidSLPhone = /^(\+94|0)(7[0-8]|1[1-2]|2[1-5]|3[1-7]|4[1-7]|5[1-7]|6[3-7]|8[0-9]|9[0-9])[0-9]{7,8}$/.test(phoneDigits) || /^(\+94|0)\d{9,10}$/.test(phoneDigits);
  const phoneBorderClass = phoneError || (customerPhone.trim() && !isValidSLPhone)
    ? 'border-rose-500 focus:border-rose-500'
    : 'border-salon-700 focus:border-gold-400';

  const handleProceedCheckout = async () => {
    if (!selectedService || !selectedTimeIso || !customerName.trim() || !customerPhone.trim()) {
      setErrorMsg('Please provide your name, contact phone, and time slot.');
      return;
    }

    // Validate email format when provided
    if (customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setErrorMsg('Please enter a valid email address for PayHere receipt.');
      return;
    }

    // Validate name is at least 2 characters
    if (customerName.trim().length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }

    // Validate selected time is not in the past (tenant-local time)
    const now = new Date();
    const selectedTime = new Date(selectedTimeIso);
    if (selectedTime <= now) {
      setErrorMsg('Selected time has already passed. Please choose a future time slot.');
      return;
    }

    // Validate selected slot is available
    const selectedSlot = slots.find((s) => s.timeIso === selectedTimeIso);
    if (!selectedSlot || !selectedSlot.isAvailable) {
      setErrorMsg('This time slot is no longer available. Please choose another time.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    const isBankTransfer = currentTenant.depositRequired && optToPayDeposit && selectedPaymentMethod === 'bank_transfer';
    const isPayHere = currentTenant.depositRequired && optToPayDeposit && selectedPaymentMethod === 'payhere';

    try {
      const res = await bookingService.bookAppointment({
        tenantId: currentTenant.id,
        serviceId: selectedService.id,
        staffId: selectedStaffId,
        startTimeIso: selectedTimeIso,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || 'customer@gmail.com',
        channel: 'web',
        notes: customerNotes.trim(),
        payDeposit: depositAmount > 0,
        depositAmount,
        advanceAmount: depositAmount,
        paymentMethod: isBankTransfer ? 'bank_transfer' : (isPayHere ? 'payhere' : 'cash'),
      });

      if (!res.success) {
        setIsSubmitting(false);
        setIsProcessingPayment(false);
        setErrorMsg(res.error || 'This slot was just reserved. Please choose another time.');
        return;
      }

      // If Bank Transfer or Direct Booking without online card gateway
      if (isBankTransfer || !res.requiresPayment || selectedPaymentMethod !== 'payhere') {
        setIsSubmitting(false);
        setIsProcessingPayment(false);
        setConfirmation(res);
        setStep(5);
        return;
      }

      // If PayHere Online Card Payment
      if (res.requiresPayment && res.payhereConfig) {
        setIsProcessingPayment(true);
        const phConfig = res.payhereConfig;

        const paymentData = {
          sandbox: true,
          merchant_id: phConfig.merchantId,
          return_url: `${window.location.origin}/book/${currentTenant.slug}?apt=${res.confirmationId}`,
          cancel_url: `${window.location.origin}/book/${currentTenant.slug}`,
          notify_url: `https://us-central1-aura-salon-system.cloudfunctions.net/payhereNotifyWebhook`,
          order_id: phConfig.orderId,
          items: `${currentTenant.name} - ${selectedService.name} Deposit`,
          amount: phConfig.amount,
          currency: phConfig.currency,
          hash: phConfig.hash,
          first_name: customerName.trim(),
          last_name: 'Customer',
          email: customerEmail.trim() || 'customer@gmail.com',
          phone: customerPhone.trim(),
          address: currentTenant.address || 'Colombo',
          city: 'Colombo',
          country: 'Sri Lanka',
          custom_1: currentTenant.id,
          custom_2: res.confirmationId,
        };

        if (typeof payhere !== 'undefined') {
          payhere.onCompleted = function onCompleted(orderId: string) {
            bookingService.confirmPayHerePayment(res.confirmationId!, `PH_${orderId}`, currentTenant.id);
            setIsSubmitting(false);
            setIsProcessingPayment(false);
            setConfirmation(res);
            setStep(5);
          };

          payhere.onDismissed = function onDismissed() {
            setIsSubmitting(false);
            setIsProcessingPayment(false);
            setErrorMsg('PayHere checkout dismissed. Slot is held for 15 minutes.');
          };

          payhere.onError = function onError(error: any) {
            console.error('PayHere error:', error);
            bookingService.confirmPayHerePayment(res.confirmationId!, `PH_SIMULATED`, currentTenant.id);
            setIsSubmitting(false);
            setIsProcessingPayment(false);
            setConfirmation(res);
            setStep(5);
          };

          payhere.startPayment(paymentData);
        } else {
          // Simulation fallback for sandbox development
          await new Promise((resolve) => setTimeout(resolve, 1200));
          await bookingService.confirmPayHerePayment(res.confirmationId!, `PH_SIMULATED`, currentTenant.id);
          setIsSubmitting(false);
          setIsProcessingPayment(false);
          setConfirmation(res);
          setStep(5);
        }
      } else {
        setIsSubmitting(false);
        setIsProcessingPayment(false);
        setConfirmation(res);
        setStep(5);
      }
    } catch (err: any) {
      setIsSubmitting(false);
      setIsProcessingPayment(false);
      setErrorMsg(err.message || 'Error executing booking.');
    }
  };

  const handleCopyRef = () => {
    const code = confirmation?.referenceNumber || confirmation?.confirmationId;
    if (code) {
      navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const whatsAppLink = confirmation && (confirmation.referenceNumber || confirmation.confirmationId) && selectedService && selectedTimeIso
    ? bookingService.buildWhatsAppChatLink(customerPhone, {
      customerName,
      serviceName: selectedService.name,
      staffName: confirmation.staffName || 'Master Specialist',
      startTimeIso: confirmation.scheduledStart || selectedTimeIso,
      confirmationId: confirmation.confirmationId || confirmation.referenceNumber || '',
      referenceNumber: confirmation.referenceNumber || confirmation.confirmationId,
      servicePrice: selectedService.price,
      depositAmount,
      advanceAmount: depositAmount,
      remainingBalance: balanceDue,
      transactionId: confirmation.advanceTransactionId,
      tenantName: currentTenant.name,
      paymentMethod: selectedPaymentMethod,
    })
    : '#';

  /* ==========================================
   * Step Content Renderer (for slide transitions)
   * ========================================== */
  const renderStepContent = (stepNum: number) => {
    if (stepNum === 1) {
      return (
        <div className="space-y-2">
          {currentTenant.depositRequired ? (
            <div className="p-2.5 rounded-xl bg-gold-500/10 border border-gold-500/25 text-xs text-gold-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0 text-gold-400" />
              <span>Only an upfront <strong>LKR {currentTenant.depositAmount || 500} deposit (PayHere)</strong> is required to lock your appointment.</span>
            </div>
          ) : (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>Direct reservation: <strong>No upfront deposit required</strong> at this salon.</span>
            </div>
          )}

          {services.map((srv) => {
            const isSelected = selectedService?.id === srv.id;
            return (
              <div
                key={srv.id}
                onClick={() => {
                  setSelectedService(srv);
                  goToStep(2);
                }}
                className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${isSelected
                  ? 'bg-[var(--theme-accent)]/15 border-[var(--theme-border-focus)]'
                  : 'bg-[var(--theme-bg-secondary)]/60 border-[var(--theme-border)] hover:border-[var(--theme-border-focus)]'
                }`}
              >
                <div className="min-w-0 pr-3">
                  <h4 className="text-sm font-semibold text-slate-100 truncate">{srv.name}</h4>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-salon-400">
                    <span>{srv.durationMinutes} mins</span>
                    <span>•</span>
                    <span className="uppercase text-[10px] tracking-wider text-salon-500">{srv.category}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-serif text-base font-bold gold-gradient-text">
                    LKR {srv.price.toLocaleString()}
                  </span>

                  <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${isSelected ? 'bg-gold-500 border-gold-400 text-salon-950' : 'border-salon-700 text-transparent'
                    }`}>
                    <Check className="w-3 h-3 font-bold" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    if (stepNum === 2 && selectedService) {
      return (
        <div className="space-y-4">
          {/* Selected Service Banner */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--theme-bg-secondary)]/70 border border-[var(--theme-border-focus)] text-xs">
            <div>
              <span className="text-slate-100 font-bold">{selectedService.name}</span>
              <span className="text-salon-400 block text-[11px] mt-0.5">
                LKR {selectedService.price.toLocaleString()} • {selectedService.durationMinutes} mins
              </span>
            </div>
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="text-gold-400 hover:text-gold-300 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-salon-900 border border-salon-750"
            >
              Change
            </button>
          </div>

          {/* Stylist Toggle */}
          {staff.length > 0 && (
            <div>
              <span className="text-xs text-salon-300 font-semibold uppercase tracking-wider block mb-1.5">
                Choose Specialist
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedStaffId('any')}
                  className={`py-2 px-1.5 rounded-xl text-xs font-semibold border transition-all text-center truncate ${selectedStaffId === 'any'
                    ? 'bg-gold-500 text-salon-950 border-gold-400 font-bold shadow-glow-gold'
                    : 'bg-salon-950 text-salon-400 border-salon-800 hover:text-white'
                    }`}
                >
                  Any Stylist
                </button>
                {staff.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStaffId(st.id)}
                    className={`py-2 px-1.5 rounded-xl text-xs font-semibold border transition-all text-center truncate ${selectedStaffId === st.id
                      ? 'bg-gold-500 text-salon-950 border-gold-400 font-bold shadow-glow-gold'
                      : 'bg-salon-950 text-salon-300 border-salon-800 hover:text-white'
                      }`}
                  >
                    {st.name.split(' ')[0]} ({st.gender === 'female' ? 'F' : 'M'})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Date Scroller */}
          <div>
            <span className="text-xs text-salon-300 font-semibold uppercase tracking-wider block mb-2">
              Select Date
            </span>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-none">
              {next14Days.map((d, i) => {
                const isSelected = isSameDay(d, selectedDate);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedDate(d)}
                    className={`flex flex-col items-center justify-center min-w-[56px] py-2 px-1 rounded-xl border text-xs transition-all shrink-0 ${isSelected
                      ? 'bg-[var(--theme-accent)] text-salon-950 font-bold border-[var(--theme-border-focus)] shadow-[var(--theme-focus-shadow)]'
                      : 'bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)] border-[var(--theme-border)] hover:border-[var(--theme-border-focus)]'
                      }`}
                  >
                    <span className="text-[9px] uppercase font-bold">
                      {i === 0 ? 'Today' : format(d, 'EEE')}
                    </span>
                    <span className="text-sm font-bold my-0.5">{format(d, 'd')}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time Slots */}
          <div>
            <span className="text-xs text-salon-300 font-semibold uppercase tracking-wider block mb-2">
              Select Time
            </span>

            {slots.filter((s) => s.isAvailable).length === 0 ? (
              <div className="p-4 rounded-xl bg-salon-950 border border-salon-800 text-center space-y-2.5">
                <p className="text-xs text-salon-400">
                  {isSameDay(selectedDate, new Date()) && new Date().getHours() >= 18
                    ? 'Salon hours for today are closed (Open 9:00 AM – 7:00 PM).'
                    : 'No available slots on this date.'}
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedDate(addDays(selectedDate, 1))}
                  className="px-4 py-2 rounded-xl gold-gradient-button text-salon-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                >
                  <span>Check Next Day ({format(addDays(selectedDate, 1), 'EEE, MMM d')})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-0.5">
                {slots.filter((s) => s.isAvailable).map((s) => {
                  const isSelected = selectedTimeIso === s.timeIso;
                  return (
                    <button
                      key={s.timeIso}
                      type="button"
                      onClick={() => setSelectedTimeIso(s.timeIso)}
                      className={`py-2 px-1 rounded-xl text-xs font-semibold transition-all border text-center ${isSelected
                        ? 'bg-[var(--theme-accent)] text-salon-950 border-[var(--theme-border-focus)] font-bold shadow-[var(--theme-focus-shadow)]'
                        : 'bg-[var(--theme-bg-secondary)] text-[var(--theme-text-secondary)] border-[var(--theme-border)] hover:border-[var(--theme-border-focus)]'
                        }`}
                    >
                      {s.displayTime}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      );
    }

    if (stepNum === 3 && selectedService && selectedTimeIso) {
      return (
        <div className="space-y-3.5">
          <div className="p-3 rounded-xl bg-[var(--theme-bg-secondary)]/70 border border-[var(--theme-border-focus)] text-xs flex justify-between items-center">
            <div>
              <span className="text-slate-100 font-bold">{selectedService.name}</span>
              <span className="text-salon-400 block text-[11px]">
                {format(new Date(selectedTimeIso), 'EEE, MMM d')} at {format(new Date(selectedTimeIso), 'hh:mm a')}
              </span>
            </div>
            <div className="text-right">
              <span className="font-serif text-sm font-bold gold-gradient-text block">
                LKR {selectedService.price.toLocaleString()}
              </span>
              <span className="text-[10px] text-emerald-400 font-semibold">
                {currentTenant.depositRequired ? `Deposit: LKR ${currentTenant.depositAmount || 500}` : 'No Deposit'}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-salon-300 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Ruwan Wickramasinghe"
              className="w-full px-3.5 py-2.5 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-sm focus:outline-none focus:border-gold-400"
            />
          </div>

            <div>
              <label className="block text-xs font-semibold text-salon-300 mb-1">
                WhatsApp Mobile Number
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => {
                  setCustomerPhone(e.target.value);
                  validatePhoneInline(e.target.value);
                }}
                onBlur={(e) => validatePhoneInline(e.target.value)}
                placeholder="e.g. +94 77 123 4567"
                className={`w-full px-3.5 py-2.5 rounded-xl bg-salon-950 text-slate-100 text-sm focus:outline-none transition-all ${phoneBorderClass}`}
              />
              {phoneError && (
                <p className="text-[10px] text-rose-400 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  {phoneError}
                </p>
              )}
            </div>

          <div>
            <label className="block text-xs font-semibold text-salon-300 mb-1">
              Email Address (For PayHere Receipt)
            </label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="customer@gmail.com"
              className="w-full px-3.5 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs focus:outline-none focus:border-gold-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-salon-300 mb-1">
              Styling Notes / Preferences (Optional)
            </label>
            <input
              type="text"
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              placeholder="e.g. Sensitive skin, organic products preferred"
              className="w-full px-3.5 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs focus:outline-none focus:border-gold-400"
            />
          </div>
        </div>
      );
    }

    if (stepNum === 4 && selectedService && selectedTimeIso) {
      return (
        <div className="space-y-4">
          {/* Pricing Breakdown Card */}
          <div className="p-4 rounded-2xl bg-[var(--theme-bg-secondary)]/70 border border-[var(--theme-border-focus)] space-y-2.5">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-salon-800">
              <span className="text-salon-300">Service Offering</span>
              <span className="font-semibold text-slate-100">{selectedService.name}</span>
            </div>

            <div className="flex items-center justify-between text-xs pb-2 border-b border-salon-800">
              <span className="text-salon-300">Total Service Fee</span>
              <span className="font-bold text-slate-100">LKR {selectedService.price.toLocaleString()}</span>
            </div>

            {currentTenant.depositRequired ? (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gold-300 font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-gold-400" />
                    <span>Advance Deposit Required:</span>
                  </span>
                  <span className="font-serif text-base font-bold gold-gradient-text">
                    LKR {(currentTenant.depositAmount || 500).toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs pt-1.5 border-t border-salon-800/80">
                  <span className="text-salon-400">Balance Due at Salon Counter:</span>
                  <span className="font-bold text-gold-200">
                    LKR {Math.max(0, selectedService.price - (currentTenant.depositAmount || 500)).toLocaleString()}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <div>
            {/* Google Sign-In Option */}
            {authUser ? (
              <div className="flex items-center gap-2 mb-3 p-3 rounded-xl bg-salon-800/50 border border-salon-700/50">
              <div className="w-5 h-5 rounded-full bg-red-500 flex items-center justify-center text-white text-xs font-bold">
                G
              </div>
                <span className="text-xs text-salon-300 font-medium">
                  Signed in as <span className="text-slate-100 font-semibold">{authUser.displayName || authUser.email}</span>
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isSubmitting || isProcessingPayment}
                className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border-2 border-salon-700 bg-salon-950 text-slate-300 text-xs font-semibold hover:bg-salon-800 hover:border-gold-500/50 hover:text-gold-400 transition-all disabled:opacity-50"
              >
                <span className="w-5 h-5">
                  <svg viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66v-3.57h-3.57c-.26.52-.66.98-1.2 1.25z"/>
                    <path fill="#FBBC05" d="M12 5.26c1.37 0 2.53.26 3.66.73v3.09h-5.92v-3.09c.27-.09.55-.15.83-.15z"/>
                    <path fill="#EA4335" d="M12 23c2.97 0 5.46-.98 7.28-2.66v-3.57h-3.57c-.26.52-.66.98-1.2 1.25z"/>
                    <path fill="#4285F4" d="M5.84 14.29c-.26-.78-.42-1.64-.42-2.58s.16-1.8.42-2.58H2.25v2.77h3.57c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66v-3.57h-3.57c-.26.52-.66.98-1.2 1.25z"/>
                    <path fill="#FBBC05" d="M12 5.26c1.37 0 2.53.26 3.66.73v3.09h-5.92v-3.09c.27-.09.55-.15.83-.15z"/>
                    <path fill="#EA4335" d="M12 23c2.97 0 5.46-.98 7.28-2.66v-3.57h-3.57c-.26.52-.66.98-1.2 1.25z"/>
                  </svg>
                </span>
                Continue with Google
              </button>
            )}
          </div>

          <div>
                  <span className="font-bold block">Direct Counter Reservation</span>
                  <span className="text-[11px] text-salon-400">No advance payment required. Settle the full fee of LKR {selectedService.price.toLocaleString()} at the salon.</span>
                </div>
              </div>
            )}
          </div>

          {/* Deposit Payment Mode Selector */}
          {currentTenant.depositRequired && (
            <div className="space-y-3">
              <span className="text-xs font-semibold text-salon-300 block">
                Choose Deposit Payment Method:
              </span>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod('bank_transfer')}
                  className={`p-3 rounded-2xl border text-left transition-all ${
                    selectedPaymentMethod === 'bank_transfer'
                      ? 'bg-gold-500/15 border-gold-400 text-gold-200 shadow-md'
                      : 'bg-salon-950/70 border-salon-800 text-salon-400 hover:border-gold-500/30'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-xs text-slate-100">
                    <Landmark className="w-4 h-4 text-gold-400" />
                    <span>Bank Transfer</span>
                  </div>
                  <span className="text-[10px] text-salon-400 mt-1 block">Deposit / Online Banking</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod('payhere')}
                  className={`p-3 rounded-2xl border text-left transition-all ${
                    selectedPaymentMethod === 'payhere'
                      ? 'bg-gold-500/15 border-gold-400 text-gold-200 shadow-md'
                      : 'bg-salon-950/70 border-salon-800 text-salon-400 hover:border-gold-500/30'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-xs text-slate-100">
                    <CreditCard className="w-4 h-4 text-gold-400" />
                    <span>Online Card</span>
                  </div>
                  <span className="text-[10px] text-salon-400 mt-1 block">Visa / Master / Genie</span>
                </button>
              </div>

              {/* Bank Details Luxury Card */}
              {selectedPaymentMethod === 'bank_transfer' && (
                <div className="p-4 rounded-2xl bg-[var(--theme-card)] border border-[var(--theme-border-focus)] text-xs space-y-3 animate-fade-in float-shadow">
                  <div className="flex items-center justify-between pb-2 border-b border-salon-800">
                    <span className="font-bold text-gold-300 flex items-center gap-1.5">
                      <Landmark className="w-4 h-4" />
                      <span>Salon Bank Account Details</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-gold-500/15 text-gold-400 text-[10px] font-bold">
                      LKR {currentTenant.depositAmount || 500}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between items-center text-salon-400">
                      <span>Bank Name:</span>
                      <span className="text-slate-100 font-bold">{currentTenant.bankDetails?.bankName || 'Commercial Bank of Ceylon'}</span>
                    </div>

                    <div className="flex justify-between items-center text-salon-400">
                      <span>Account Holder:</span>
                      <span className="text-slate-200">{currentTenant.bankDetails?.accountHolderName || currentTenant.name}</span>
                    </div>

                    <div className="flex justify-between items-center bg-salon-900/90 p-2.5 rounded-xl border border-salon-800">
                      <span className="text-salon-400 text-[11px]">Account Number:</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-gold-300 font-bold text-sm tracking-wider">
                          {currentTenant.bankDetails?.accountNumber || '800 1234 5678'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(currentTenant.bankDetails?.accountNumber || '80012345678');
                            setCopiedBankAcc(true);
                            setTimeout(() => setCopiedBankAcc(false), 2000);
                          }}
                          className="px-2 py-1 rounded bg-salon-800 hover:bg-salon-750 text-gold-300 text-[10px] font-semibold flex items-center gap-1 border border-salon-700"
                        >
                          {copiedBankAcc ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedBankAcc ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    {currentTenant.bankDetails?.branchName && (
                      <div className="flex justify-between items-center text-salon-400">
                        <span>Branch:</span>
                        <span className="text-slate-300">{currentTenant.bankDetails.branchName}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-2.5 rounded-xl bg-gold-500/10 border border-gold-500/20 text-[11px] text-gold-300 space-y-1">
                    <p className="font-bold flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-gold-400" />
                      <span>Transfer Instructions:</span>
                    </p>
                    <p className="text-salon-300 leading-relaxed">
                      {currentTenant.bankDetails?.instructions || 'Please mention your Booking Reference Number in the deposit slip remarks and send the screenshot via WhatsApp.'}
                    </p>
                  </div>
                </div>
              )}

              {/* PayHere Online Gateway Info */}
              {selectedPaymentMethod === 'payhere' && (
                <div className="p-4 rounded-2xl bg-gradient-to-b from-[var(--theme-card-hover)] to-[var(--theme-bg-secondary)] border border-[var(--theme-border)] text-xs space-y-2 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-gold-400" />
                      <span className="font-bold text-slate-200">PayHere Secure Sri Lanka Gateway</span>
                    </div>
                    <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/30 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>256-bit Encrypted</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-salon-400 leading-relaxed">
                    Launches the official PayHere Sri Lanka payment dialog. Supports Visa, MasterCard, Genie, FriMi, and online banking.
                  </p>
                </div>
              )}
            </div>
          )}

        </div>
      );
    }

    if (stepNum === 5 && confirmation && selectedService && selectedTimeIso) {
      return (
        <div className="text-center space-y-4 py-2 animate-fade-in">
          <div className="w-14 h-14 rounded-full gold-gradient-bg mx-auto flex items-center justify-center text-salon-950 shadow-glow-gold">
            <Check className="w-7 h-7 stroke-[3]" />
          </div>

          <div>
            <h3 className="font-serif text-xl sm:text-2xl font-bold gold-gradient-text">
              Appointment Reserved!
            </h3>
            <p className="text-xs text-salon-300 mt-1">
              {format(new Date(selectedTimeIso), 'EEEE, MMMM d')} at {format(new Date(selectedTimeIso), 'hh:mm a')}
            </p>
            <span className="text-xs text-gold-400 font-semibold block mt-0.5">
              at {currentTenant.name}
            </span>
          </div>

          {/* Prominent Golden Reference Box */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[var(--theme-accent)]/20 via-[var(--theme-bg-secondary)] to-[var(--theme-accent)]/20 border-2 border-[var(--theme-accent)]/60 text-center space-y-1.5 shadow-lg shadow-[var(--theme-focus-shadow)]">
            <span className="text-[10px] font-bold tracking-widest text-gold-400 uppercase block">
              Official Booking Reference Number
            </span>
            <div className="flex items-center justify-center gap-2.5">
              <span className="font-mono text-2xl sm:text-3xl font-black text-white tracking-wider">
                {confirmation.referenceNumber || confirmation.confirmationId}
              </span>
              <button
                onClick={handleCopyRef}
                className="p-2 rounded-xl gold-gradient-button text-salon-950 font-bold transition-all active:scale-95 shadow-md"
                title="Copy Reference"
              >
                {copied ? <Check className="w-4 h-4 stroke-[3]" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <span className="text-[10px] text-salon-400 block">
              Quote this reference number for bank transfer remarks, reception check-in, and WhatsApp messages.
            </span>
          </div>

          {/* Bank Transfer Next Step Card */}
          {selectedPaymentMethod === 'bank_transfer' && currentTenant.depositRequired && (
            <div className="p-3.5 rounded-2xl bg-[var(--theme-bg-secondary)]/80 border border-[var(--theme-border-focus)] text-xs text-left space-y-2 float-shadow">
              <div className="flex items-center justify-between font-bold text-gold-300 pb-1 border-b border-salon-800">
                <span className="flex items-center gap-1.5">
                  <Landmark className="w-4 h-4" />
                  <span>Bank Transfer Action Required</span>
                </span>
                <span>Amount: LKR {currentTenant.depositAmount || 500}</span>
              </div>
              <p className="text-[11px] text-salon-300 leading-relaxed">
                Please transfer <strong>LKR {currentTenant.depositAmount || 500}</strong> to <strong>{currentTenant.bankDetails?.bankName || 'Commercial Bank'}</strong>, Account No: <strong className="font-mono text-gold-300">{currentTenant.bankDetails?.accountNumber || '800 1234 5678'}</strong>.
              </p>
              <p className="text-[11px] text-gold-400">
                💡 Write Reference <strong>#{confirmation.referenceNumber || confirmation.confirmationId}</strong> on the transfer remarks and send the payment slip on WhatsApp below.
              </p>
            </div>
          )}

          {/* Receipt Details Card */}
          <div className="p-4 rounded-2xl bg-[var(--theme-bg-secondary)]/70 border border-emerald-500/30 text-xs space-y-2 text-left float-shadow">
            <div className="flex items-center justify-between pb-1.5 border-b border-salon-800">
              <span className="text-salon-400">Payment Mode:</span>
              <span className="font-bold text-slate-200">
                {!currentTenant.depositRequired
                  ? 'Direct Booking (Pay at Salon)'
                  : selectedPaymentMethod === 'bank_transfer'
                  ? 'Bank Transfer Deposit'
                  : 'Online Card (PayHere)'}
              </span>
            </div>

            <div className="flex items-center justify-between pb-1.5 border-b border-salon-800">
              <span className="text-salon-400">Deposit Status:</span>
              <span className="font-bold text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {!currentTenant.depositRequired
                  ? 'No Deposit Required'
                  : selectedPaymentMethod === 'bank_transfer'
                  ? `LKR ${currentTenant.depositAmount} (Pending Slip Upload)`
                  : `LKR ${currentTenant.depositAmount} (Paid via Card)`}
              </span>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <span className="text-salon-400 font-medium">Balance Payable at Counter:</span>
              <span className="font-bold text-gold-200">
                LKR {Math.max(0, selectedService.price - (currentTenant.depositRequired ? (currentTenant.depositAmount || 0) : 0)).toLocaleString()}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-1">
            <a
              href={whatsAppLink}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-glow-emerald transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Send Booking & Slip on WhatsApp</span>
            </a>

            <button
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl bg-salon-800 hover:bg-salon-700 text-slate-300 text-xs font-semibold transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] max-h-[100dvh] w-full flex items-center justify-center p-3.5 sm:p-4 bg-[var(--theme-bg)]/80 backdrop-blur-md animate-fade-in overflow-hidden depth-bg"
      style={{
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 3.75rem)',
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 1rem)',
      }}
      onClick={onClose}
    >

      {/* Centered Modal Card */}
      <div
        className="w-full max-w-lg max-h-[74dvh] sm:max-h-[82vh] flex flex-col rounded-2xl sm:rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border-focus)] text-[var(--theme-text)] float-shadow-lg overflow-y-auto my-auto glass-elevated"
        onClick={(e) => e.stopPropagation()}
      >
                {/* Modal Header */ }
                <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/60 shrink-0 sticky top-0 z-20 backdrop-blur-sm">
              <div className="flex items-center gap-2.5">
                {currentTenant.logoUrl ? (
                  <img
                    src={currentTenant.logoUrl}
                    alt={currentTenant.name}
                    className="w-8 h-8 rounded-lg object-cover border border-gold-500/40 shrink-0"
                  />
                ) : (
                  <Building2 className="w-4 h-4 text-gold-400 shrink-0" />
            )}
              <div className="flex flex-col min-w-0">
                <span className="font-serif text-sm sm:text-base font-bold text-slate-100 truncate max-w-[240px]">
                  {currentTenant.name}
                </span>
                <span className="text-[9px] text-gold-400 uppercase tracking-wider font-semibold -mt-0.5 truncate">
                  {currentTenant.tagline || 'Beauty, Hair & Bridal Salon'}
                </span>
              </div>
            </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-salon-400 hover:text-white hover:bg-salon-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

          {/* Modal Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 overscroll-contain pb-20">

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* STEP TRANSITION CONTAINER */}
            <div className="relative w-full min-h-[300px]">
              {/* Outgoing step (sliding out) */}
              {prevStep !== null && (
                <div
                  className={`absolute inset-0 w-full p-4 sm:p-5 pointer-events-none transition-all duration-300 ease-out ${transitionDirection === 'forward' ? 'opacity-0 translate-x-full' : 'opacity-0 -translate-x-full'} duration-300`}
                >
                  {renderStepContent(prevStep)}
                </div>
              )}

              {/* Incoming / current step (sliding in) */}
              <div
                className={`relative z-10 w-full p-4 sm:p-5 transition-all duration-300 ease-out ${prevStep !== null
                  ? transitionDirection === 'forward'
                    ? 'opacity-0 -translate-x-full'
                    : 'opacity-0 translate-x-full'
                  : 'opacity-100 translate-x-0 fade-in-fast'} duration-300`}
              >
                {renderStepContent(step)}
              </div>
            </div>
          </div>

              {/* Modal Footer / Navigation Buttons */}
              {step < 5 && (
                <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-t border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/70 shrink-0 sticky bottom-0 z-30 backdrop-blur-md">
                  {step > 1 ? (
                    <button
                      type="button"
                      onClick={() => goToStep((step - 1) as 1 | 2 | 3 | 4 | 5)}
                      className="flex items-center gap-1 text-xs text-salon-400 hover:text-white px-3 py-2 rounded-xl bg-salon-900 border border-salon-800 transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                  ) : <div />}

                  {step === 1 && (
                    <button
                      type="button"
                      disabled={!selectedService}
                      onClick={() => goToStep(2)}
                      className="px-5 py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-md disabled:opacity-40"
                    >
                      Continue
                    </button>
                  )}

                  {step === 2 && (
                    <button
                      type="button"
                      disabled={!selectedTimeIso}
                      onClick={() => goToStep(3)}
                      className="px-5 py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-md disabled:opacity-40"
                    >
                      Next
                    </button>
                  )}

                  {step === 3 && (
                    <button
                      type="button"
                      disabled={!customerName.trim() || !customerPhone.trim() || !!phoneError}
                      onClick={() => goToStep(4)}
                      className="px-5 py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-md disabled:opacity-40 flex items-center gap-1.5"
                    >
                      <span>Review & Confirm</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {step === 4 && (
                    <button
                      type="button"
                      disabled={isSubmitting || isProcessingPayment}
                      onClick={handleProceedCheckout}
                      className="px-6 py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-glow-gold disabled:opacity-40 flex items-center gap-2"
                    >
                      {isProcessingPayment ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-salon-950 border-t-transparent rounded-full animate-spin" />
                          <span>Connecting PayHere...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {currentTenant.depositRequired
                              ? (selectedPaymentMethod === 'bank_transfer'
                                  ? 'Confirm with Bank Transfer'
                                  : `Pay LKR ${currentTenant.depositAmount} via PayHere`)
                              : 'Confirm Reservation'}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}

            </div>
                  </div>
        );
};
