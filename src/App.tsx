import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { CustomerBookingPage } from './pages/CustomerBookingPage';
import { CustomerLookupPage } from './pages/CustomerLookupPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { BookingModal } from './components/booking/BookingModal';
import { MapPin, Phone, Mail, Clock, MessageCircle } from 'lucide-react';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'book' | 'lookup' | 'admin'>('book');
  const [isGlobalModalOpen, setIsGlobalModalOpen] = useState(false);

  useEffect(() => {
    const handleLocationChange = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();

      if (path.includes('admin') || hash.includes('admin')) {
        setActiveTab('admin');
      } else if (path.includes('lookup') || hash.includes('lookup')) {
        setActiveTab('lookup');
      } else {
        setActiveTab('book');
      }
    };

    handleLocationChange();
    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  const handleSelectTab = (tab: 'book' | 'lookup' | 'admin') => {
    setActiveTab(tab);
    window.history.pushState(null, '', `/${tab === 'book' ? '' : tab}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-salon-950 text-slate-100 flex flex-col selection:bg-gold-500/30 selection:text-gold-200">
      
      {/* Top Navigation */}
      <Navbar 
        activeTab={activeTab} 
        onSelectTab={handleSelectTab} 
        onOpenBookingModal={() => setIsGlobalModalOpen(true)}
      />

      {/* Main Routed Content */}
      <main className="flex-1">
        {activeTab === 'book' && <CustomerBookingPage />}
        {activeTab === 'lookup' && <CustomerLookupPage />}
        {activeTab === 'admin' && <AdminDashboardPage />}
      </main>

      {/* Global Booking Popup Modal */}
      <BookingModal
        isOpen={isGlobalModalOpen}
        onClose={() => setIsGlobalModalOpen(false)}
      />

      {/* Luxury Footer */}
      <footer className="border-t border-salon-800 bg-salon-950/90 text-xs text-salon-400 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            
            {/* Salon Info */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="font-serif text-2xl font-bold gold-gradient-text">AURA</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-gold-500/10 text-gold-300 border border-gold-500/30 font-semibold">
                  HAUTE SALON
                </span>
              </div>
              <p className="text-salon-400 text-xs leading-relaxed">
                Elevating hair design, esthetics, and holistic rejuvenation to an art form. Every appointment is a curated luxury sanctuary.
              </p>
            </div>

            {/* Location & Hours */}
            <div className="space-y-2.5">
              <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
                Location & Schedule
              </h4>
              <div className="flex items-start gap-2 text-salon-400">
                <MapPin className="w-3.5 h-3.5 text-gold-400 shrink-0 mt-0.5" />
                <span>500 Luxury Boulevard, Suite 100, Beverly Hills, CA</span>
              </div>
              <div className="flex items-start gap-2 text-salon-400">
                <Clock className="w-3.5 h-3.5 text-gold-400 shrink-0 mt-0.5" />
                <span>Mon – Sat: 9:00 AM – 7:00 PM<br />Sunday: Private Bookings</span>
              </div>
            </div>

            {/* Concierge & Contact */}
            <div className="space-y-2.5">
              <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
                Concierge Inquiries
              </h4>
              <div className="flex items-center gap-2 text-salon-400">
                <Phone className="w-3.5 h-3.5 text-emerald-400" />
                <span>+1 (555) 123-4567</span>
              </div>
              <div className="flex items-center gap-2 text-salon-400">
                <Mail className="w-3.5 h-3.5 text-gold-400" />
                <span>concierge@aurasalon.com</span>
              </div>
              <a
                href="https://wa.me/15551234567"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp Live Chat</span>
              </a>
            </div>

            {/* Platform Quick Links */}
            <div className="space-y-2.5">
              <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
                Salon System Navigation
              </h4>
              <ul className="space-y-1.5">
                <li>
                  <button
                    onClick={() => setIsGlobalModalOpen(true)}
                    className="hover:text-gold-300 transition-colors text-gold-400 font-semibold"
                  >
                    ✦ Quick Book (Popup)
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => handleSelectTab('lookup')}
                    className="hover:text-gold-300 transition-colors"
                  >
                    Manage Existing Bookings
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => handleSelectTab('admin')}
                    className="hover:text-gold-300 transition-colors flex items-center gap-1"
                  >
                    <span>Owner Admin Dashboard</span>
                    <span className="text-[10px] text-emerald-400 font-bold">● Live</span>
                  </button>
                </li>
              </ul>
            </div>

          </div>

          <div className="mt-10 pt-6 border-t border-salon-800/80 flex flex-wrap items-center justify-between gap-4 text-[11px] text-salon-500">
            <p>© {new Date().getFullYear()} AURA Haute Salon & Spa. Architecture powered by Cloud Firestore & Cloud Functions v2.</p>
            <p>Deterministic Slot Locking • 0 Concurrency Collisions Guarantee</p>
          </div>
        </div>
      </footer>

    </div>
  );
};
export default App;
