import React, { useState, useEffect } from 'react';
import { Service, StaffMember, ServiceCategory } from '../types';
import { bookingService } from '../services/bookingService';
import { BookingModal } from '../components/booking/BookingModal';
import { 
  Sparkles, 
  Calendar, 
  Clock, 
  Star, 
  MessageCircle, 
  ChevronRight,
  ShieldCheck
} from 'lucide-react';

const CATEGORIES: { key: ServiceCategory | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'hair', label: 'Hair' },
  { key: 'grooming', label: 'Beard' },
  { key: 'color', label: 'Color' },
  { key: 'facial', label: 'Facial' },
  { key: 'spa', label: 'Spa' },
  { key: 'packages', label: 'VIP' },
];

export const CustomerBookingPage: React.FC = () => {
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [activeCategory, setActiveCategory] = useState<ServiceCategory | 'all'>('all');

  // Modal control
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);

  useEffect(() => {
    const refreshData = () => {
      setServices(bookingService.getServices());
      setStaff(bookingService.getStaff());
    };
    refreshData();
    const unsub = bookingService.subscribe(refreshData);
    return () => unsub();
  }, []);

  const handleOpenBooking = (serviceId?: string, staffId?: string) => {
    setSelectedServiceId(serviceId || null);
    setSelectedStaffId(staffId || null);
    setIsModalOpen(true);
  };

  const filteredServices = services.filter((s) => {
    if (activeCategory === 'all') return true;
    return s.category === activeCategory;
  });

  return (
    <div className="min-h-[calc(100vh-80px)] space-y-8 sm:space-y-12 pb-24 sm:pb-16 animate-fade-in">
      
      {/* 1. COMPACT HERO */}
      <section className="pt-6 sm:pt-10 px-4 max-w-3xl mx-auto text-center space-y-3 sm:space-y-4">
        <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight gold-gradient-text">
          AURA Haute Salon
        </h1>
        <p className="text-xs sm:text-sm text-salon-300 max-w-md mx-auto leading-relaxed">
          Bespoke hair design, beard grooming, and facial esthetics. Reserve your private session in seconds.
        </p>

        {/* Action Buttons */}
        <div className="flex items-center justify-center gap-2.5 pt-1">
          <button
            onClick={() => handleOpenBooking()}
            className="flex items-center gap-1.5 px-6 py-3 rounded-2xl gold-gradient-button text-salon-950 font-bold text-xs sm:text-sm shadow-glow-gold transition-all"
          >
            <Calendar className="w-4 h-4" />
            <span>Book Appointment</span>
          </button>

          <a
            href="https://wa.me/94771234567?text=Hello%20AURA%20Salon%2C%20I%20would%20like%20to%20reserve%20a%20session"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs sm:text-sm font-semibold"
          >
            <MessageCircle className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">WhatsApp</span>
          </a>
        </div>

        {/* 500 LKR Advance Notice Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gold-500/10 border border-gold-500/30 text-[11px] sm:text-xs text-gold-300 shadow-sm mx-auto">
          <Sparkles className="w-3.5 h-3.5 text-gold-400 shrink-0" />
          <span>Lock your preferred slot with only a <strong>500 LKR Advance Deposit</strong></span>
        </div>
      </section>

      {/* 2. SERVICES LIST WITH SIMPLE CARDS */}
      <section className="max-w-4xl mx-auto px-4 space-y-4">
        
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              onClick={() => setActiveCategory(cat.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                activeCategory === cat.key
                  ? 'bg-gold-500 text-salon-950 font-bold shadow-glow-gold'
                  : 'bg-salon-900 text-salon-400 hover:text-white border border-salon-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Clean Service Cards (Optimized for Mobile) */}
        <div className="space-y-2.5">
          {filteredServices.map((service) => (
            <div
              key={service.id}
              onClick={() => handleOpenBooking(service.id)}
              className="glass-panel rounded-2xl p-4 border border-salon-800 hover:border-gold-500/40 transition-all flex items-center justify-between gap-3 cursor-pointer group active:scale-[0.99]"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-sm sm:text-base font-bold text-slate-100 group-hover:text-gold-200 transition-colors truncate">
                    {service.name}
                  </h3>
                  {service.featured && (
                    <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-gold-500/15 text-gold-300 text-[10px] font-semibold border border-gold-500/30 shrink-0">
                      Popular
                    </span>
                  )}
                </div>

                <p className="text-xs text-salon-400 mt-0.5 line-clamp-1">
                  {service.description}
                </p>

                <div className="flex items-center gap-3 text-[11px] text-salon-500 mt-1.5">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-gold-400" />
                    {service.durationMinutes} mins
                  </span>
                  <span className="uppercase text-[10px] tracking-wider text-salon-500">
                    {service.category}
                  </span>
                  <span className="text-[10px] text-gold-400/80">
                    LKR 500 advance
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <span className="font-serif text-base sm:text-lg font-bold gold-gradient-text block">
                    LKR {service.price.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-salon-400 block sm:hidden">
                    500 adv.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenBooking(service.id);
                  }}
                  className="px-3 py-1.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-sm flex items-center gap-1"
                >
                  <span>Book</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. STYLISTS ROSTER (COMPACT HORIZONTAL STRIP) */}
      <section className="max-w-4xl mx-auto px-4 space-y-3">
        <h2 className="font-serif text-base font-bold text-slate-200">
          Master Stylists
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {staff.map((member) => (
            <div
              key={member.id}
              onClick={() => handleOpenBooking(undefined, member.id)}
              className="glass-panel rounded-2xl p-3 border border-salon-800 text-center space-y-1.5 cursor-pointer hover:border-gold-500/40 transition-all active:scale-[0.98]"
            >
              <img
                src={member.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'}
                alt={member.name}
                className="w-12 h-12 rounded-full mx-auto object-cover border border-gold-500/30"
              />
              <h4 className="text-xs font-bold text-slate-100 truncate">{member.name}</h4>
              <p className="text-[10px] text-gold-400 truncate">{member.title.split('&')[0]}</p>
              <span className="inline-block text-[10px] text-salon-400">★ {member.rating}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 4. MOBILE STICKY BOTTOM BAR */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 p-3 bg-salon-950/90 backdrop-blur-lg border-t border-salon-800">
        <button
          onClick={() => handleOpenBooking()}
          className="w-full py-3.5 px-4 rounded-2xl gold-gradient-button text-salon-950 font-bold text-sm shadow-glow-gold flex items-center justify-center gap-2"
        >
          <Calendar className="w-4 h-4" />
          <span>Book Appointment</span>
        </button>
      </div>

      {/* POPUP MODAL INSTANCE */}
      <BookingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        preselectedServiceId={selectedServiceId}
        preselectedStaffId={selectedStaffId}
      />

    </div>
  );
};
