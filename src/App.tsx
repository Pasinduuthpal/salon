import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { CustomerBookingPage } from './pages/CustomerBookingPage';
import { CustomerLookupPage } from './pages/CustomerLookupPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { SuperAdminPortal } from './pages/SuperAdminPortal';
import { BookingModal } from './components/booking/BookingModal';
import { MapPin, Phone, Mail, Clock, MessageCircle, Building2, ShieldCheck, Sparkles } from 'lucide-react';
import { bookingService } from './services/bookingService';

export const App: React.FC = () => {
  const [isGlobalModalOpen, setIsGlobalModalOpen] = useState(false);
  const activeTenant = bookingService.getActiveTenant();

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-salon-950 text-slate-100 flex flex-col selection:bg-gold-500/30 selection:text-gold-200">
        
        {/* Top Dynamic Navigation */}
        <Navbar onOpenBookingModal={() => setIsGlobalModalOpen(true)} />

        {/* Main Dynamic Routes */}
        <main className="flex-1">
          <Routes>
            {/* Dynamic Customer Booking Link per Salon Tenant */}
            <Route path="/book/:salonSlug" element={<CustomerBookingPage />} />
            <Route path="/book" element={<CustomerBookingPage />} />
            
            {/* Customer Booking Lookup */}
            <Route path="/lookup" element={<CustomerLookupPage />} />

            {/* Salon Owner Admin Dashboard */}
            <Route path="/admin" element={<AdminDashboardPage />} />

            {/* Master Multi-Tenant SaaS Super Admin Console */}
            <Route path="/super-admin" element={<SuperAdminPortal />} />

            {/* Default Homepage -> Dynamic Booking Page */}
            <Route path="/" element={<CustomerBookingPage />} />
            
            {/* Catch-all fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        {/* Global Quick Booking Modal */}
        <BookingModal
          isOpen={isGlobalModalOpen}
          onClose={() => setIsGlobalModalOpen(false)}
        />

        {/* Luxury Platform Footer */}
        <footer className="border-t border-salon-800 bg-salon-950/90 text-xs text-salon-400 mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              
              {/* Salon Platform Info */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="font-serif text-2xl font-bold gold-gradient-text">AURA</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-gold-500/10 text-gold-300 border border-gold-500/30 font-semibold">
                    MULTI-TENANT SAAS
                  </span>
                </div>
                <p className="text-salon-400 text-xs leading-relaxed">
                  Empowering premier salons with dynamic booking links, PayHere 500 LKR upfront advance deposits, and 100% collision-free temporal slot locks.
                </p>
              </div>

              {/* Sample Tenants */}
              <div className="space-y-2.5">
                <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
                  Featured Salon Portals
                </h4>
                <ul className="space-y-1.5 text-xs">
                  <li>
                    <Link to="/book/royal-salon" className="hover:text-gold-300 transition-colors flex items-center gap-1">
                      <span>✦ Royal Salon Colombo</span>
                      <span className="text-[10px] text-gold-400/80">(500 LKR Dep.)</span>
                    </Link>
                  </li>
                  <li>
                    <Link to="/book/aurora-spa" className="hover:text-gold-300 transition-colors flex items-center gap-1">
                      <span>✦ Aurora Spa & Wellness</span>
                      <span className="text-[10px] text-emerald-400/80">(No Deposit)</span>
                    </Link>
                  </li>
                  <li>
                    <Link to="/book/glamour-barber" className="hover:text-gold-300 transition-colors flex items-center gap-1">
                      <span>✦ Glamour Barber Studio</span>
                      <span className="text-[10px] text-gold-400/80">(500 LKR Dep.)</span>
                    </Link>
                  </li>
                </ul>
              </div>

              {/* Concierge & PayHere Payments */}
              <div className="space-y-2.5">
                <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
                  Payments & Concierge
                </h4>
                <div className="flex items-center gap-2 text-salon-400">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>+94 (11) 234-5678</span>
                </div>
                <div className="flex items-center gap-2 text-salon-400">
                  <Mail className="w-3.5 h-3.5 text-gold-400" />
                  <span>support@aurasalon.lk</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold">
                  <span>PayHere LK Gateway Integrated</span>
                </div>
              </div>

              {/* Navigation Quick Links */}
              <div className="space-y-2.5">
                <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
                  System Management
                </h4>
                <ul className="space-y-1.5">
                  <li>
                    <button
                      onClick={() => setIsGlobalModalOpen(true)}
                      className="hover:text-gold-300 transition-colors text-gold-400 font-semibold"
                    >
                      ✦ Quick Book (Modal)
                    </button>
                  </li>
                  <li>
                    <Link to="/lookup" className="hover:text-gold-300 transition-colors">
                      Customer Booking Lookup
                    </Link>
                  </li>
                  <li>
                    <Link to="/admin" className="hover:text-gold-300 transition-colors flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-gold-400" />
                      <span>Salon Owner Admin</span>
                    </Link>
                  </li>
                  <li>
                    <Link to="/super-admin" className="hover:text-purple-300 transition-colors flex items-center gap-1 text-purple-400 font-semibold">
                      <Building2 className="w-3.5 h-3.5" />
                      <span>Master SaaS Super Admin</span>
                    </Link>
                  </li>
                </ul>
              </div>

            </div>

            <div className="mt-10 pt-6 border-t border-salon-800/80 flex flex-wrap items-center justify-between gap-4 text-[11px] text-salon-500">
              <p>© {new Date().getFullYear()} AURA Multi-Tenant Salon SaaS. Powered by Cloud Firestore Multi-Tenancy & PayHere Sri Lanka.</p>
              <p>Isolated Tenant Paths • PayHere MD5 Signature Verification • 0 Concurrency Collisions</p>
            </div>
          </div>
        </footer>

      </div>
    </BrowserRouter>
  );
};

export default App;
