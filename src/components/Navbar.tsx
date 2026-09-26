import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Calendar, Search, ShieldCheck, Scissors, Sparkles, Building2, UserCheck } from 'lucide-react';
import { bookingService } from '../services/bookingService';

interface NavbarProps {
  onOpenBookingModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenBookingModal }) => {
  const location = useLocation();
  const currentPath = location.pathname;
  const activeTenant = bookingService.getActiveTenant();

  const isBookingActive = currentPath === '/' || currentPath.startsWith('/book');
  const isLookupActive = currentPath.startsWith('/lookup');
  const isAdminActive = currentPath.startsWith('/admin');
  const isSuperAdminActive = currentPath.startsWith('/super-admin');

  return (
    <header className="sticky top-0 z-40 w-full border-b border-gold-500/15 bg-salon-950/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Brand Logo & Salon Switch Indicator */}
          <div className="flex items-center gap-3">
            <Link 
              to={`/book/${activeTenant.slug}`}
              className="flex items-center gap-2.5 group"
            >
              <div className="w-8 h-8 rounded-lg gold-gradient-bg flex items-center justify-center shadow-glow-gold group-hover:scale-105 transition-transform">
                <Scissors className="w-4 h-4 text-salon-950 font-bold" />
              </div>
              <div className="flex flex-col">
                <span className="font-serif text-lg sm:text-xl font-bold tracking-wider gold-gradient-text">
                  AURA PLATFORM
                </span>
                <span className="text-[9px] uppercase tracking-wider text-salon-400 font-semibold -mt-1 hidden sm:inline">
                  Multi-Tenant Salon SaaS
                </span>
              </div>
            </Link>
          </div>

          {/* Navigation Links & Action Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            
            {/* Quick Booking Modal Button */}
            <button
              onClick={onOpenBookingModal}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold gold-gradient-button text-salon-950 shadow-sm transition-transform active:scale-95"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Book</span>
              <span className="sm:hidden">Book</span>
            </button>

            {/* My Bookings Lookup */}
            <Link
              to="/lookup"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                isLookupActive
                  ? 'bg-gold-500/15 text-gold-300 border border-gold-500/40 shadow-sm'
                  : 'text-salon-400 hover:text-white hover:bg-salon-900/60'
              }`}
              title="Lookup My Bookings"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">My Bookings</span>
            </Link>

            {/* Salon Owner Admin Dashboard */}
            <Link
              to="/admin"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                isAdminActive
                  ? 'bg-salon-850 text-white border border-gold-500/50 shadow-sm'
                  : 'text-salon-400 hover:text-slate-200 hover:bg-salon-900/60'
              }`}
              title="Salon Owner Admin Portal"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-gold-400" />
              <span className="hidden md:inline">Salon Admin</span>
            </Link>

            {/* Master Super Admin (SaaS Console) */}
            <Link
              to="/super-admin"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                isSuperAdminActive
                  ? 'bg-purple-600/25 text-purple-200 border border-purple-500/50 shadow-glow-gold'
                  : 'bg-purple-950/40 text-purple-300 border border-purple-500/30 hover:bg-purple-900/50'
              }`}
              title="Master SaaS Super Admin Console"
            >
              <Building2 className="w-3.5 h-3.5 text-purple-400" />
              <span>Super Admin</span>
              <span className="px-1.5 py-0.2 rounded-full bg-purple-500/20 text-[9px] text-purple-300 font-mono hidden lg:inline">
                SaaS
              </span>
            </Link>

          </div>

        </div>
      </div>
    </header>
  );
};
