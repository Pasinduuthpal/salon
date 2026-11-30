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
  ExternalLink,
  Instagram,
  Facebook,
  Youtube,
  X,
  ArrowUp,
  Mail,
} from 'lucide-react';

// Clear, focused categories for Salon Tharunya & Academy
const FOCUSED_CATEGORIES: { key: string; label: string; filterFn: (s: Service) => boolean }[] = [
  { key: 'all', label: 'All Services', filterFn: () => true },
  { key: 'ladies', label: 'Ladies Hair & Treatments', filterFn: (s) => (s.category === 'hair' || s.category === 'color' || s.category === 'spa') && !s.id.includes('gents') && !s.id.includes('pedicure') },
  { key: 'facial', label: 'Facials (Dreamron / Derma Pro / Gold)', filterFn: (s) => s.category === 'facial' || s.category === 'bridal' },
  { key: 'gents', label: 'Gents Services', filterFn: (s) => s.category === 'grooming' || s.id.includes('gents') },
  { key: 'footcare', label: 'Foot Care (Unisex)', filterFn: (s) => s.id.includes('pedicure') },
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
  const [scrolled, setScrolled] = useState(false);

  // Modal control
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);

  const isLight = currentTenant.themeMode === 'light';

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

  // Track scroll for scroll-to-top visibility and header state
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  const handleOpenBooking = (serviceId?: string, staffId?: string) => {
    setSelectedServiceId(serviceId || null);
    setSelectedStaffId(staffId || null);
    setIsModalOpen(true);
  };

  const currentCategory = FOCUSED_CATEGORIES.find((c) => c.key === activeCategoryKey) || FOCUSED_CATEGORIES[0];
  const filteredServices = services.filter(currentCategory.filterFn);

  const completedBookings = services.length;
  const happyCustomers = staff.length > 0 ? staff.length * 40 : 0;
  const socialFollowers = '8.5K+';

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-70px)] flex flex-col items-center justify-center pt-20 pb-24 space-y-6 animate-fade-in" data-theme="dark">
        <div className="w-16 h-16 rounded-full border-4 border-[var(--theme-border)] border-t-[var(--theme-accent)] animate-spin mx-auto mb-4" />
        <p className="text-sm text-[var(--theme-text-muted)] font-medium animate-pulse-subtle">Loading salon experience...</p>
        <div className="w-full max-w-md space-y-3">
          <div className="h-4 bg-[var(--theme-bg-secondary)]/50 rounded w-3/4" />
          <div className="h-3 bg-[var(--theme-bg-secondary)]/50 rounded w-1/2" />
          <div className="h-4 bg-[var(--theme-bg-secondary)]/50 rounded w-full" />
          <div className="h-3 bg-[var(--theme-bg-secondary)]/50 rounded w-2/3" />
          <div className="h-4 bg-[var(--theme-bg-secondary)]/50 rounded w-full" />
        </div>
      </div>
    );
  }

  const socialLinks = [
    { icon: Instagram, label: 'Instagram', url: currentTenant.socialLinks?.instagram },
    { icon: Facebook, label: 'Facebook', url: currentTenant.socialLinks?.facebook },
    { icon: Youtube, label: 'YouTube', url: currentTenant.socialLinks?.youtube },
    { icon: X, label: 'X / Twitter', url: currentTenant.socialLinks?.tiktok },
  ].filter((s) => s.url);

  return (
    <div
      className="min-h-[calc(100vh-70px)] space-y-12 pb-24 sm:pb-20 animate-fade-in transition-colors duration-300 depth-bg"
      data-theme={currentTenant.themeMode}
    >
      {/* Scroll-to-top button */}
      {scrolled && (
        <button
          onClick={scrollToTop}
          className="fixed right-6 bottom-6 z-50 w-12 h-12 rounded-full bg-[var(--theme-accent)] text-salon-950 font-bold shadow-xl hover:scale-110 transition-all flex items-center justify-center"
          aria-label="Scroll to top"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      {/* 1. HERO SECTION: studiozee.lk inspired */}
      <section className="pt-8 sm:pt-16 px-4 max-w-4xl mx-auto text-center space-y-6">
        {/* Salon Logo */}
        {currentTenant.logoUrl && (
          <div className="relative mx-auto w-32 sm:w-40 h-32 sm:h-40 group float-slow">
            <div className="absolute -inset-1.5 rounded-3xl bg-gradient-to-r from-[var(--theme-accent)]/30 via-[var(--theme-accent)]/20 to-[var(--theme-accent)]/30 blur-md opacity-70 group-hover:opacity-100 transition duration-500"></div>
            <div className="relative w-full h-full rounded-2xl overflow-hidden border border-[var(--theme-border-focus)] shadow-[var(--theme-focus-shadow)] bg-[var(--theme-bg)] p-1">
              <img
                src={currentTenant.logoUrl}
                alt={currentTenant.name}
                className="w-full h-full object-cover rounded-xl"
              />
            </div>
          </div>
        )}

        {/* Salon Title & Tagline */}
        <div className="space-y-2">
          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-wider gold-gradient-text uppercase">
            {currentTenant.name}
          </h1>
          <p className="text-xs sm:text-sm font-medium tracking-widest text-[var(--theme-text-muted)] uppercase">
            {currentTenant.tagline || 'Beauty, Hair & Bridal Salon'}
          </p>
        </div>

        <p className="text-sm sm:text-base text-[var(--theme-text-secondary)] max-w-xl mx-auto leading-relaxed">
          {currentTenant.description || 'Premier beauty, hair styling, bridal dressing & academy training in Minuwangoda, Sri Lanka.'}
        </p>

        {/* Counter stats row */}
        <div className="mx-auto max-w-md flex flex-col sm:flex-row gap-4 mt-2">
          {[completedBookings, happyCustomers, socialFollowers].map((value, i) => {
            const labels = ['Services Completed', 'Happy Customers', 'Social Followers'];
            return (
              <div key={i} className={`flex-1 px-3 py-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-card)]/50 backdrop-blur-sm float-shadow animate-stagger-up stagger-${i + 1}`}>
                <span className="block text-xs text-[var(--theme-text-muted)] uppercase tracking-wider font-semibold">
                  {labels[i]}
                </span>
                <span className="block font-serif text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                  {value}
                </span>
              </div>
            );
          })}
        </div>

        {/* Primary Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            onClick={() => handleOpenBooking()}
            className="flex items-center gap-2 px-8 py-4 rounded-2xl gold-gradient-button text-salon-950 font-bold text-sm shadow-glow-gold transition-all hover:scale-[1.02] active:scale-95"
          >
            <Calendar className="w-4 h-4" />
            <span>Book an Appointment</span>
          </button>

          {currentTenant.phone && (
            <a
              href={`https://wa.me/${currentTenant.phone.replace(/[^0-9]/g, '')}?text=Hello%20${encodeURIComponent(currentTenant.name)}%2C%20I%20would%20like%20to%20inquire%20about%20booking%20an%20appointment`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-6 py-4 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)]/50 text-[var(--theme-text-secondary)] font-semibold text-sm hover:bg-[var(--theme-card-hover)] hover:text-[var(--theme-text)] transition-all"
            >
              <MessageCircle className="w-4 h-4 text-[var(--theme-text-muted)]" />
              <span>WhatsApp</span>
            </a>
          )}
        </div>

        {/* Location & Opening Hours Strip */}
        <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[var(--theme-text-muted)] pt-4 border-t border-[var(--theme-border)] max-w-xl mx-auto">
          {currentTenant.address && (
            <a
              href={currentTenant.mapsUrl || 'https://maps.app.goo.gl/kY2PKu7NKHVrQysd7'}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)] transition-colors font-medium group"
              title="Open location in Google Maps"
            >
              <MapPin className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0 group-hover:scale-110 transition-transform" />
              <span className="underline underline-offset-2">{currentTenant.address}</span>
              <ExternalLink className="w-3 h-3 text-[var(--theme-accent)]/80" />
            </a>
          )}
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[var(--theme-text-muted)] shrink-0" />
            <span>Tue – Sun: 9:00 AM – 7:00 PM (Monday Closed)</span>
          </span>
        </div>
      </section>

      {/* 2. 3-STEP GUIDE */}
      <section className="max-w-3xl mx-auto px-4">
        <div className="glass-elevated rounded-2xl p-4 sm:p-6 border border-[var(--theme-border)]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center sm:text-left">
            <div className={`flex items-center gap-3 animate-stagger-up stagger-1`}>
              <div className="w-9 h-9 rounded-full [background-image:linear-gradient(135deg,#d4af37_0%,#b88e28_100%)] text-salon-950 font-bold text-sm flex items-center justify-center shrink-0">
                1
              </div>
              <div>
                <p className="text-xs font-bold text-[var(--theme-text-secondary)]">Select Specialist or Service</p>
                <p className="text-[11px] text-[var(--theme-text-muted)]">Ladies hair, facial, or gents</p>
              </div>
            </div>

            <div className={`flex items-center gap-3 animate-stagger-up stagger-2`}>
              <div className="w-9 h-9 rounded-full border border-[var(--theme-border-focus)] text-[var(--theme-accent)] font-bold text-sm flex items-center justify-center shrink-0">
                2
              </div>
              <div>
                <p className="text-xs font-bold text-[var(--theme-text-secondary)]">Pick Date & Time</p>
                <p className="text-[11px] text-[var(--theme-text-muted)]">Live available salon slots</p>
              </div>
            </div>

            <div className={`flex items-center gap-3 animate-stagger-up stagger-3`}>
              <div className="w-9 h-9 rounded-full border border-[var(--theme-border-focus)] text-emerald-400 font-bold text-sm flex items-center justify-center shrink-0">
                3
              </div>
              <div>
                <p className="text-xs font-bold text-[var(--theme-text-secondary)]">Instant Confirmation</p>
                <p className="text-[11px] text-[var(--theme-text-muted)]">Pay at salon or advance lock</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. MEET OUR MASTER STYLISTS */}
      <section className="max-w-3xl mx-auto px-4 space-y-4">
        <div className="text-center sm:text-left">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[var(--theme-text)] flex items-center justify-center sm:justify-start gap-2">
            <span>Our Master Stylists</span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--theme-accent)]/15 text-[var(--theme-accent)] border border-[var(--theme-accent)]/30 font-sans font-semibold">
              {staff.length} Dedicated Artists
            </span>
          </h2>
          <p className="text-xs text-[var(--theme-text-muted)] mt-1">
            Book directly with our stylists for personalized salon care.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {staff.map((member, idx) => (
            <div
              key={member.id}
              className={`glass-elevated rounded-2xl p-5 border border-[var(--theme-border)] hover:border-[var(--theme-border-focus)] transition-all flex flex-col justify-between space-y-4 group float-shadow animate-stagger-up stagger-${idx + 1}`}
            >
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[var(--theme-bg-secondary)] border-2 border-[var(--theme-border-focus)] group-hover:border-[var(--theme-accent)] transition-colors shadow-sm">
                    <img
                      src={member.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'}
                      alt={member.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="absolute -bottom-1 -right-1 bg-[var(--theme-bg)] px-1.5 py-0.2 rounded border border-[var(--theme-border-focus)] flex items-center gap-0.5 text-[10px] text-[var(--theme-accent)] font-bold">
                    <Star className="w-2.5 h-2.5 fill-[var(--theme-accent)] text-[var(--theme-accent)]" />
                    <span>{member.rating}</span>
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="font-serif text-base font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors truncate">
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

                  <p className="text-xs text-[var(--theme-text-muted)]/90 font-medium mt-0.5 truncate">
                    {member.title}
                  </p>
                  <p className="text-[11px] text-[var(--theme-text-muted)] mt-1 line-clamp-2 leading-relaxed">
                    {member.bio}
                  </p>
                </div>
              </div>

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
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
              Services & Official Price List
            </h2>
            <p className="text-xs text-[var(--theme-text-muted)]">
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
                    ? 'bg-[var(--theme-accent)] text-salon-950 font-bold shadow-[var(--theme-focus-shadow)]'
                    : 'bg-[var(--theme-card)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] border border-[var(--theme-border)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pricing notice */}
        <div className="p-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-card)]/50 text-center">
          <p className="text-xs text-[var(--theme-text-muted)]/90 font-medium">
            📌 Prices may vary depending on hair length, thickness & product usage.
          </p>
        </div>

        {/* Clean Service Cards */}
        <div className="space-y-2.5">
          {filteredServices.length === 0 ? (
            <div className="glass-elevated rounded-2xl p-8 text-center border border-[var(--theme-border)] text-[var(--theme-text-muted)] text-xs">
              No services found in this category.
            </div>
          ) : (
            filteredServices.map((service, idx) => (
              <div
                key={service.id}
                onClick={() => handleOpenBooking(service.id)}
                className={`glass-elevated rounded-2xl p-4 border border-[var(--theme-border)] hover:border-[var(--theme-border-focus)] transition-all flex items-center justify-between gap-4 cursor-pointer group active:scale-[0.99] float-shadow animate-stagger-up stagger-${idx + 1}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-sm sm:text-base font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors">
                      {service.name}
                    </h3>
                    {service.featured && (
                      <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-[var(--theme-accent)]/15 text-[var(--theme-accent)] text-[10px] font-semibold border border-[var(--theme-accent)]/30 shrink-0">
                        Popular
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[var(--theme-text-muted)] mt-0.5 line-clamp-1">
                    {service.description}
                  </p>

                  <div className="flex items-center gap-3 text-[11px] text-[var(--theme-text-muted)] mt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[var(--theme-accent)]" />
                      {service.durationMinutes} mins
                    </span>
                    <span className="text-[10px] text-[var(--theme-text-muted)]">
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

      {/* 5. SOCIAL HUB FOOTER */}
      <section className="max-w-3xl mx-auto px-4 border-t border-[var(--theme-border)] pt-8">
        <div className="glass-elevated rounded-2xl p-6 sm:p-8 border border-[var(--theme-border)] bg-[var(--theme-card)]/50 backdrop-blur-sm float-shadow-lg space-y-6">
          <div className="text-center animate-stagger-up stagger-1">
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[var(--theme-text)]">
              Stay Connected
            </h3>
            <p className="text-xs text-[var(--theme-text-muted)] mt-1">
              Follow {currentTenant.name} for bridal looks, styling tips & salon updates.
            </p>
          </div>

          {/* Social Links */}
          <div className="flex flex-wrap justify-center gap-3 animate-stagger-up stagger-2">
            {socialLinks.length > 0 ? (
              socialLinks.map((link, idx) => {
                const Icon = link.icon;
                return (
                  <a
                    key={link.label}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-10 h-10 rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/40 flex items-center justify-center text-[var(--theme-text-secondary)] hover:bg-[var(--theme-accent)] hover:text-salon-950 hover:shadow-[var(--theme-focus-shadow)] transition-all text-sm animate-stagger-up stagger-${idx + 3}`}
                  >
                    <Icon className="w-5 h-5" />
                  </a>
                );
              })
            ) : (
              <p className="text-xs text-[var(--theme-text-muted)]">No social profiles linked yet.</p>
            )}
          </div>

          <div className="border-t border-[var(--theme-border)]/50 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-12 flex-wrap text-[10px] text-[var(--theme-text-muted)]">
              <div className="flex items-center gap-1">
                <Mail className="w-3 h-3" />
                <a href={`mailto:${currentTenant.ownerEmail || 'info@salon.lk'}`} className="hover:text-[var(--theme-accent)] transition-colors underline underline-offset-4">
                  {currentTenant.ownerEmail || 'info@salon.lk'}
                </a>
              </div>
              <div className="flex items-center gap-1">
                <Phone className="w-3 h-3" />
                <a href={`tel:${currentTenant.phone || ''}`} className="hover:text-[var(--theme-accent)] transition-colors underline underline-offset-4">
                  {currentTenant.phone || '+94 77 000 0000'}
                </a>
              </div>
            </div>

            <div className="flex items-center gap-4 text-[10px] text-[var(--theme-text-muted)]">
              <Link to="/lookup" className="hover:text-[var(--theme-accent)] transition-colors underline underline-offset-4">
                My Bookings
              </Link>
              <span>•</span>
              <a href="#" className="hover:text-[var(--theme-accent)] transition-colors underline underline-offset-4">
                Privacy Policy
              </a>
              <span>•</span>
              <a href="#" className="hover:text-[var(--theme-accent)] transition-colors underline underline-offset-4">
                Terms of Service
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 5. MOBILE QUICK STICKY BAR */}
      {!isModalOpen && (
        <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 p-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] bg-[var(--theme-bg)]/90 backdrop-blur-lg border-t border-[var(--theme-border)] float-shadow-lg">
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
