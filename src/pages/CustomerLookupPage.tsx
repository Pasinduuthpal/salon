import React, { useState } from 'react';
import { Appointment } from '../types';
import { bookingService } from '../services/bookingService';
import { Search, Calendar as CalendarIcon, MessageCircle, AlertCircle, Trash2 } from 'lucide-react';
import { format } from 'date-fns';

export const CustomerLookupPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<Appointment[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [cancelFeedback, setCancelFeedback] = useState<string | null>(null);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    const queryClean = searchQuery.trim().toLowerCase();
    
    let found = bookingService.getAppointments().filter((appt) => {
      const matchId = appt.id.toLowerCase().includes(queryClean) || 
        (appt.referenceNumber && appt.referenceNumber.toLowerCase().includes(queryClean));
      const matchPhone = appt.customerPhone.replace(/[^0-9]/g, '').includes(queryClean.replace(/[^0-9]/g, ''));
      const matchName = appt.customerName.toLowerCase().includes(queryClean);
      return matchId || matchPhone || matchName;
    });

    setResults(found);
    setHasSearched(true);
  };

  const handleCancel = async (apptId: string) => {
    const result = await bookingService.cancelAppointment(apptId, 'Customer cancelled online');
    if (result.success) {
      setCancelFeedback('Appointment cancelled successfully.');
      setResults((prev) =>
        prev.map((a) => (a.id === apptId ? { ...a, status: 'cancelled' } : a))
      );
      setTimeout(() => setCancelFeedback(null), 3000);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] py-6 px-4 max-w-lg mx-auto space-y-5 animate-fade-in depth-bg">
      
      <div className="text-center space-y-1 animate-stagger-up stagger-1">
        <h1 className="font-serif text-2xl font-bold gold-gradient-text">
          My Bookings
        </h1>
        <p className="text-xs text-[var(--theme-text-muted)]">
          Find your appointment by phone number or reference code.
        </p>
      </div>

      {/* Search Input */}
      <form onSubmit={handleSearch} className="relative animate-stagger-up stagger-2">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Phone (e.g. 077 234 5678) or Booking Ref ID"
          className="w-full pl-4 pr-20 py-3 rounded-2xl bg-[var(--theme-card)] border border-[var(--theme-border)] text-[var(--theme-text)] placeholder-[var(--theme-text-muted-subtle)] text-xs focus:outline-none focus:border-[var(--theme-border-focus)]"
        />
        <button
          type="submit"
          className="absolute right-1.5 top-1.5 bottom-1.5 px-4 rounded-xl [background-image:linear-gradient(135deg,#dfbc4b_0%,#c49927_50%,#a47c17_100%)] text-salon-950 font-bold text-xs shadow-[var(--theme-focus-shadow)]"
        >
          Find
        </button>
      </form>

      {cancelFeedback && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs text-center animate-stagger-up stagger-3">
          {cancelFeedback}
        </div>
      )}

      {/* Results */}
      <div className="space-y-3">
        {hasSearched && results.length === 0 ? (
          <div className="p-8 text-center text-[var(--theme-text-muted)] text-xs glass-elevated rounded-2xl float-shadow animate-stagger-up stagger-4">
            <AlertCircle className="w-6 h-6 text-[var(--theme-text-muted-subtle)] mx-auto mb-2" />
            No bookings found for "{searchQuery}".
          </div>
        ) : (
          results.map((appt, idx) => {
            const startDate = new Date(appt.startTime);
            const isCancelled = appt.status === 'cancelled';

            return (
              <div
                key={appt.id}
                className={`glass-elevated rounded-2xl p-4 border border-[var(--theme-border)] space-y-3 text-xs float-shadow animate-stagger-up stagger-${idx + 5}`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-[var(--theme-text)] text-sm">{appt.serviceName}</h3>
                    <p className="text-[var(--theme-text-muted)] text-[11px]">with {appt.staffName}</p>
                    <span className="font-mono text-[10px] text-[var(--theme-accent)] font-bold">Ref: {appt.referenceNumber || appt.id}</span>
                  </div>

                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    isCancelled ? 'bg-rose-500/15 text-rose-400' : 'bg-emerald-500/15 text-emerald-400'
                  }`}>
                    {appt.status}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-[var(--theme-bg-secondary)]/50 text-[var(--theme-text-secondary)] text-xs space-y-1.5">
                  <div>
                    {format(startDate, 'EEEE, MMMM d, yyyy')} at <strong className="text-[var(--theme-accent)]">{format(startDate, 'hh:mm a')}</strong>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[var(--theme-border)]/60">
                    <span className="text-emerald-400 font-semibold">
                      Advance: LKR {appt.advanceAmount || appt.depositAmount || 0} ({appt.advancePaymentStatus === 'paid' ? 'Paid' : 'Pending'})
                    </span>
                    <span className="text-[var(--theme-text-muted-subtle)]">
                      Balance Due: <strong>LKR {(appt.remainingBalance !== undefined ? appt.remainingBalance : Math.max(0, (appt.servicePrice || 0) - (appt.advanceAmount || 0))).toLocaleString()}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <a
                    href={bookingService.buildWhatsAppChatLink(appt.customerPhone, {
                      customerName: appt.customerName,
                      serviceName: appt.serviceName,
                      staffName: appt.staffName,
                      startTimeIso: appt.startTime,
                      confirmationId: appt.referenceNumber || appt.id,
                      referenceNumber: appt.referenceNumber || appt.id,
                      servicePrice: appt.servicePrice,
                      advanceAmount: appt.advanceAmount || appt.depositAmount || 0,
                      remainingBalance: appt.remainingBalance,
                      transactionId: appt.advanceTransactionId,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-emerald-400 hover:underline text-xs font-medium"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp Support</span>
                  </a>

                  {!isCancelled && (
                    <button
                      onClick={() => handleCancel(appt.id)}
                      className="text-rose-400 hover:text-rose-300 text-xs flex items-center gap-1 font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

    </div>
  );
};
