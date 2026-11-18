import React, { useState, useEffect } from 'react';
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
import { LoadingScreen } from './components/ui/LoadingScreen';
import { MapPin, Phone, Mail, Clock, MessageCircle, Building2, ShieldCheck, Sparkles } from 'lucide-react';
import { bookingService } from './services/bookingService';

export const App: React.FC = () => {
  const [isGlobalModalOpen, setIsGlobalModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const activeTenant = bookingService.getActiveTenant();

  // Simulate initial data load for loading screen
  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 800);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-salon-950 text-slate-100 flex flex-col selection:bg-gold-500/30 selection:text-gold-200">
          
          {/* Global Loading Screen */}
          {isLoading && (
            <LoadingScreen message="Preparing your salon experience..." showBrand={true} />
          )}

          {!isLoading && (
            <>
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

              {/* Minimal Luxury Footer */}
              <footer className="border-t border-salon-800/80 bg-salon-950 text-xs text-salon-400 mt-16">
                <div className="max-w-4xl mx-auto px-4 py-8">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
                    
                    {/* Salon Info */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-center sm:justify-start gap-2">
                        <span className="font-serif text-lg font-bold gold-gradient-text">SALON THARUNYA & ACADEMY</span>
                      </div>
                      <p className="text-salon-400 text-xs">
                        Beauty, Hair & Bridal Salon • <a href="https://maps.app.goo.gl/kY2PKu7NKHVrQysd7" target="_blank" rel="noopener noreferrer" className="hover:text-gold-300 underline underline-offset-2">No. 306/A 1, Nilpanagoda, Minuwangoda</a>
                      </p>
                      <p className="text-[11px] text-salon-500">
                        Appointments & Inquiries: <a href="tel:+94742109036" className="text-gold-400/90 hover:underline">074 210 9036</a>
                      </p>
                    </div>

                    {/* Quick Navigation Links */}
                    <div className="flex items-center gap-4 text-xs">
                      <button
                        onClick={() => setIsGlobalModalOpen(true)}
                        className="hover:text-gold-300 transition-colors text-gold-400 font-semibold"
                      >
                        Book Now
                      </button>
                      <span>•</span>
                      <Link to="/lookup" className="hover:text-gold-300 transition-colors">
                        My Bookings
                      </Link>
                      <span>•</span>
                      <Link to="/admin" className="hover:text-gold-300 transition-colors text-salon-500 hover:text-salon-300">
                        Staff Portal
                      </Link>
                    </div>

                  </div>

                  <div className="mt-6 pt-4 border-t border-salon-800/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-salon-500">
                    <p>© {new Date().getFullYear()} Salon Tharunya. All rights reserved.</p>
                    <div className="flex items-center gap-3">
                      <Link to="/login" className="hover:text-salon-400 transition-colors">
                        Sign In
                      </Link>
                      <span>•</span>
                      <Link to="/super-admin" className="hover:text-purple-400 transition-colors text-salon-600 hover:text-purple-300">
                        SaaS Console
                      </Link>
                    </div>
                  </div>
                </div>
              </footer>
            </>
          )}

        </div>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
