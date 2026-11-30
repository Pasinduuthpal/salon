import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  ShieldCheck, 
  Building2, 
  ArrowRight, 
  AlertCircle
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { user, loginWithGoogle, logout } = useAuth();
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
      setError(err.message || 'Failed to authenticate with Google. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] flex items-center justify-center p-4 py-12 animate-fade-in depth-bg">
      <div className="w-full max-w-md space-y-6">
        
        {/* Brand Header */}
        <div className="text-center space-y-3 animate-stagger-up stagger-1">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border border-[var(--theme-border-focus)] shadow-[var(--theme-focus-shadow)] mx-auto bg-[var(--theme-card)] p-1 float-slow">
            <img
              src="/images/salon-tharunya-logo.jpg"
              alt="Salon Tharunya & Academy"
              className="w-full h-full object-cover rounded-xl"
            />
          </div>
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold gold-gradient-text uppercase tracking-wider">
              Salon Tharunya & Academy
            </h1>
            <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1 max-w-sm mx-auto">
              Staff & Client Portal
            </p>
          </div>
        </div>

        {/* Current Auth Status Card */}
        {user ? (
          <div className="glass-elevated rounded-3xl p-6 sm:p-8 border border-[var(--theme-border-focus)] space-y-5 bg-[var(--theme-card)] text-[var(--theme-text)] float-shadow-lg animate-stagger-up stagger-2">
            <div className="flex items-center gap-4">
              <img
                src={user.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'}
                alt={user.displayName || 'User'}
                className="w-14 h-14 rounded-full object-cover border-2 border-[var(--theme-border-focus)] float-slow"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-lg font-bold text-[var(--theme-text)] truncate">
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
                <p className="text-xs text-[var(--theme-text-muted)] font-mono mt-0.5 truncate">{user.email}</p>
                {user.tenantId && (
                  <p className="text-[11px] text-[var(--theme-accent)] mt-1 font-mono">
                    Assigned Salon: <strong>{user.tenantId}</strong>
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 animate-stagger-up stagger-3">
              {user.role === 'super_admin' && (
                <Link
                  to="/super-admin"
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl [background-image:linear-gradient(135deg,#dfbc4b_0%,#c49927_50%,#a47c17_100%)] text-salon-950 font-bold text-xs shadow-[var(--theme-focus-shadow)]"
                >
                  <Building2 className="w-4 h-4" />
                  <span>Go to Super Admin</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}

              {(user.role === 'salon_owner' || user.role === 'super_admin') && (
                <Link
                  to="/admin"
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[var(--theme-accent)]/15 text-[var(--theme-accent)] border border-[var(--theme-accent)]/40 hover:bg-[var(--theme-accent)]/25 font-bold text-xs"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Go to Salon Admin</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}

              <button
                onClick={logout}
                className="col-span-full py-2.5 px-4 rounded-xl bg-[var(--theme-card-hover)] hover:bg-[var(--theme-card)] text-[var(--theme-text-muted)] text-xs font-semibold transition-colors border border-[var(--theme-border)]"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          /* Primary Google Sign-In Card */
          <div className="glass-elevated rounded-3xl p-6 sm:p-8 border border-[var(--theme-border-focus)] space-y-6 bg-[var(--theme-card)] text-[var(--theme-text)] float-shadow-lg animate-stagger-up stagger-2">
            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-3 animate-stagger-up stagger-3">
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

            <p className="text-center text-xs text-[var(--theme-text-muted)] animate-stagger-up stagger-4">
              Sign in with your Google account to access your salon management dashboard or client profile.
            </p>
          </div>
        )}

      </div>
    </div>
  );
};
