import React from 'react';
import { User, Phone, MessageSquare, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react';
import { Service, StaffMember } from '../../types';
import { format } from 'date-fns';

interface CustomerDetailsFormProps {
  customerName: string;
  onChangeName: (val: string) => void;
  customerPhone: string;
  onChangePhone: (val: string) => void;
  notes: string;
  onChangeNotes: (val: string) => void;
  selectedService: Service;
  selectedStaff: StaffMember | null;
  selectedTimeIso: string;
  isSubmitting: boolean;
  errorMessage?: string;
  onSubmit: (e: React.FormEvent) => void;
}

export const CustomerDetailsForm: React.FC<CustomerDetailsFormProps> = ({
  customerName,
  onChangeName,
  customerPhone,
  onChangePhone,
  notes,
  onChangeNotes,
  selectedService,
  selectedStaff,
  selectedTimeIso,
  isSubmitting,
  errorMessage,
  onSubmit,
}) => {
  const slotDate = new Date(selectedTimeIso);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
      
      {/* Form Input Columns */}
      <div className="lg:col-span-2 space-y-5">
        <div className="glass-panel rounded-2xl p-6 border border-salon-800 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-salon-800">
            <User className="w-4 h-4 text-gold-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              Guest Contact & Preferences
            </h3>
          </div>

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Full Name */}
          <div>
            <label className="block text-xs font-semibold text-salon-300 mb-1.5 uppercase tracking-wider">
              Full Legal / Preferred Name <span className="text-gold-400">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => onChangeName(e.target.value)}
                placeholder="e.g. Eleanor Vance"
                className="w-full px-4 py-3 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 placeholder-salon-600 focus:outline-none focus:border-gold-400 focus:ring-1 focus:ring-gold-400 text-sm transition-all"
              />
              <User className="w-4 h-4 text-salon-500 absolute right-3.5 top-3.5" />
            </div>
          </div>

          {/* Phone Number with WhatsApp Support */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-salon-300 uppercase tracking-wider">
                Mobile Number (WhatsApp Enabled) <span className="text-gold-400">*</span>
              </label>
              <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                Instant WhatsApp Confirmation
              </span>
            </div>
            <div className="relative">
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => onChangePhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full px-4 py-3 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 placeholder-salon-600 focus:outline-none focus:border-gold-400 focus:ring-1 focus:ring-gold-400 text-sm transition-all"
              />
              <Phone className="w-4 h-4 text-salon-500 absolute right-3.5 top-3.5" />
            </div>
            <p className="text-[11px] text-salon-500 mt-1">
              Used strictly for automated calendar confirmations, reminder alerts, and concierge updates.
            </p>
          </div>

          {/* Special Requests / Notes */}
          <div>
            <label className="block text-xs font-semibold text-salon-300 mb-1.5 uppercase tracking-wider">
              Special Requests or Notes (Optional)
            </label>
            <div className="relative">
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => onChangeNotes(e.target.value)}
                placeholder="Allergies, preferred beverages (Champagne / Espresso), tone preferences, silence request, etc."
                className="w-full px-4 py-3 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 placeholder-salon-600 focus:outline-none focus:border-gold-400 focus:ring-1 focus:ring-gold-400 text-sm transition-all resize-none"
              />
              <MessageSquare className="w-4 h-4 text-salon-500 absolute right-3.5 top-3.5" />
            </div>
          </div>
        </div>
      </div>

      {/* Booking Summary Sidebar Card */}
      <div className="lg:col-span-1">
        <div className="glass-panel rounded-2xl p-6 border border-gold-500/30 space-y-4 sticky top-28 shadow-glow-gold">
          <div className="flex items-center gap-2 pb-3 border-b border-salon-800">
            <Sparkles className="w-4 h-4 text-gold-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              Reservation Summary
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-salon-400 block mb-0.5">Experience:</span>
              <p className="text-sm font-bold text-slate-100">{selectedService.name}</p>
              <p className="text-salon-400">{selectedService.durationMinutes} min session</p>
            </div>

            <div className="border-t border-salon-800/80 pt-2.5">
              <span className="text-salon-400 block mb-0.5">Master Specialist:</span>
              <p className="text-sm font-semibold text-gold-300">
                {selectedStaff ? selectedStaff.name : 'Any Available Specialist'}
              </p>
            </div>

            <div className="border-t border-salon-800/80 pt-2.5">
              <span className="text-salon-400 block mb-0.5">Allocated Time:</span>
              <p className="text-sm font-semibold text-slate-100">
                {format(slotDate, 'EEEE, MMMM d, yyyy')}
              </p>
              <p className="text-emerald-400 font-bold text-xs mt-0.5">
                {format(slotDate, 'hh:mm a')}
              </p>
            </div>

            <div className="border-t border-salon-800/80 pt-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-salon-400">
                <span>Service Fee:</span>
                <span className="font-semibold text-slate-200">LKR {selectedService.price.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-emerald-400 font-bold">
                <span>Advance Required:</span>
                <span>LKR 500</span>
              </div>
              <div className="flex items-center justify-between text-xs text-salon-400">
                <span>Balance at Salon:</span>
                <span className="font-semibold text-slate-200">LKR {Math.max(0, selectedService.price - 500).toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={onSubmit}
              disabled={isSubmitting || !customerName.trim() || !customerPhone.trim()}
              className="w-full py-3.5 px-4 rounded-xl gold-gradient-button text-salon-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-salon-950 border-t-transparent rounded-full animate-spin" />
                  <span>Locking Slot & Reserving...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Confirm Reservation</span>
                </>
              )}
            </button>
            <p className="text-[10px] text-center text-salon-500 mt-2.5">
              Atomic deterministic slot locking guarantees zero double-bookings.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
};
