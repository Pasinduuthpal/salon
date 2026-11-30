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
    <header className="sticky top-0 z-50 w-full border-b border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/80 backdrop-blur-xl float-shadow-lg depth-bg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 relative">
          
          {/* Brand Logo & Salon Switch Indicator */}
          <div className="flex items-center gap-3 z-10 relative">
            <Link 
              to={`/book/${activeTenant.slug}`}
              className="flex items-center gap-2.5 group float-slow"
            >
              {activeTenant.logoUrl ? (
                <div className="w-10 h-10 rounded-xl overflow-hidden border border-[var(--theme-border-focus)] shadow-[var(--theme-focus-shadow)] group-hover:scale-105 transition-transform shrink-0 bg-[var(--theme-card)] p-0.5">
                  <img
                    src={activeTenant.logoUrl}
                    alt={activeTenant.name}
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>
              ) : (
                <div className="w-9 h-9 rounded-xl [background-image:linear-gradient(135deg,#d4af37_0%,#b88e28_100%)] flex items-center justify-center shadow-[var(--theme-focus-shadow)] group-hover:scale-105 transition-transform">
                  <Scissors className="w-4 h-4 text-salon-950 font-bold" />
                </div>
              )}
              <div className="flex flex-col">
                <span className="font-serif text-base sm:text-lg font-bold tracking-wider gold-gradient-text uppercase">
                  {activeTenant.name || 'SALON THARUNYA & ACADEMY'}
                </span>
                <span className="text-[9px] uppercase tracking-wider text-[var(--theme-text-muted)] font-semibold -mt-0.5 hidden sm:inline">
                  {activeTenant.tagline || 'Beauty, Hair & Bridal Salon'}
                </span>
              </div>
            </Link>
          </div>

          {/* Navigation Links & Action Buttons */}
          <div className="flex items-center gap-2 sm:gap-3 z-10 relative">
            
            {/* My Bookings Lookup */}
            <Link
              to="/lookup"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                isLookupActive
                  ? 'bg-[var(--theme-accent)] text-salon-950 border border-[var(--theme-border-focus)] shadow-[var(--theme-focus-shadow)]'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-card-hover)]'
              }`}
              title="Lookup My Bookings"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">My Bookings</span>
            </Link>

            {/* Quick Booking Modal Button */}
            <button
              onClick={onOpenBookingModal}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl [background-image:linear-gradient(135deg,#dfbc4b_0%,#c49927_50%,#a47c17_100%)] text-salon-950 font-bold shadow-[var(--theme-focus-shadow)] transition-transform active:scale-95"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Book Appointment</span>
            </button>

            {/* Discreet Staff / Admin Link */}
            {user ? (
              <div className="flex items-center gap-1.5 pl-1.5 border-l border-[var(--theme-border)]">
                <Link
                  to="/admin"
                  className="flex items-center gap-2 p-1 rounded-xl bg-[var(--theme-card-hover)] hover:bg-[var(--theme-card)] border border-[var(--theme-border)] transition-all group"
                  title={`Logged in as ${user.displayName || user.email} (${user.role}) - Go to Admin`}
                >
                  <img
                    src={user.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'}
                    alt="User"
                    className="w-7 h-7 rounded-lg object-cover border border-[var(--theme-border-focus)]"
                  />
                  <span className="text-[10px] font-mono text-[var(--theme-text-muted)] uppercase tracking-wider hidden lg:inline pr-1">
                    {user.role === 'super_admin' ? 'Super' : 'Staff'}
                  </span>
                </Link>

                <button
                  onClick={logout}
                  className="p-1.5 rounded-lg text-[var(--theme-text-muted)] hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/admin"
                className="p-2 rounded-xl text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)] hover:bg-[var(--theme-card-hover)] border border-transparent hover:border-[var(--theme-border)] transition-all"
                title="Salon Staff / Owner Admin"
              >
                <ShieldCheck className="w-4 h-4 text-[var(--theme-text-muted-subtle)] hover:text-[var(--theme-accent)]" />
              </Link>
            )}

          </div>

        </div>
      </div>
    </header>
  );
};
