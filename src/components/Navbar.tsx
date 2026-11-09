import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  Calendar, 
  Search, 
  ShieldCheck, 
  Scissors, 
  Sparkles, 
  Building2, 
  User as UserIcon, 
  LogOut, 
  LogIn, 
  UserCheck 
} from 'lucide-react';
import { bookingService } from '../services/bookingService';
import { useAuth } from '../context/AuthContext';

interface NavbarProps {
  onOpenBookingModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenBookingModal }) => {
  const location = useLocation();
  const currentPath = location.pathname;
  const activeTenant = bookingService.getActiveTenant();
  const { user, logout } = useAuth();

  const isBookingActive = currentPath === '/' || currentPath.startsWith('/book');
  const isLookupActive = currentPath.startsWith('/lookup');
  const isAdminActive = currentPath.startsWith('/admin');
  const isSuperAdminActive = currentPath.startsWith('/super-admin');
  const isLoginActive = currentPath.startsWith('/login');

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
              {activeTenant.logoUrl ? (
                <div className="w-10 h-10 rounded-xl overflow-hidden border border-gold-500/50 shadow-glow-gold group-hover:scale-105 transition-transform shrink-0 bg-salon-950 p-0.5">
                  <img
                    src={activeTenant.logoUrl}
                    alt={activeTenant.name}
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>
              ) : (
                <div className="w-9 h-9 rounded-xl gold-gradient-bg flex items-center justify-center shadow-glow-gold group-hover:scale-105 transition-transform">
                  <Scissors className="w-4 h-4 text-salon-950 font-bold" />
                </div>
              )}
              <div className="flex flex-col">
                <span className="font-serif text-base sm:text-lg font-bold tracking-wider gold-gradient-text uppercase">
                  {activeTenant.name || 'SALON THARUNYA & ACADEMY'}
                </span>
                <span className="text-[9px] uppercase tracking-wider text-salon-400 font-semibold -mt-0.5 hidden sm:inline">
                  {activeTenant.tagline || 'Beauty, Hair & Bridal Salon'}
                </span>
              </div>
            </Link>
          </div>

          {/* Navigation Links & Action Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            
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
              <span className="hidden sm:inline">My Bookings</span>
            </Link>

            {/* Quick Booking Modal Button */}
            <button
              onClick={onOpenBookingModal}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold gold-gradient-button text-salon-950 shadow-glow-gold transition-transform active:scale-95"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Book Appointment</span>
            </button>

            {/* Discreet Staff / Admin Link */}
            {user ? (
              <div className="flex items-center gap-1.5 pl-1.5 border-l border-salon-800">
                <Link
                  to="/admin"
                  className="flex items-center gap-2 p-1 rounded-xl bg-salon-900 hover:bg-salon-850 border border-salon-750 transition-all group"
                  title={`Logged in as ${user.displayName || user.email} (${user.role}) - Go to Admin`}
                >
                  <img
                    src={user.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'}
                    alt="User"
                    className="w-7 h-7 rounded-lg object-cover border border-gold-500/30"
                  />
                  <span className="text-[10px] font-mono text-gold-400 uppercase tracking-wider hidden lg:inline pr-1">
                    {user.role === 'super_admin' ? 'Super' : 'Staff'}
                  </span>
                </Link>

                <button
                  onClick={logout}
                  className="p-1.5 rounded-lg text-salon-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/admin"
                className="p-2 rounded-xl text-salon-400 hover:text-gold-300 hover:bg-salon-900/60 border border-transparent hover:border-salon-800 transition-all"
                title="Salon Staff / Owner Admin"
              >
                <ShieldCheck className="w-4 h-4 text-salon-500 hover:text-gold-400" />
              </Link>
            )}

          </div>

        </div>
      </div>
    </header>
  );
};
