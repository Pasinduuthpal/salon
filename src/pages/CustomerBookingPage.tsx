import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Service, StaffMember, ServiceCategory, Tenant } from '../types';
import { bookingService } from '../services/bookingService';
import { BookingModal } from '../components/booking/BookingModal';
import { 
  Sparkles, 
  Calendar, 
  Clock, 
  Star, 
  MessageCircle, 
  ChevronRight,
  ShieldCheck,
  MapPin,
  Phone,
  Store,
  CreditCard,
  CheckCircle,
  ExternalLink
} from 'lucide-react';

const CATEGORIES: { key: ServiceCategory | 'all'; label: string }[] = [
  { key: 'all', label: 'All Services' },
  { key: 'hair', label: 'Hair & Styling' },
  { key: 'grooming', label: 'Beard & Grooming' },
  { key: 'color', label: 'Color & Highlights' },
  { key: 'facial', label: 'Facial & Esthetics' },
  { key: 'spa', label: 'Spa & Wellness' },
  { key: 'packages', label: 'VIP Packages' },
];

export const CustomerBookingPage: React.FC = () => {
  const { salonSlug } = useParams<{ salonSlug?: string }>();
  const navigate = useNavigate();

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [currentTenant, setCurrentTenant] = useState<Tenant>(bookingService.getActiveTenant());
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [activeCategory, setActiveCategory] = useState<ServiceCategory | 'all'>('all');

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
  }, [salonSlug]);

  // Load services and staff for the current active tenant
  useEffect(() => {
    const refreshData = () => {
      const active = bookingService.getActiveTenant();
      setCurrentTenant(active);
      setServices(bookingService.getServices());
      setStaff(bookingService.getStaff());
    };

    refreshData();
    const unsub = bookingService.subscribe(refreshData);
    return () => unsub();
  }, [currentTenant.id]);

  const handleSwitchTenant = (slug: string) => {
    navigate(`/book/${slug}`);
  };

  const handleOpenBooking = (serviceId?: string, staffId?: string) => {
    setSelectedServiceId(serviceId || null);
    setSelectedStaffId(staffId || null);
    setIsModalOpen(true);
  };

  const filteredServices = services.filter((s) => {
    if (activeCategory === 'all') return true;
    return s.category === activeCategory;
  });

  const depositAmount = currentTenant.depositAmount ?? 500;
  const isDepositRequired = currentTenant.depositRequired ?? true;

  return (
    <div className="min-h-[calc(100vh-80px)] space-y-8 sm:space-y-12 pb-24 sm:pb-16 animate-fade-in">
      
      {/* 0. MULTI-TENANT EXPLORER / DEMO SWITCHER */}
      <div className="bg-salon-900/70 border-b border-salon-800/80 backdrop-blur-md px-4 py-2.5">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-salon-400">
            <Store className="w-4 h-4 text-gold-400" />
            <span className="font-semibold text-slate-300">Multi-Tenant Dynamic Booking Link:</span>
            <code className="text-[11px] font-mono bg-salon-950 px-2 py-0.5 rounded border border-salon-800 text-gold-300">
              /book/{currentTenant.slug}
            </code>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            <span className="text-salon-500 text-[11px]">Switch Salon:</span>
            {tenants.map((t) => (
              <button
                key={t.id}
                onClick={() => handleSwitchTenant(t.slug)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                  t.slug === currentTenant.slug
                    ? 'bg-gold-500/20 text-gold-300 border border-gold-500/50 shadow-sm'
                    : 'bg-salon-800 text-salon-400 hover:text-white border border-salon-700/50'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 1. BRAND HERO SECTION */}
      <section className="pt-4 sm:pt-8 px-4 max-w-3xl mx-auto text-center space-y-3 sm:space-y-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/25 text-[11px] text-gold-300 font-semibold mx-auto">
          <Store className="w-3.5 h-3.5 text-gold-400" />
          <span>Verified Salon Partner</span>
        </div>

        <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight gold-gradient-text">
          {currentTenant.name}
        </h1>

        <p className="text-xs sm:text-sm text-salon-300 max-w-md mx-auto leading-relaxed">
          {currentTenant.description || 'Bespoke hair design, beard grooming, and facial esthetics. Reserve your private session in seconds.'}
        </p>

        {/* Location & Contact Meta */}
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-salon-400 pt-1">
          {currentTenant.address && (
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-gold-400 shrink-0" />
              <span>{currentTenant.address}</span>
            </span>
          )}
          {currentTenant.phone && (
            <span className="flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{currentTenant.phone}</span>
            </span>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-center gap-2.5 pt-2">
          <button
            onClick={() => handleOpenBooking()}
            className="flex items-center gap-1.5 px-6 py-3 rounded-2xl gold-gradient-button text-salon-950 font-bold text-xs sm:text-sm shadow-glow-gold transition-all"
          >
            <Calendar className="w-4 h-4" />
            <span>Book Appointment</span>
          </button>

          {currentTenant.phone && (
            <a
              href={`https://wa.me/${currentTenant.phone.replace(/[^0-9]/g, '')}?text=Hello%20${encodeURIComponent(currentTenant.name)}%2C%20I%20would%20like%20to%20reserve%20a%20session`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs sm:text-sm font-semibold"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
          )}
        </div>

        {/* Deposit Policy Notice */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gold-500/10 border border-gold-500/30 text-[11px] sm:text-xs text-gold-300 shadow-sm mx-auto">
          {isDepositRequired ? (
            <>
              <CreditCard className="w-3.5 h-3.5 text-gold-400 shrink-0" />
              <span>
                Lock your preferred slot instantly with a <strong>{depositAmount} LKR PayHere Deposit</strong> (Optional/Configurable)
              </span>
            </>
          ) : (
            <>
              <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                No upfront deposit required — reserve instantly & pay at salon counter
              </span>
            </>
          )}
        </div>
      </section>

      {/* 2. SERVICES LIST WITH CATEGORIES */}
      <section className="max-w-4xl mx-auto px-4 space-y-4">
        
        {/* Category Filter Pills */}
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

        {/* Service Cards */}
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
                    {isDepositRequired ? (
                      <span className="text-[10px] text-gold-400/90 font-medium">
                        LKR {depositAmount} advance deposit
                      </span>
                    ) : (
                      <span className="text-[10px] text-emerald-400 font-medium">
                        Pay at counter
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <span className="font-serif text-base sm:text-lg font-bold gold-gradient-text block">
                      LKR {service.price.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-salon-400 block sm:hidden">
                      {isDepositRequired ? `${depositAmount} adv.` : 'Counter'}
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
            ))
          )}
        </div>
      </section>

      {/* 3. STYLISTS ROSTER */}
      <section className="max-w-4xl mx-auto px-4 space-y-3">
        <h2 className="font-serif text-base font-bold text-slate-200">
          Master Specialists & Stylists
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
          <span>Book Appointment ({currentTenant.name})</span>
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
