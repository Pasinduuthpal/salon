import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { Navbar } from './components/Navbar';
import { CustomerBookingPage } from './pages/CustomerBookingPage';
import { CustomerLookupPage } from './pages/CustomerLookupPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { SuperAdminPortal } from './pages/SuperAdminPortal';
import { LoginPage } from './pages/LoginPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { BookingModal } from './components/booking/BookingModal';
import { MapPin, Phone, Mail, Clock, MessageCircle, Building2, ShieldCheck, Sparkles } from 'lucide-react';
import { bookingService } from './services/bookingService';

export const App: React.FC = () => {
  const [isGlobalModalOpen, setIsGlobalModalOpen] = useState(false);
  const activeTenant = bookingService.getActiveTenant();

  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-salon-950 text-slate-100 flex flex-col selection:bg-gold-500/30 selection:text-gold-200">
          
          {/* Top Dynamic Navigation */}
          <Navbar onOpenBookingModal={() => setIsGlobalModalOpen(true)} />

          {/* Main Dynamic Routes */}
          <main className="flex-1">
            <Routes>
              {/* 1. Public Dynamic Customer Booking Links */}
              <Route path="/book/:salonSlug" element={<CustomerBookingPage />} />
              <Route path="/book" element={<CustomerBookingPage />} />
              <Route path="/" element={<CustomerBookingPage />} />
              
              {/* 2. Public Customer Booking Search & Self-Service */}
              <Route path="/lookup" element={<CustomerLookupPage />} />

              {/* 3. Authentication & Access Control Pages */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />

              {/* 4. Protected Salon Owner Portal (Requires salon_owner or super_admin) */}
              <Route element={<ProtectedRoute allowedRoles={['salon_owner', 'super_admin']} />}>
                <Route path="/admin" element={<AdminDashboardPage />} />
              </Route>

              {/* 5. Protected SaaS Super Admin Console (Strictly requires super_admin) */}
              <Route element={<ProtectedRoute allowedRoles={['super_admin']} />}>
                <Route path="/super-admin" element={<SuperAdminPortal />} />
              </Route>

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
                    Empowering premier salons with dynamic booking links, Google Auth Custom Claims role authorization, PayHere upfront deposits, and collision-free slot locks.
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
                    Payments & Security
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
                    <span>Google Auth & Custom Claims Active</span>
                  </div>
                </div>

                {/* Navigation Quick Links */}
                <div className="space-y-2.5">
                  <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
                    System Navigation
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
                    <li>
                      <Link to="/login" className="hover:text-gold-300 transition-colors flex items-center gap-1">
                        <span>Sign In / Role Manager</span>
                      </Link>
                    </li>
                  </ul>
                </div>

              </div>

              <div className="mt-10 pt-6 border-t border-salon-800/80 flex flex-wrap items-center justify-between gap-4 text-[11px] text-salon-500">
                <p>© {new Date().getFullYear()} AURA Multi-Tenant Salon SaaS. Powered by Cloud Firestore Multi-Tenancy & PayHere Sri Lanka.</p>
                <p>Firebase Auth Custom Claims Role Protection • Tamper-proof JWT Authorization</p>
              </div>
            </div>
          </footer>

        </div>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
