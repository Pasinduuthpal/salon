import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth, UserRole } from '../context/AuthContext';
import { 
  ShieldCheck, 
  Sparkles, 
  Scissors, 
  Building2, 
  User, 
  ArrowRight, 
  CheckCircle,
  AlertCircle,
  Lock,
  KeyRound
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { user, loginWithGoogle, switchDemoRole, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from?.pathname || '/';

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await loginWithGoogle();
      navigate(from, { replace: true });
    } catch (err: any) {
      console.error('Login failure:', err);
      setError(err.message || 'Failed to authenticate with Google. You can use Quick Demo Switch below.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectDemoRole = (role: UserRole, tenantId?: string) => {
    switchDemoRole(role, tenantId);
    if (role === 'super_admin') {
      navigate('/super-admin');
    } else if (role === 'salon_owner') {
      navigate('/admin');
    } else {
      navigate('/lookup');
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] flex items-center justify-center p-4 py-12 animate-fade-in">
      <div className="w-full max-w-xl space-y-6">
        
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl gold-gradient-bg flex items-center justify-center shadow-glow-gold mx-auto">
            <Scissors className="w-6 h-6 text-salon-950 font-bold" />
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold gold-gradient-text">
            AURA Platform Portal
          </h1>
          <p className="text-xs sm:text-sm text-salon-400 max-w-sm mx-auto">
            Secure Google Sign-In with Firebase Auth Custom Claims for Multi-Tenant Role Authorization.
          </p>
        </div>

        {/* Current Auth Status Card */}
        {user ? (
          <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-gold-500/40 space-y-5 bg-salon-900/90 text-slate-100 shadow-2xl">
            <div className="flex items-center gap-4">
              <img
                src={user.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'}
                alt={user.displayName || 'User'}
                className="w-14 h-14 rounded-full object-cover border-2 border-gold-500/40"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-lg font-bold text-slate-100 truncate">
                    {user.displayName || 'Authenticated User'}
                  </h3>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                      user.role === 'super_admin'
                        ? 'bg-purple-500/15 text-purple-300 border-purple-500/40'
                        : user.role === 'salon_owner'
                        ? 'bg-gold-500/15 text-gold-300 border-gold-500/40'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    }`}
                  >
                    {user.role}
                  </span>
                </div>
                <p className="text-xs text-salon-400 font-mono mt-0.5 truncate">{user.email}</p>
                {user.tenantId && (
                  <p className="text-[11px] text-gold-400 mt-1 font-mono">
                    Assigned Tenant: <strong>tenants/{user.tenantId}</strong>
                  </p>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-salon-950 border border-salon-800 text-xs space-y-1.5">
              <div className="flex justify-between items-center text-salon-400">
                <span>Firebase Auth JWT Claims:</span>
                <code className="text-gold-300 font-mono text-[11px]">
                  {JSON.stringify({ role: user.role, tenantId: user.tenantId })}
                </code>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {user.role === 'super_admin' && (
                <Link
                  to="/super-admin"
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-glow-gold"
                >
                  <Building2 className="w-4 h-4" />
                  <span>Go to Super Admin</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}

              {(user.role === 'salon_owner' || user.role === 'super_admin') && (
                <Link
                  to="/admin"
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gold-500/15 text-gold-300 border border-gold-500/40 hover:bg-gold-500/25 font-bold text-xs"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Go to Salon Admin</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}

              <button
                onClick={logout}
                className="col-span-full py-2.5 px-4 rounded-xl bg-salon-800 hover:bg-salon-750 text-salon-300 text-xs font-semibold"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          /* Primary Google Sign-In Card */
          <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-gold-500/30 space-y-6 bg-salon-900/90 text-slate-100 shadow-2xl">
            
            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-3">
              <button
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm shadow-xl flex items-center justify-center gap-3 transition-transform active:scale-98"
              >
                {/* Google SVG Logo */}
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>{isLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>
            </div>

            {/* Role Explanation Accordion */}
            <div className="pt-2 border-t border-salon-800 space-y-2 text-xs">
              <span className="text-[11px] font-semibold text-salon-400 uppercase tracking-wider block">
                Platform Role Authorization Model:
              </span>

              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-salon-950/80 border border-salon-800 flex items-start gap-3">
                  <div className="w-6 h-6 rounded-lg bg-purple-500/20 text-purple-300 flex items-center justify-center shrink-0 text-xs font-bold mt-0.5">
                    1
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block">super_admin (Platform Owner)</span>
                    <p className="text-salon-400 text-[11px] mt-0.5">
                      Full access to all tenant salons, platform payout disbursement, and assigning salon owners.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-salon-950/80 border border-salon-800 flex items-start gap-3">
                  <div className="w-6 h-6 rounded-lg bg-gold-500/20 text-gold-300 flex items-center justify-center shrink-0 text-xs font-bold mt-0.5">
                    2
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block">salon_owner (Assigned Salon)</span>
                    <p className="text-salon-400 text-[11px] mt-0.5">
                      Restricted strictly to their assigned salon's schedule, staff, and PayHere deposit ledger.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-salon-950/80 border border-salon-800 flex items-start gap-3">
                  <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 text-xs font-bold mt-0.5">
                    3
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block">customer (End User)</span>
                    <p className="text-salon-400 text-[11px] mt-0.5">
                      Default role for clients to track personal appointments and receive WhatsApp confirmations.
                    </p>
                  </div>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* Developer Sandbox 1-Click Role Switcher */}
        <div className="glass-panel rounded-3xl p-5 border border-salon-800 text-xs space-y-3 bg-salon-950/60">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-gold-400 font-semibold">
              <KeyRound className="w-4 h-4" />
              <span>Instant Demo Role Switcher (Sandbox & Preview)</span>
            </div>
            <span className="text-[10px] text-salon-500">1-Click Test</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            <button
              onClick={() => handleSelectDemoRole('super_admin')}
              className="p-3 rounded-xl bg-purple-950/40 hover:bg-purple-900/50 border border-purple-500/40 text-purple-200 text-left transition-all active:scale-95 space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold">Super Admin</span>
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              </div>
              <p className="text-[10px] text-purple-300/80">Full SaaS Platform</p>
            </button>

            <button
              onClick={() => handleSelectDemoRole('salon_owner', 'royal-salon')}
              className="p-3 rounded-xl bg-gold-500/10 hover:bg-gold-500/20 border border-gold-500/40 text-gold-300 text-left transition-all active:scale-95 space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold">Salon Owner</span>
                <Scissors className="w-3.5 h-3.5 text-gold-400" />
              </div>
              <p className="text-[10px] text-gold-400/80">Royal Salon Colombo</p>
            </button>

            <button
              onClick={() => handleSelectDemoRole('customer')}
              className="p-3 rounded-xl bg-emerald-950/40 hover:bg-emerald-900/50 border border-emerald-500/40 text-emerald-200 text-left transition-all active:scale-95 space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold">Customer</span>
                <User className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <p className="text-[10px] text-emerald-300/80">End Client Profile</p>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
