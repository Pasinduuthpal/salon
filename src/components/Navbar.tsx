import React from 'react';
import { Calendar, Search, ShieldCheck, Scissors } from 'lucide-react';

interface NavbarProps {
  activeTab: 'book' | 'lookup' | 'admin';
  onSelectTab: (tab: 'book' | 'lookup' | 'admin') => void;
  onOpenBookingModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ 
  activeTab, 
  onSelectTab,
  onOpenBookingModal 
}) => {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-gold-500/15 bg-salon-950/85 backdrop-blur-xl">
      <div className="max-w-4xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          
          {/* Brand Logo */}
          <div 
            onClick={() => onSelectTab('book')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg gold-gradient-bg flex items-center justify-center shadow-glow-gold">
              <Scissors className="w-4 h-4 text-salon-950 font-bold" />
            </div>
            <span className="font-serif text-xl font-bold tracking-wider gold-gradient-text">
              AURA
            </span>
          </div>

          {/* Navigation Actions */}
          <div className="flex items-center gap-2">
            
            {/* Direct Booking Button */}
            <button
              onClick={onOpenBookingModal}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold gold-gradient-button text-salon-950 shadow-sm"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Book</span>
            </button>

            {/* My Bookings Tab */}
            <button
              onClick={() => onSelectTab('lookup')}
              className={`p-2 rounded-xl text-xs font-medium transition-all ${
                activeTab === 'lookup'
                  ? 'bg-gold-500/15 text-gold-300 border border-gold-500/40'
                  : 'text-salon-400 hover:text-white'
              }`}
              title="My Bookings"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Admin Toggle */}
            <button
              onClick={() => onSelectTab('admin')}
              className={`p-2 rounded-xl text-xs font-medium transition-all ${
                activeTab === 'admin'
                  ? 'bg-salon-800 text-white border border-gold-500/50'
                  : 'text-salon-500 hover:text-slate-300'
              }`}
              title="Salon Admin"
            >
              <ShieldCheck className="w-4 h-4" />
            </button>
          </div>

        </div>
      </div>
    </header>
  );
};
