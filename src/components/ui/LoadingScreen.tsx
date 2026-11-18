import React from 'react';
import { Clock, Sparkles, Building2 } from 'lucide-react';

interface LoadingScreenProps {
  message?: string;
  showBrand?: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  message = 'Loading salon experience...',
  showBrand = true,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-salon-950 text-slate-100">
      {showBrand && (
        <div className="mb-8 animate-bounce-in">
          <div className="w-16 h-16 rounded-2xl bg-gold-500/20 border border-gold-500/40 flex items-center justify-center mb-3 shadow-glow-gold">
            <Building2 className="w-8 h-8 text-gold-400" />
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-100">
            Salon Tharunya
          </h2>
          <p className="text-xs text-gold-400 uppercase tracking-widest mt-1">
            Beauty, Hair & Bridal Salon
          </p>
        </div>
      )}

      <div className="flex flex-col items-center gap-4 animate-fade-in">
        <div className="w-10 h-10 rounded-full border-4 border-salon-800 border-t-gold-500 animate-spin" />
        <span className="text-sm text-salon-400 font-medium animate-pulse-subtle">
          {message}
        </span>
      </div>

      {/* Decorative shimmer bars */}
      <div className="mt-12 flex flex-col gap-2 w-full max-w-xs">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-1 bg-salon-800/50 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-transparent via-gold-500/40 to-transparent animate-shimmer w-full" />
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Skeleton placeholder for list items while data loads
 */
export const BookingSkeleton: React.FC = () => {
  return (
    <div className="space-y-3 animate-fade-in">
      {/* Service cards skeleton */}
      {[1, 2, 3].map((i) => (
        <div key={i} className="p-3.5 rounded-2xl bg-salon-950 border border-salon-800 flex items-center justify-between animate-pulse-subtle">
          <div className="min-w-0 pr-3">
            <div className="h-4 bg-salon-800/50 rounded w-3/4 mb-2" />
            <div className="h-3 bg-salon-800/50 rounded w-1/2" />
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-5 h-5 rounded-full bg-salon-800/50" />
            <div className="h-4 bg-salon-800/50 rounded w-12" />
          </div>
        </div>
      ))}
    </div>
  );
};

/**
 * Skeleton for appointment list
 */
export const AppointmentSkeleton: React.FC = () => {
  return (
    <div className="space-y-3 animate-fade-in">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="p-4 rounded-2xl bg-salon-950 border border-salon-800 flex justify-between items-center animate-pulse-subtle">
          <div>
            <div className="h-4 bg-salon-800/50 rounded w-2/3 mb-1.5" />
            <div className="h-3 bg-salon-800/50 rounded w-1/3" />
          </div>
          <div className="text-right">
            <div className="h-3 bg-salon-800/50 rounded w-24 mb-1" />
            <div className="h-2 bg-salon-800/50 rounded w-16" />
          </div>
        </div>
      ))}
    </div>
  );
};
