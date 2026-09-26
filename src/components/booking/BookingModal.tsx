import React, { useState, useEffect } from 'react';
import { Service, StaffMember, TimeSlot, ReservationResult } from '../../types';
import { bookingService } from '../../services/bookingService';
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
  Zap
} from 'lucide-react';
import { format, addDays, isSameDay } from 'date-fns';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedServiceId?: string | null;
  preselectedStaffId?: string | null;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  preselectedServiceId,
  preselectedStaffId,
}) => {
  // Wizard steps: 1 = Service, 2 = Date & Time, 3 = Details, 4 = Advance Payment (500 LKR), 5 = Confirmed
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);

  // Selections
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('any');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selectedTimeIso, setSelectedTimeIso] = useState<string | null>(null);

  // Form Details
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');

  // Payment State
  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8842');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvc, setCardCvc] = useState('789');
  const [cardHolder, setCardHolder] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentSuccessAnim, setPaymentSuccessAnim] = useState(false);

  // Status
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<ReservationResult | null>(null);
  const [copied, setCopied] = useState(false);

  // Load services & staff
  useEffect(() => {
    const s = bookingService.getServices();
    const st = bookingService.getStaff();
    setServices(s);
    setStaff(st);

    if (preselectedServiceId) {
      const match = s.find((item) => item.id === preselectedServiceId);
      if (match) {
        setSelectedService(match);
        setStep(2); // Skip directly to date & time
      }
    } else if (s.length > 0 && !selectedService) {
      setSelectedService(s[0]);
    }

    if (preselectedStaffId) {
      setSelectedStaffId(preselectedStaffId);
    }
  }, [isOpen, preselectedServiceId, preselectedStaffId]);

  // Sync card holder name with customer name
  useEffect(() => {
    if (customerName && !cardHolder) {
      setCardHolder(customerName.toUpperCase());
    }
  }, [customerName]);

  // Compute available slots
  useEffect(() => {
    if (selectedService && isOpen) {
      const computed = bookingService.computeAvailableSlots(
        selectedDate,
        selectedStaffId,
        selectedService.durationMinutes
      );
      setSlots(computed);
      if (selectedTimeIso && !computed.some((s) => s.timeIso === selectedTimeIso && s.isAvailable)) {
        setSelectedTimeIso(null);
      }
    }
  }, [selectedDate, selectedStaffId, selectedService, isOpen]);

  if (!isOpen) return null;

  const next14Days = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i));
  const advanceDeposit = 500; // 500 LKR advance
  const servicePrice = selectedService?.price || 0;
  const balanceDue = Math.max(0, servicePrice - advanceDeposit);

  const handlePayAndBook = async () => {
    if (!selectedService || !selectedTimeIso || !customerName.trim() || !customerPhone.trim()) {
      setErrorMsg('Please complete all previous steps.');
      return;
    }

    setIsProcessingPayment(true);
    setIsSubmitting(true);
    setErrorMsg(null);

    // Simulate real-time online gateway authorization
    await new Promise((resolve) => setTimeout(resolve, 1400));
    setPaymentSuccessAnim(true);
    await new Promise((resolve) => setTimeout(resolve, 600));

    const generatedTxnId = `TXN-LKR-${Math.floor(100000 + Math.random() * 900000)}`;

    const res = await bookingService.bookAppointment({
      serviceId: selectedService.id,
      staffId: selectedStaffId,
      startTimeIso: selectedTimeIso,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      channel: 'web',
      notes: customerNotes.trim(),
      advanceAmount: advanceDeposit,
      advancePaymentStatus: 'paid',
      advancePaymentMethod: 'card',
      advanceTransactionId: generatedTxnId,
      remainingBalance: balanceDue,
    });

    setIsProcessingPayment(false);
    setIsSubmitting(false);

    if (res.success) {
      setConfirmation(res);
      setStep(5);
    } else {
      setPaymentSuccessAnim(false);
      setErrorMsg(res.error || 'This slot was just taken. Please pick another time.');
    }
  };

  const handleCopyRef = () => {
    if (confirmation?.confirmationId) {
      navigator.clipboard.writeText(confirmation.confirmationId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFillDemoCard = () => {
    setCardNumber('4532 8920 1192 8842');
    setCardExpiry('08/29');
    setCardCvc('421');
    if (customerName) {
      setCardHolder(customerName.toUpperCase());
    } else {
      setCardHolder('AURA VIP CLIENT');
    }
  };

  const whatsAppLink = confirmation && confirmation.confirmationId && selectedService && selectedTimeIso
    ? bookingService.buildWhatsAppChatLink(customerPhone, {
        customerName,
        serviceName: selectedService.name,
        staffName: confirmation.staffName || 'Master Specialist',
        startTimeIso: confirmation.scheduledStart || selectedTimeIso,
        confirmationId: confirmation.confirmationId,
        servicePrice: selectedService.price,
        advanceAmount: advanceDeposit,
        remainingBalance: balanceDue,
        transactionId: confirmation.advanceTransactionId,
      })
    : '#';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-salon-950/85 backdrop-blur-md animate-fade-in">
      
      {/* Modal / Bottom Sheet on Mobile */}
      <div 
        className="w-full sm:max-w-lg max-h-[92vh] sm:max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-salon-900 border-t sm:border border-gold-500/30 text-slate-100 shadow-2xl overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Drag Indicator */}
        <div className="sm:hidden w-12 h-1.5 bg-salon-700 rounded-full mx-auto mt-3 mb-1 shrink-0" />

        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-salon-800 shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-serif text-base font-bold gold-gradient-text">
              {step === 1 && '1. Select Service'}
              {step === 2 && '2. Date & Time'}
              {step === 3 && '3. Client Details'}
              {step === 4 && '4. Advance Deposit (500 LKR)'}
              {step === 5 && 'Appointment Confirmed'}
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-salon-400 hover:text-white hover:bg-salon-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2 animate-shake">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: SERVICE SELECTION */}
          {step === 1 && (
            <div className="space-y-2">
              <div className="p-2.5 rounded-xl bg-gold-500/10 border border-gold-500/25 text-xs text-gold-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0 text-gold-400" />
                <span>Only a <strong>500 LKR advance deposit</strong> is required to lock your appointment.</span>
              </div>

              {services.map((srv) => {
                const isSelected = selectedService?.id === srv.id;
                return (
                  <div
                    key={srv.id}
                    onClick={() => {
                      setSelectedService(srv);
                      setStep(2);
                    }}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-gold-500/15 border-gold-400'
                        : 'bg-salon-950/60 border-salon-800 hover:border-gold-500/30'
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <h4 className="text-sm font-semibold text-slate-100 truncate">{srv.name}</h4>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-salon-400">
                        <span>{srv.durationMinutes} mins</span>
                        <span>•</span>
                        <span className="text-[11px] text-gold-400/90">LKR 500 advance</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-serif text-base font-bold gold-gradient-text">
                        LKR {srv.price.toLocaleString()}
                      </span>
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                        isSelected ? 'bg-gold-500 border-gold-400 text-salon-950' : 'border-salon-700 text-transparent'
                      }`}>
                        <Check className="w-3 h-3 font-bold" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* STEP 2: DATE & TIME */}
          {step === 2 && selectedService && (
            <div className="space-y-4">
              {/* Clean Service summary chip */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-salon-950/70 border border-salon-800 text-xs">
                <div>
                  <span className="text-slate-200 font-semibold">{selectedService.name}</span>
                  <span className="text-salon-400 block text-[11px]">
                    LKR {selectedService.price.toLocaleString()} • {selectedService.durationMinutes} mins
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-gold-400 hover:underline text-[11px] font-semibold"
                >
                  Change
                </button>
              </div>

              {/* Date scroller */}
              <div>
                <span className="text-xs text-salon-300 font-semibold uppercase tracking-wider block mb-2">
                  Select Date
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {next14Days.map((d, i) => {
                    const isSelected = isSameDay(d, selectedDate);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSelectedDate(d)}
                        className={`flex flex-col items-center justify-center min-w-[56px] py-2 px-1 rounded-xl border text-xs transition-all shrink-0 ${
                          isSelected
                            ? 'bg-gold-500 text-salon-950 font-bold border-gold-400 shadow-glow-gold'
                            : 'bg-salon-950 text-salon-300 border-salon-800 hover:border-gold-500/30'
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

              {/* Time slots */}
              <div>
                <span className="text-xs text-salon-300 font-semibold uppercase tracking-wider block mb-2">
                  Select Time
                </span>

                {slots.length === 0 ? (
                  <p className="text-xs text-salon-400 text-center py-4">No slots available on this date.</p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {slots.map((s) => {
                      if (!s.isAvailable) return null;
                      const isSelected = selectedTimeIso === s.timeIso;
                      return (
                        <button
                          key={s.timeIso}
                          type="button"
                          onClick={() => setSelectedTimeIso(s.timeIso)}
                          className={`py-2 px-1 rounded-xl text-xs font-semibold transition-all border text-center ${
                            isSelected
                              ? 'bg-gold-500 text-salon-950 border-gold-400 font-bold shadow-glow-gold'
                              : 'bg-salon-950 text-slate-200 border-salon-800 hover:border-gold-500/40'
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
          )}

          {/* STEP 3: DETAILS */}
          {step === 3 && selectedService && selectedTimeIso && (
            <div className="space-y-3.5">
              <div className="p-3 rounded-xl bg-salon-950/70 border border-gold-500/25 text-xs flex justify-between items-center">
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
                    Advance: LKR 500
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
                  placeholder="e.g. Kasun Perera"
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
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. +94 77 123 4567"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-sm focus:outline-none focus:border-gold-400"
                />
                <span className="text-[10px] text-salon-500 mt-1 block">
                  You'll receive instantaneous booking confirmation on this WhatsApp number.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-salon-300 mb-1">
                  Special Notes / Styling Requests (Optional)
                </label>
                <input
                  type="text"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="e.g. Skin sensitive, prefer low heat"
                  className="w-full px-3.5 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs focus:outline-none focus:border-gold-400"
                />
              </div>
            </div>
          )}

          {/* STEP 4: ADVANCE PAYMENT GATEWAY (500 LKR) */}
          {step === 4 && selectedService && selectedTimeIso && (
            <div className="space-y-4">
              
              {/* Pricing Breakdown Card */}
              <div className="p-3.5 rounded-2xl bg-salon-950/80 border border-gold-500/30 space-y-2">
                <div className="flex items-center justify-between text-xs pb-2 border-b border-salon-800">
                  <span className="text-salon-300">Service Fee ({selectedService.name})</span>
                  <span className="font-semibold text-slate-100">LKR {selectedService.price.toLocaleString()}</span>
                </div>

                <div className="flex items-center justify-between text-xs pb-2 border-b border-salon-800">
                  <span className="text-gold-300 font-bold flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-gold-400" />
                    Advance Deposit to Pay Now
                  </span>
                  <span className="font-serif text-base font-bold gold-gradient-text">
                    LKR 500
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-salon-400 pt-0.5">
                  <span>Remaining Balance Due at Salon:</span>
                  <span className="font-semibold text-slate-300">LKR {balanceDue.toLocaleString()}</span>
                </div>
              </div>

              {/* Simulated Card Payment Gateway Form */}
              <div className="p-4 rounded-2xl bg-gradient-to-b from-salon-850 to-salon-950 border border-salon-700 space-y-3 relative">
                
                {/* Visual Card Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-gold-400" />
                    <span className="text-xs font-bold text-slate-200">Online Card Payment</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/30">
                    <Lock className="w-3 h-3" />
                    <span>256-bit Secure Gateway</span>
                  </div>
                </div>

                {/* Card input fields */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[11px] font-semibold text-salon-300">Card Number</label>
                    <button
                      type="button"
                      onClick={handleFillDemoCard}
                      className="text-[10px] text-gold-400 hover:text-gold-300 font-medium flex items-center gap-1"
                    >
                      <Zap className="w-2.5 h-2.5" />
                      Auto-fill Demo Card
                    </button>
                  </div>
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="4532 •••• •••• 8842"
                    className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs font-mono tracking-wider focus:outline-none focus:border-gold-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-salon-300 mb-1">Expiry Date</label>
                    <input
                      type="text"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      placeholder="MM/YY"
                      className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs font-mono focus:outline-none focus:border-gold-400"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-salon-300 mb-1">CVC / CVV</label>
                    <input
                      type="password"
                      maxLength={4}
                      value={cardCvc}
                      onChange={(e) => setCardCvc(e.target.value)}
                      placeholder="•••"
                      className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs font-mono focus:outline-none focus:border-gold-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-salon-300 mb-1">Cardholder Name</label>
                  <input
                    type="text"
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value)}
                    placeholder="NAME ON CARD"
                    className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs uppercase focus:outline-none focus:border-gold-400"
                  />
                </div>

              </div>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-salon-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Instant reservation lock upon LKR 500 deposit receipt</span>
              </div>
            </div>
          )}

          {/* STEP 5: SUCCESS CONFIRMATION */}
          {step === 5 && confirmation && selectedService && selectedTimeIso && (
            <div className="text-center space-y-4 py-2 animate-fade-in">
              <div className="w-14 h-14 rounded-full gold-gradient-bg mx-auto flex items-center justify-center text-salon-950 shadow-glow-gold">
                <Check className="w-7 h-7 stroke-[3]" />
              </div>

              <div>
                <h3 className="font-serif text-xl sm:text-2xl font-bold gold-gradient-text">
                  Reservation Confirmed!
                </h3>
                <p className="text-xs text-salon-300 mt-1">
                  {format(new Date(selectedTimeIso), 'EEEE, MMMM d')} at {format(new Date(selectedTimeIso), 'hh:mm a')}
                </p>
              </div>

              {/* Advance Paid Receipt Badge */}
              <div className="p-3.5 rounded-2xl bg-salon-950 border border-emerald-500/30 text-xs space-y-2 text-left">
                <div className="flex items-center justify-between pb-1.5 border-b border-salon-800">
                  <span className="text-salon-400">Booking Ref:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-gold-300">{confirmation.confirmationId}</span>
                    <button onClick={handleCopyRef} className="p-1 rounded bg-salon-800 text-salon-300">
                      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pb-1.5 border-b border-salon-800">
                  <span className="text-salon-400">Advance Deposit Paid:</span>
                  <span className="font-bold text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    LKR 500 (Card Verified)
                  </span>
                </div>

                <div className="flex items-center justify-between pb-1.5 border-b border-salon-800">
                  <span className="text-salon-400">Txn ID:</span>
                  <span className="font-mono text-xs text-slate-300">{confirmation.advanceTransactionId}</span>
                </div>

                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-salon-400 font-medium">Balance Payable at Salon:</span>
                  <span className="font-bold text-gold-200">LKR {balanceDue.toLocaleString()}</span>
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
                  <span>Open WhatsApp Confirmation Receipt</span>
                </a>

                <button
                  onClick={onClose}
                  className="w-full py-2.5 px-4 rounded-xl bg-salon-800 hover:bg-salon-700 text-slate-300 text-xs font-semibold transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer / Navigation */}
        {step < 5 && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-salon-800 bg-salon-950/80 shrink-0">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => (prev - 1) as any)}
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
                onClick={() => setStep(2)}
                className="px-5 py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-md disabled:opacity-40"
              >
                Continue
              </button>
            )}

            {step === 2 && (
              <button
                type="button"
                disabled={!selectedTimeIso}
                onClick={() => setStep(3)}
                className="px-5 py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-md disabled:opacity-40"
              >
                Next
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                disabled={!customerName.trim() || !customerPhone.trim()}
                onClick={() => setStep(4)}
                className="px-5 py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-md disabled:opacity-40 flex items-center gap-1.5"
              >
                <span>Proceed to 500 LKR Advance</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 4 && (
              <button
                type="button"
                disabled={isSubmitting || isProcessingPayment || !cardNumber.trim() || !cardExpiry.trim()}
                onClick={handlePayAndBook}
                className="px-6 py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-glow-gold disabled:opacity-40 flex items-center gap-2"
              >
                {isProcessingPayment ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-salon-950 border-t-transparent rounded-full animate-spin" />
                    <span>Processing LKR 500...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Pay 500 LKR & Confirm Booking</span>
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

