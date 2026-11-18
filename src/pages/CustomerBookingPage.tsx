import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Service, StaffMember, ServiceCategory, Tenant } from '../types';
import { bookingService } from '../services/bookingService';
import { BookingModal } from '../components/booking/BookingModal';
import { 
  Calendar, 
  Clock, 
  Star, 
  MessageCircle, 
  ChevronRight, 
  MapPin, 
  Phone, 
  CreditCard, 
  CheckCircle2, 
  Crown,
  Sparkles,
  Scissors,
  ArrowRight,
  ExternalLink
} from 'lucide-react';

// Clear, focused categories for Salon Tharunya & Academy
const FOCUSED_CATEGORIES: { key: string; label: string; filterFn: (s: Service) => boolean }[] = [
  { key: 'all', label: 'All Services', filterFn: () => true },
  { key: 'ladies', label: '💇‍♀️ Ladies Hair & Treatments', filterFn: (s) => (s.category === 'hair' || s.category === 'color' || s.category === 'spa') && !s.id.includes('gents') && !s.id.includes('pedicure') },
  { key: 'facial', label: '🧖‍♀️ Facials (Dreamron / Derma Pro / Gold)', filterFn: (s) => s.category === 'facial' || s.category === 'bridal' },
  { key: 'gents', label: '💇‍♂️ Gents Services', filterFn: (s) => s.category === 'grooming' || s.id.includes('gents') },
  { key: 'footcare', label: '🦶 Foot Care (Unisex)', filterFn: (s) => s.id.includes('pedicure') },
];

export const CustomerBookingPage: React.FC = () => {
  const { salonSlug } = useParams<{ salonSlug?: string }>();
  const navigate = useNavigate();

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [currentTenant, setCurrentTenant] = useState<Tenant>(bookingService.getActiveTenant());
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [activeCategoryKey, setActiveCategoryKey] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);

  // Modal control
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);

  // Sync tenant from route or active state
  useEffect(() => {
    const allTenants = bookingService.getTenants();
    setTenants(allTenants);

    if (salonSlug) {
      const matched = bookingService.getTenantBySlug(salonSlug);
      if (matched) {
        bookingService.setActiveTenant(matched.id);
        setCurrentTenant(matched);
      }
    } else {
      const active = bookingService.getActiveTenant();
      setCurrentTenant(active);
    }
    setIsLoading(false);
  }, [salonSlug]);

  // Load services and staff for active tenant
  useEffect(() => {
    const refreshData = () => {
      const active = bookingService.getActiveTenant();
      setCurrentTenant(active);
      setServices(bookingService.getServices());
      setStaff(bookingService.getStaff());
    };

    refreshData();
    setIsLoading(false);
    const unsub = bookingService.subscribe(refreshData);
    return () => unsub();
  }, [currentTenant.id]);

  const handleOpenBooking = (serviceId?: string, staffId?: string) => {
    setSelectedServiceId(serviceId || null);
    setSelectedStaffId(staffId || null);
    setIsModalOpen(true);
  };

  const currentCategory = FOCUSED_CATEGORIES.find((c) => c.key === activeCategoryKey) || FOCUSED_CATEGORIES[0];
  const filteredServices = services.filter(currentCategory.filterFn);

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-70px)] flex flex-col items-center justify-center pt-20 pb-24 space-y-6 animate-fade-in">
        <div className="w-16 h-16 rounded-full border-4 border-salon-800 border-t-gold-500 animate-spin mx-auto mb-4" />
        <p className="text-sm text-salon-400 font-medium animate-pulse-subtle">Loading salon experience...</p>
        <div className="w-full max-w-md space-y-3">
          <div className="h-4 bg-salon-800/50 rounded w-3/4" />
          <div className="h-3 bg-salon-800/50 rounded w-1/2" />
          <div className="h-4 bg-salon-800/50 rounded w-full" />
          <div className="h-3 bg-salon-800/50 rounded w-2/3" />
          <div className="h-4 bg-salon-800/50 rounded w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-70px)] space-y-12 pb-24 sm:pb-20 animate-fade-in">
      
      {/* 1. HERO SECTION: CLEAN, ELEGANT, DIRECT */}
      <section className="pt-8 sm:pt-12 px-4 max-w-2xl mx-auto text-center space-y-5">
        
        {/* Salon Logo */}
        {currentTenant.logoUrl && (
          <div className="relative mx-auto w-28 sm:w-32 h-28 sm:h-32 group">
            <div className="absolute -inset-1.5 rounded-3xl bg-gradient-to-r from-gold-500/30 via-gold-300/40 to-gold-500/30 blur-md opacity-70 group-hover:opacity-100 transition duration-500"></div>
            <div className="relative w-full h-full rounded-2xl overflow-hidden border border-gold-500/50 shadow-glow-gold bg-salon-950 p-1">
              <img
                src={currentTenant.logoUrl}
                alt={currentTenant.name}
                className="w-full h-full object-cover rounded-xl"
              />
            </div>
          </div>
        )}

        {/* Salon Title & Tagline */}
        <div className="space-y-1.5">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-wider gold-gradient-text uppercase">
            {currentTenant.name}
          </h1>
          <p className="text-xs sm:text-sm font-medium tracking-widest text-gold-400 uppercase">
            {currentTenant.tagline || 'Beauty, Hair & Bridal Salon'}
          </p>
        </div>

        <p className="text-xs sm:text-sm text-salon-300 max-w-md mx-auto leading-relaxed">
          {currentTenant.description || 'Premier beauty, hair styling, bridal dressing & academy training in Minuwangoda, Sri Lanka.'}
        </p>

        {/* Primary Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            onClick={() => handleOpenBooking()}
            className="flex items-center gap-2 px-7 py-3.5 rounded-2xl gold-gradient-button text-salon-950 font-bold text-sm shadow-glow-gold transition-all hover:scale-[1.02] active:scale-95"
          >
            <Calendar className="w-4 h-4" />
            <span>Book an Appointment</span>
          </button>

          {currentTenant.phone && (
            <a
              href={`https://wa.me/${currentTenant.phone.replace(/[^0-9]/g, '')}?text=Hello%20${encodeURIComponent(currentTenant.name)}%2C%20I%20would%20like%20to%20inquire%20about%20booking%20an%20appointment`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-sm font-semibold transition-all"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>WhatsApp: 074 210 9036</span>
            </a>
          )}
        </div>

        {/* Location & Opening Hours Strip with Google Maps link */}
        <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-salon-400 pt-2 border-t border-salon-800/60 max-w-xl mx-auto">
          {currentTenant.address && (
            <a
              href={currentTenant.mapsUrl || 'https://maps.app.goo.gl/kY2PKu7NKHVrQysd7'}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-gold-300 hover:text-gold-200 transition-colors font-medium group"
              title="Open location in Google Maps"
            >
              <MapPin className="w-3.5 h-3.5 text-gold-400 shrink-0 group-hover:scale-110 transition-transform" />
              <span className="underline underline-offset-2">{currentTenant.address}</span>
              <ExternalLink className="w-3 h-3 text-gold-400/80" />
            </a>
          )}
          <span className="flex items-center gap-1.5 text-salon-400">
            <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Tue – Sun: 9:00 AM – 7:00 PM (Monday Closed)</span>
          </span>
        </div>
      </section>

      {/* 2. SIMPLE 3-STEP GUIDE */}
      <section className="max-w-3xl mx-auto px-4">
        <div className="glass-panel rounded-2xl p-4 sm:p-5 border border-salon-800/80">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center sm:text-left">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full gold-gradient-bg text-salon-950 font-bold text-xs flex items-center justify-center shrink-0">
                1
              </div>
              <div>
                <p className="text-xs font-bold text-slate-200">Select Specialist or Service</p>
                <p className="text-[11px] text-salon-400">Ladies hair, facial, or gents</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-salon-800 text-gold-300 font-bold text-xs flex items-center justify-center shrink-0 border border-gold-500/30">
                2
              </div>
              <div>
                <p className="text-xs font-bold text-slate-200">Pick Date & Time</p>
                <p className="text-[11px] text-salon-400">Live available salon slots</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-salon-800 text-emerald-400 font-bold text-xs flex items-center justify-center shrink-0 border border-emerald-500/30">
                3
              </div>
              <div>
                <p className="text-xs font-bold text-slate-200">Instant Confirmation</p>
                <p className="text-[11px] text-salon-400">Pay at salon or advance lock</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. MEET OUR TWO MASTER STYLISTS */}
      <section className="max-w-3xl mx-auto px-4 space-y-4">
        <div className="text-center sm:text-left">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-slate-100 flex items-center justify-center sm:justify-start gap-2">
            <span>Our Master Stylists</span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-gold-500/15 text-gold-300 border border-gold-500/30 font-sans font-semibold">
              2 Dedicated Artists
            </span>
          </h2>
          <p className="text-xs text-salon-400 mt-1">
            Book directly with Tharunya or Milinda for personalized salon care.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {staff.map((member) => (
            <div
              key={member.id}
              className="glass-panel rounded-2xl p-5 border border-salon-800 hover:border-gold-500/40 transition-all flex flex-col justify-between space-y-4 group"
            >
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden bg-salon-800 border-2 border-gold-500/40 group-hover:border-gold-400 transition-colors shadow-sm">
                    <img
                      src={member.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'}
                      alt={member.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="absolute -bottom-1 -right-1 bg-salon-950 px-1.5 py-0.2 rounded border border-gold-500/40 flex items-center gap-0.5 text-[10px] text-gold-300 font-bold">
                    <Star className="w-2.5 h-2.5 fill-gold-400 text-gold-400" />
                    <span>{member.rating}</span>
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="font-serif text-base font-bold text-slate-100 group-hover:text-gold-200 transition-colors truncate">
                      {member.name}
                    </h3>
                    <span className={`text-[9px] px-2 py-0.5 rounded-full font-semibold border ${
                      member.gender === 'female' 
                        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30' 
                        : 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                    }`}>
                      {member.gender === 'female' ? 'Female Stylist' : 'Male Stylist'}
                    </span>
                  </div>

                  <p className="text-xs text-gold-400/90 font-medium mt-0.5 truncate">
                    {member.title}
                  </p>
                  <p className="text-[11px] text-salon-400 mt-1 line-clamp-2 leading-relaxed">
                    {member.bio}
                  </p>
                </div>
              </div>

              {/* Action Button */}
              <button
                onClick={() => handleOpenBooking(undefined, member.id)}
                className="w-full py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-sm hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <span>Book with {member.name.split(' ')[0]}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 4. SERVICES LIST: CLEAN & FILTERABLE */}
      <section className="max-w-3xl mx-auto px-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-slate-100">
              Services & Official Price List
            </h2>
            <p className="text-xs text-salon-400">
              Select a service below to schedule your appointment
            </p>
          </div>

          {/* Clean Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {FOCUSED_CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                onClick={() => setActiveCategoryKey(cat.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                  activeCategoryKey === cat.key
                    ? 'bg-gold-500 text-salon-950 font-bold shadow-glow-gold'
                    : 'bg-salon-900 text-salon-400 hover:text-white border border-salon-800'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pricing notice */}
        <div className="p-3 rounded-xl bg-salon-900/60 border border-salon-800 text-center">
          <p className="text-xs text-gold-400/90 font-medium">
            📌 Prices may vary depending on hair length, thickness & product usage.
          </p>
        </div>

        {/* Clean Service Cards */}
        <div className="space-y-2.5">
          {filteredServices.length === 0 ? (
            <div className="glass-panel rounded-2xl p-8 text-center border border-salon-800 text-salon-400 text-xs">
              No services found in this category.
            </div>
          ) : (
            filteredServices.map((service) => (
              <div
                key={service.id}
                onClick={() => handleOpenBooking(service.id)}
                className="glass-panel rounded-2xl p-4 border border-salon-800 hover:border-gold-500/40 transition-all flex items-center justify-between gap-4 cursor-pointer group active:scale-[0.99]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-sm sm:text-base font-bold text-slate-100 group-hover:text-gold-200 transition-colors">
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

                  <div className="flex items-center gap-3 text-[11px] text-salon-500 mt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-gold-400" />
                      {service.durationMinutes} mins
                    </span>
                    <span className="text-[10px] text-salon-400">
                      • Reserve & Pay at Salon
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <span className="font-serif text-base sm:text-lg font-bold gold-gradient-text block">
                      Rs. {service.price.toLocaleString()} {service.name.includes('Colour') || service.name.includes('Rebonding') || service.name.includes('Keratin') || service.name.includes('Cut') || service.name.includes('Setting') ? 'Up' : ''}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenBooking(service.id);
                    }}
                    className="px-3.5 py-1.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-sm flex items-center gap-1"
                  >
                    <span>Book</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 5. MOBILE QUICK STICKY BAR */}
      {!isModalOpen && (
        <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 p-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] bg-salon-950/90 backdrop-blur-lg border-t border-salon-800">
          <button
            onClick={() => handleOpenBooking()}
            className="w-full py-3.5 px-4 rounded-2xl gold-gradient-button text-salon-950 font-bold text-sm shadow-glow-gold flex items-center justify-center gap-2"
          >
            <Calendar className="w-4 h-4" />
            <span>Book an Appointment</span>
          </button>
        </div>
      )}

      {/* POPUP BOOKING WIZARD MODAL */}
      <BookingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        preselectedServiceId={selectedServiceId}
        preselectedStaffId={selectedStaffId}
      />

    </div>
  );
};
