import React from 'react';
import { StaffMember } from '../../types';
import { Star, Check, Sparkles, UserCheck } from 'lucide-react';

interface StaffSelectorProps {
  staff: StaffMember[];
  selectedStaffId: string;
  onSelectStaffId: (staffId: string) => void;
}

export const StaffSelector: React.FC<StaffSelectorProps> = ({
  staff,
  selectedStaffId,
  onSelectStaffId,
}) => {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Option 1: Any Available Specialist */}
        <div
          onClick={() => onSelectStaffId('any')}
          className={`cursor-pointer rounded-2xl p-5 transition-all duration-300 border relative ${
            selectedStaffId === 'any'
              ? 'glass-card-active scale-[1.01]'
              : 'glass-panel glass-panel-hover border-salon-800'
          }`}
        >
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full gold-gradient-bg flex items-center justify-center shrink-0 shadow-glow-gold">
              <Sparkles className="w-8 h-8 text-salon-950" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-lg font-bold text-slate-100">
                  Any Available Specialist
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-semibold uppercase tracking-wider">
                  Fastest
                </span>
              </div>
              <p className="text-xs text-salon-400 mt-1">
                We'll automatically match you with our top available master artist for your chosen time.
              </p>
            </div>

            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                selectedStaffId === 'any'
                  ? 'bg-gold-500 text-salon-950 shadow-glow-gold'
                  : 'border border-salon-700 text-transparent'
              }`}
            >
              <Check className="w-3.5 h-3.5 font-bold" />
            </div>
          </div>
        </div>

        {/* Individual Staff Cards */}
        {staff.map((member) => {
          const isSelected = selectedStaffId === member.id;

          return (
            <div
              key={member.id}
              onClick={() => onSelectStaffId(member.id)}
              className={`cursor-pointer rounded-2xl p-5 transition-all duration-300 border relative group ${
                isSelected
                  ? 'glass-card-active scale-[1.01]'
                  : 'glass-panel glass-panel-hover border-salon-800'
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="relative shrink-0">
                  <div className="w-16 h-16 rounded-full overflow-hidden bg-salon-800 border-2 border-gold-500/30 group-hover:border-gold-500 transition-colors">
                    <img
                      src={member.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'}
                      alt={member.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute -bottom-1 -right-1 bg-salon-900 px-1.5 py-0.5 rounded-md border border-gold-500/40 flex items-center gap-0.5 text-[10px] text-gold-300 font-bold">
                    <Star className="w-2.5 h-2.5 fill-gold-400 text-gold-400" />
                    <span>{member.rating}</span>
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-serif text-lg font-bold text-slate-100 group-hover:text-gold-200 transition-colors">
                          {member.name}
                        </h3>
                        {member.gender && (
                          <span className={`text-[9px] px-2 py-0.5 rounded-full font-semibold border ${
                            member.gender === 'female'
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              : 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                          }`}>
                            {member.gender === 'female' ? 'Female Stylist' : 'Male Stylist'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gold-400/90 font-medium">
                        {member.title}
                      </p>
                    </div>

                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                        isSelected
                          ? 'bg-gold-500 text-salon-950 shadow-glow-gold'
                          : 'border border-salon-700 text-transparent group-hover:border-gold-500/50'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 font-bold" />
                    </div>
                  </div>

                  <p className="text-xs text-salon-400 mt-1 line-clamp-1">
                    {member.bio}
                  </p>

                  <div className="flex flex-wrap gap-1 mt-2">
                    {member.specialties.slice(0, 2).map((spec, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-md bg-salon-800/80 text-salon-300 text-[10px] font-medium border border-salon-700/60"
                      >
                        {spec}
                      </span>
                    ))}
                    {member.specialties.length > 2 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-salon-800/50 text-salon-400 text-[10px]">
                        +{member.specialties.length - 2}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
