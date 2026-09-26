import React, { useState } from 'react';
import { 
  CheckCircle, 
  Copy, 
  Check, 
  Calendar as CalendarIcon, 
  MessageCircle, 
  Sparkles, 
  Clock, 
  User, 
  X 
} from 'lucide-react';
import { format } from 'date-fns';
import { bookingService } from '../../services/bookingService';

interface BookingConfirmationModalProps {
  confirmationId: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  servicePrice: number;
  staffName: string;
  startTimeIso: string;
  endTimeIso: string;
  onClose: () => void;
  onNewBooking: () => void;
}

export const BookingConfirmationModal: React.FC<BookingConfirmationModalProps> = ({
  confirmationId,
  customerName,
  customerPhone,
  serviceName,
  servicePrice,
  staffName,
  startTimeIso,
  endTimeIso,
  onClose,
  onNewBooking,
}) => {
  const [copied, setCopied] = useState(false);

  const startTime = new Date(startTimeIso);
  const endTime = new Date(endTimeIso);

  const handleCopy = () => {
    navigator.clipboard.writeText(confirmationId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const whatsAppLink = bookingService.buildWhatsAppChatLink(customerPhone, {
    customerName,
    serviceName,
    staffName,
    startTimeIso,
    confirmationId,
  });

  const handleDownloadCalendar = () => {
    bookingService.downloadCalendarIcs({
      id: confirmationId,
      customerName,
      customerPhone,
      serviceId: '',
      serviceName,
      servicePrice,
      totalServicePrice: servicePrice,
      durationMinutes: Math.round((endTime.getTime() - startTime.getTime()) / 60000),
      staffId: '',
      staffName,
      startTime: startTimeIso,
      endTime: endTimeIso,
      status: 'confirmed',
      bookingChannel: 'web',
      depositAmount: 500,
      paymentStatus: 'paid',
      advanceAmount: 500,
      advancePaymentStatus: 'paid',
      remainingBalance: Math.max(0, servicePrice - 500),
      createdAt: new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-salon-950/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg rounded-3xl p-6 sm:p-8 bg-salon-900/95 border border-gold-500/40 shadow-2xl shadow-gold-500/10 text-slate-100 overflow-hidden">
        
        {/* Background glow ornament */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-gold-500/10 rounded-full blur-3xl -z-10" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-salon-400 hover:text-white hover:bg-salon-800/60 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Icon */}
        <div className="text-center space-y-3">
          <div className="inline-flex p-3.5 rounded-2xl bg-gold-500/15 border border-gold-500/40 text-gold-300 shadow-glow-gold">
            <Sparkles className="w-8 h-8" />
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold gold-gradient-text">
            Reservation Confirmed
          </h2>
          <p className="text-xs text-salon-300 max-w-sm mx-auto">
            Your appointment has been locked and registered in the salon calendar.
          </p>
        </div>

        {/* Reference Badge */}
        <div className="mt-6 p-4 rounded-2xl bg-salon-950/90 border border-salon-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-salon-400 uppercase tracking-wider block">
              Confirmation Reference
            </span>
            <span className="font-mono text-sm font-bold text-gold-300 tracking-wider">
              {confirmationId}
            </span>
          </div>

          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-salon-800 hover:bg-salon-700 text-xs text-slate-200 border border-salon-700 transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400 font-semibold">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-salon-400" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        {/* Appointment Details Grid */}
        <div className="mt-5 space-y-2.5 text-xs">
          <div className="p-3.5 rounded-xl bg-salon-850/60 border border-salon-800 flex items-center justify-between">
            <span className="text-salon-400">Experience</span>
            <span className="font-bold text-slate-100">{serviceName}</span>
          </div>

          <div className="p-3.5 rounded-xl bg-salon-850/60 border border-salon-800 flex items-center justify-between">
            <span className="text-salon-400">Master Specialist</span>
            <span className="font-semibold text-gold-300">{staffName}</span>
          </div>

          <div className="p-3.5 rounded-xl bg-salon-850/60 border border-salon-800 flex items-center justify-between">
            <span className="text-salon-400">Date & Time</span>
            <span className="font-semibold text-slate-100">
              {format(startTime, 'EEE, MMM d')} at {format(startTime, 'hh:mm a')}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-salon-850/60 border border-salon-800 flex items-center justify-between">
            <span className="text-salon-400">Advance Paid</span>
            <span className="font-bold text-emerald-400">LKR 500 (Online Card)</span>
          </div>

          <div className="p-3.5 rounded-xl bg-salon-850/60 border border-salon-800 flex items-center justify-between">
            <span className="text-salon-400">Balance at Salon</span>
            <span className="font-bold text-gold-300">
              LKR {Math.max(0, servicePrice - 500).toLocaleString()}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-salon-850/60 border border-salon-800 flex items-center justify-between">
            <span className="text-salon-400">Client Contact</span>
            <span className="font-semibold text-slate-100">{customerName} ({customerPhone})</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 space-y-2.5">
          {/* WhatsApp Direct Confirmation Button */}
          <a
            href={whatsAppLink}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-glow-emerald transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Open WhatsApp Confirmation Receipt</span>
          </a>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleDownloadCalendar}
              className="py-2.5 px-3 rounded-xl bg-salon-800 hover:bg-salon-750 text-slate-200 border border-salon-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <CalendarIcon className="w-3.5 h-3.5 text-gold-400" />
              <span>Add to Calendar (.ics)</span>
            </button>

            <button
              onClick={onNewBooking}
              className="py-2.5 px-3 rounded-xl bg-gold-500/15 hover:bg-gold-500/25 text-gold-300 border border-gold-500/40 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Book Another</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
