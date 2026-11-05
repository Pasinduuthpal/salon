import React, { useState } from 'react';
import { Service, ServiceCategory } from '../../types';
import { Clock, Check, Sparkles, Filter } from 'lucide-react';

interface ServiceSelectorProps {
  services: Service[];
  selectedService: Service | null;
  onSelectService: (service: Service) => void;
}

const CATEGORIES: { key: ServiceCategory | 'all'; label: string }[] = [
  { key: 'all', label: 'All Services' },
  { key: 'bridal', label: '✦ Bridal & Makeover' },
  { key: 'hair', label: 'Hair & Styling' },
  { key: 'color', label: 'Color & Highlights' },
  { key: 'facial', label: 'Facial Esthetics' },
  { key: 'spa', label: 'Head Spa & Scalp' },
  { key: 'grooming', label: 'Beard & Grooming' },
  { key: 'packages', label: 'VIP Packages' },
];

export const ServiceSelector: React.FC<ServiceSelectorProps> = ({
  services,
  selectedService,
  onSelectService,
}) => {
  const [activeCategory, setActiveCategory] = useState<ServiceCategory | 'all'>('all');

  const filteredServices = services.filter((s) => {
    if (activeCategory === 'all') return true;
    return s.category === activeCategory;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Category Pills Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        <div className="flex items-center gap-1.5 text-xs text-gold-400 font-medium mr-1 pl-1">
          <Filter className="w-3.5 h-3.5" />
          <span>Filter:</span>
        </div>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            onClick={() => setActiveCategory(cat.key)}
            className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
              activeCategory === cat.key
                ? 'bg-gold-500 text-salon-950 shadow-glow-gold'
                : 'bg-salon-900/80 text-salon-300 hover:text-white hover:bg-salon-800/80 border border-salon-800'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredServices.map((service) => {
          const isSelected = selectedService?.id === service.id;

          return (
            <div
              key={service.id}
              onClick={() => onSelectService(service)}
              className={`relative group cursor-pointer rounded-2xl p-5 transition-all duration-300 border ${
                isSelected
                  ? 'glass-card-active scale-[1.01]'
                  : 'glass-panel glass-panel-hover border-salon-800'
              }`}
            >
              {service.featured && (
                <div className="absolute top-4 right-4 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gold-500/20 border border-gold-500/40 text-gold-300 text-[11px] font-semibold">
                  <Sparkles className="w-3 h-3" />
                  <span>Signature</span>
                </div>
              )}

              <div className="flex gap-4">
                {service.imageUrl && (
                  <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-salon-800 border border-gold-500/20">
                    <img
                      src={service.imageUrl}
                      alt={service.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 pr-16">
                    <h3 className="font-serif text-lg font-bold text-slate-100 group-hover:text-gold-200 transition-colors">
                      {service.name}
                    </h3>
                  </div>

                  <p className="text-xs text-salon-400 mt-1 line-clamp-2 leading-relaxed">
                    {service.description}
                  </p>

                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-salon-800/60">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 text-xs text-salon-300 font-medium">
                        <Clock className="w-3.5 h-3.5 text-gold-400" />
                        {service.durationMinutes} min
                      </span>
                      <span className="text-xs uppercase tracking-wider text-salon-500 font-semibold">
                        {service.category}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-serif text-lg font-bold gold-gradient-text">
                        LKR {service.price.toLocaleString()}
                      </span>
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-gold-500 text-salon-950 shadow-glow-gold'
                            : 'border border-salon-700 text-transparent group-hover:border-gold-500/50'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 font-bold" />
                      </div>
                    </div>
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
