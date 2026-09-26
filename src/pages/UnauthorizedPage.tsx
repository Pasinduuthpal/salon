import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert, ArrowLeft, Home, Lock, Building2, Scissors } from 'lucide-react';

export const UnauthorizedPage: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();
  const attemptedPath = (location.state as any)?.attemptedPath || 'Restricted Portal';

  return (
    <div className="min-h-[calc(100vh-80px)] flex items-center justify-center p-4 py-12 animate-fade-in">
      <div className="w-full max-w-lg glass-panel rounded-3xl p-8 border border-rose-500/40 text-slate-100 text-center space-y-6 bg-salon-900/90 shadow-2xl">
        
        {/* Shield Icon */}
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto shadow-lg shadow-rose-500/10">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="text-[11px] uppercase tracking-widest text-rose-400 font-bold px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 inline-block">
            403 • Access Denied
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-100">
            Unauthorized Role Permission
          </h1>
          <p className="text-xs sm:text-sm text-salon-300 max-w-sm mx-auto leading-relaxed">
            Your authenticated role (<strong className="text-gold-300">{user?.role || 'Guest'}</strong>) does not have custom claim authorization to access <code className="text-rose-300 font-mono text-xs">{attemptedPath}</code>.
          </p>
        </div>

        {/* User Identity Snapshot */}
        {user && (
          <div className="p-4 rounded-2xl bg-salon-950 border border-salon-800 text-left text-xs space-y-1.5">
            <div className="flex justify-between items-center text-salon-400">
              <span>Account:</span>
              <strong className="text-slate-200">{user.email}</strong>
            </div>
            <div className="flex justify-between items-center text-salon-400">
              <span>JWT Claim Role:</span>
              <span className="px-2 py-0.5 rounded bg-salon-800 text-gold-300 font-mono text-[11px]">
                {user.role}
              </span>
            </div>
            {user.tenantId && (
              <div className="flex justify-between items-center text-salon-400">
                <span>Assigned Tenant:</span>
                <span className="text-gold-400 font-mono text-[11px]">{user.tenantId}</span>
              </div>
            )}
          </div>
        )}

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/login"
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-salon-800 hover:bg-salon-750 text-slate-200 text-xs font-semibold transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Switch Account / Role</span>
          </Link>

          <Link
            to="/"
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold text-xs shadow-glow-gold"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Return to Booking Home</span>
          </Link>
        </div>

      </div>
    </div>
  );
};
