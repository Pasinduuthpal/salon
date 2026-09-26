import React from 'react';
import { TimeSlot } from '../../types';
import { Calendar as CalendarIcon, Clock, Sun, Sunset, Moon, Lock, CheckCircle2 } from 'lucide-react';
import { format, addDays, isSameDay } from 'date-fns';

interface DateTimeSlotPickerProps {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  slots: TimeSlot[];
  selectedTimeIso: string | null;
  onSelectTimeSlot: (timeIso: string) => void;
  isLoadingSlots?: boolean;
}

export const DateTimeSlotPicker: React.FC<DateTimeSlotPickerProps> = ({
  selectedDate,
  onSelectDate,
  slots,
  selectedTimeIso,
  onSelectTimeSlot,
  isLoadingSlots = false,
}) => {
  // Generate next 14 days
  const today = new Date();
  const nextDays = Array.from({ length: 14 }, (_, i) => addDays(today, i));

  const morningSlots = slots.filter((s) => s.period === 'morning');
  const afternoonSlots = slots.filter((s) => s.period === 'afternoon');
  const eveningSlots = slots.filter((s) => s.period === 'evening');

  const availableCount = slots.filter((s) => s.isAvailable).length;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Date Carousel */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-200">
            <CalendarIcon className="w-4 h-4 text-gold-400" />
            <span>Select Date</span>
          </label>
          <span className="text-xs text-gold-400 font-medium">
            {format(selectedDate, 'EEEE, MMMM d, yyyy')}
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {nextDays.map((day, index) => {
            const isSelected = isSameDay(day, selectedDate);
            const isToday = isSameDay(day, today);

            return (
              <button
                key={index}
                onClick={() => onSelectDate(day)}
                className={`flex flex-col items-center justify-center min-w-[76px] py-3 px-2 rounded-2xl border transition-all duration-200 shrink-0 ${
                  isSelected
                    ? 'bg-gold-500 text-salon-950 font-bold border-gold-400 shadow-glow-gold scale-105'
                    : 'glass-panel text-slate-300 hover:text-white hover:border-gold-500/30'
                }`}
              >
                <span className={`text-[10px] uppercase tracking-wider font-semibold ${isSelected ? 'text-salon-950' : 'text-salon-400'}`}>
                  {isToday ? 'Today' : format(day, 'EEE')}
                </span>
                <span className="text-xl font-bold font-serif my-0.5">
                  {format(day, 'd')}
                </span>
                <span className={`text-[10px] font-medium ${isSelected ? 'text-salon-950/80' : 'text-salon-400'}`}>
                  {format(day, 'MMM')}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Time Slots Section */}
      <div className="glass-panel rounded-2xl p-6 border border-salon-800">
        <div className="flex items-center justify-between mb-5 border-b border-salon-800 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-gold-400" />
            <span className="text-sm font-semibold text-slate-200">Available Time Windows</span>
          </div>

          <span className="text-xs px-2.5 py-1 rounded-full bg-salon-800 text-gold-300 font-medium border border-gold-500/20">
            {availableCount} slots available
          </span>
        </div>

        {isLoadingSlots ? (
          <div className="py-12 text-center text-salon-400 animate-pulse">
            Computing stylist working hours & deterministic slot locks...
          </div>
        ) : slots.length === 0 ? (
          <div className="py-12 text-center text-salon-400">
            No schedule openings available for this date. Please select another date.
          </div>
        ) : (
          <div className="space-y-6">
            {/* Morning Section */}
            {morningSlots.length > 0 && (
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-gold-400 uppercase tracking-wider mb-3">
                  <Sun className="w-3.5 h-3.5" />
                  <span>Morning Session (09:00 AM - 12:00 PM)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {morningSlots.map((slot) => (
                    <SlotButton
                      key={slot.timeIso}
                      slot={slot}
                      isSelected={selectedTimeIso === slot.timeIso}
                      onSelect={() => onSelectTimeSlot(slot.timeIso)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Afternoon Section */}
            {afternoonSlots.length > 0 && (
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 uppercase tracking-wider mb-3">
                  <Sunset className="w-3.5 h-3.5" />
                  <span>Afternoon Session (12:00 PM - 05:00 PM)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {afternoonSlots.map((slot) => (
                    <SlotButton
                      key={slot.timeIso}
                      slot={slot}
                      isSelected={selectedTimeIso === slot.timeIso}
                      onSelect={() => onSelectTimeSlot(slot.timeIso)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Evening Section */}
            {eveningSlots.length > 0 && (
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-3">
                  <Moon className="w-3.5 h-3.5" />
                  <span>Evening Session (05:00 PM - 07:00 PM)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {eveningSlots.map((slot) => (
                    <SlotButton
                      key={slot.timeIso}
                      slot={slot}
                      isSelected={selectedTimeIso === slot.timeIso}
                      onSelect={() => onSelectTimeSlot(slot.timeIso)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface SlotButtonProps {
  slot: TimeSlot;
  isSelected: boolean;
  onSelect: () => void;
}

const SlotButton: React.FC<SlotButtonProps> = ({ slot, isSelected, onSelect }) => {
  if (!slot.isAvailable) {
    return (
      <div
        title={slot.lockReason || 'Unavailable'}
        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-salon-900/40 border border-salon-800/40 text-salon-600 text-xs font-medium cursor-not-allowed select-none opacity-60"
      >
        <span>{slot.displayTime}</span>
        <Lock className="w-3 h-3 text-salon-600" />
      </div>
    );
  }

  return (
    <button
      onClick={onSelect}
      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all duration-200 ${
        isSelected
          ? 'bg-gold-500 text-salon-950 border-gold-400 shadow-glow-gold scale-[1.02]'
          : 'bg-salon-900/90 text-slate-200 border-salon-700/80 hover:border-gold-500/50 hover:bg-salon-800/90'
      }`}
    >
      <span>{slot.displayTime}</span>
      {isSelected ? (
        <CheckCircle2 className="w-3.5 h-3.5 font-bold" />
      ) : (
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
      )}
    </button>
  );
};
