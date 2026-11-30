import React, { useState, useEffect } from 'react';
import { Tenant, PlatformPayoutRecord, Appointment, Customer } from '../types';
import { bookingService } from '../services/bookingService';
import { 
  Building2, 
  DollarSign, 
  TrendingUp, 
  ShieldCheck, 
  Plus, 
  ExternalLink, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  ArrowUpRight, 
  Send, 
  Search,
  Sparkles,
  Layers,
  Settings,
  AlertCircle,
  Edit3,
  Landmark,
  CreditCard,
  CheckCircle,
  Users,
  Building2 as Building2Icon,
  Sun,
  Moon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';

export const SuperAdminPortal: React.FC = () => {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [payouts, setPayouts] = useState<PlatformPayoutRecord[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewTenantModal, setShowNewTenantModal] = useState(false);
  const [selectedTenantForEdit, setSelectedTenantForEdit] = useState<Tenant | null>(null);
  const [selectedTenantForPayout, setSelectedTenantForPayout] = useState<Tenant | null>(null);
  const [payoutAmount, setPayoutAmount] = useState<number>(0);
  const [payoutNote, setPayoutNote] = useState('Bi-weekly deposit disbursement');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [showAssignOwnerModal, setShowAssignOwnerModal] = useState(false);
  const [selectedTenantForOwner, setSelectedTenantForOwner] = useState<Tenant | null>(null);

  const loadData = async () => {
    setTenants(bookingService.getTenants());
    setPayouts(bookingService.getPayoutHistory());

    // Cloud-first: fetch from Firestore, fall back to local cache
    const [appts, custs] = await Promise.allSettled([
      bookingService.fetchAllAppointmentsFromFirestore(),
      bookingService.fetchCustomersFromFirestore(undefined, true),
    ]);

    if (appts.status === 'fulfilled') setAppointments(appts.value);
    else setAppointments(bookingService.getAllSystemAppointments());

    if (custs.status === 'fulfilled') setCustomers(custs.value);
    else setCustomers(bookingService.getCustomers(undefined, true));
  };

  useEffect(() => {
    loadData();
    const unsub = bookingService.subscribe(loadData);
    return () => unsub();
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Aggregated platform KPIs
  const totalDepositsProcessed = appointments
    .filter((a) => a.paymentStatus === 'paid' && (a.depositAmount || a.advanceAmount))
    .reduce((sum, a) => sum + (a.depositAmount || a.advanceAmount || 0), 0);

  const totalOwedToSalons = tenants.reduce((sum, t) => sum + (t.balanceOwed || 0), 0);
  const totalPlatformBookings = appointments.length;

  const handleDisbursePayout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantForPayout || payoutAmount <= 0) return;

    bookingService.recordTenantPayout(selectedTenantForPayout.id, payoutAmount, payoutNote);
    showToast(`Successfully disbursed LKR ${payoutAmount.toLocaleString()} to ${selectedTenantForPayout.name}`);
    setSelectedTenantForPayout(null);
    setPayoutAmount(0);
  };

  const filteredTenants = tenants.filter((t) =>
    t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.slug.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen py-4 sm:py-8 px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6 sm:space-y-8 animate-fade-in">
      
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed top-20 sm:top-24 right-4 sm:right-6 left-4 sm:left-auto z-50 p-3 sm:p-4 rounded-2xl bg-gold-500 text-salon-950 font-bold text-xs shadow-2xl shadow-gold-500/20 flex items-center gap-2 animate-slide-up border border-gold-400 max-w-md sm:max-w-sm">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span className="truncate">{toastMsg}</span>
        </div>
      )}

      {/* Super Admin Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-salon-800 pb-5 sm:pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-100">
              Master SaaS Platform Portal
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 text-[11px] font-semibold">
              Super Admin
            </span>
          </div>
          <p className="text-xs text-salon-400 mt-1">
            Global multi-tenant salon management, Firebase Auth custom claims role assignment, PayHere centralized deposit ledger, and bi-weekly owner disbursements.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => {
              setSelectedTenantForOwner(tenants[0] || null);
              setShowAssignOwnerModal(true);
            }}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-purple-950/40 hover:bg-purple-900/50 border border-purple-500/40 text-purple-200 text-xs font-bold transition-all whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0" />
            <span>Assign Owner Role</span>
          </button>

          <button
            onClick={() => setShowNewTenantModal(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl gold-gradient-button text-salon-950 text-xs font-bold shadow-md transition-transform active:scale-95 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Onboard Salon</span>
          </button>
        </div>
      </div>

      {/* Global Master Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-5 border border-salon-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-salon-400 uppercase tracking-wider font-semibold">
              Active Salon Tenants
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-serif text-3xl font-bold text-slate-100">{tenants.length}</span>
              <span className="text-xs text-emerald-400 font-semibold">100% active</span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-salon-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-salon-400 uppercase tracking-wider font-semibold">
              Total PayHere Deposits Processed
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-serif text-2xl sm:text-3xl font-bold text-emerald-400">
                LKR {totalDepositsProcessed.toLocaleString()}
              </span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-salon-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-salon-400 uppercase tracking-wider font-semibold">
              Pending Salon Payout Balances
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-serif text-2xl sm:text-3xl font-bold gold-gradient-text">
                LKR {totalOwedToSalons.toLocaleString()}
              </span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-gold-400">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-salon-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-salon-400 uppercase tracking-wider font-semibold">
              Total Platform Bookings
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-serif text-3xl font-bold text-slate-100">{totalPlatformBookings}</span>
              <span className="text-xs text-gold-400">Across salons</span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-salon-800 border border-salon-700 flex items-center justify-center text-slate-300">
            <Calendar className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Tenants Roster & Management */}
      <div className="glass-panel rounded-3xl p-4 sm:p-6 border border-salon-800 space-y-5 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-slate-100 flex items-center gap-2">
              <Layers className="w-5 h-5 text-gold-400 shrink-0" />
              <span>Multi-Tenant Portfolio ({tenants.length})</span>
            </h2>
            <p className="text-xs text-salon-400 mt-0.5">
              Each salon operates on its isolated slug (`/book/:salonSlug`) with independent pricing and deposit rules.
            </p>
          </div>

          <div className="relative w-full sm:w-auto">
            <Search className="w-4 h-4 text-salon-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search salon or slug..."
              className="w-full sm:w-64 pl-9 pr-4 py-2 rounded-xl bg-salon-950 border border-salon-700 text-xs text-slate-100 focus:outline-none focus:border-gold-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {filteredTenants.map((tenant) => {
            const tenantAppts = appointments.filter((a) => a.tenantId === tenant.id);
            const tenantServices = bookingService.getAllServices(tenant.id);

            return (
              <div
                key={tenant.id}
                className="rounded-2xl p-5 bg-salon-950/80 border border-salon-800 hover:border-gold-500/40 transition-all space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-serif text-base font-bold text-slate-100">{tenant.name}</h3>
                      <span className="font-mono text-xs text-gold-400">/{tenant.slug}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold uppercase border border-emerald-500/30">
                      {tenant.status}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                        tenant.themeMode === 'light'
                          ? 'bg-salon-50/20 text-slate-900 border-salon-200/50'
                          : 'bg-salon-950/40 text-slate-300 border-salon-700/50'
                      }`}
                    >
                      {tenant.themeMode === 'light' ? 'White' : 'Dark'}
                    </span>
                  </div>

                  <p className="text-xs text-salon-400 line-clamp-2">
                    {tenant.tagline || tenant.address}
                  </p>

                  <div className="p-3 rounded-xl bg-salon-900/90 border border-salon-800 text-xs space-y-1.5">
                    <div className="flex items-center justify-between text-salon-300">
                      <span>Deposit Policy:</span>
                      <span className={tenant.depositRequired ? "text-emerald-400 font-semibold" : "text-slate-400"}>
                        {tenant.depositRequired ? `Required (LKR ${tenant.depositAmount})` : 'Optional / Direct'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-salon-300">
                      <span>Active Catalog:</span>
                      <span className="font-semibold text-slate-100">{tenantServices.length} services</span>
                    </div>
                    <div className="flex items-center justify-between text-salon-300">
                      <span>Total Bookings:</span>
                      <span className="font-semibold text-slate-100">{tenantAppts.length} appointments</span>
                    </div>
                    <div className="flex items-center justify-between text-salon-300 pt-1 border-t border-salon-800">
                      <span className="font-bold text-gold-300">Accumulated Deposits Owed:</span>
                      <span className="font-bold text-emerald-400 font-mono">
                        LKR {(tenant.balanceOwed || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-salon-800/80">
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to={`/book/${tenant.slug}`}
                      className="py-2 px-3 rounded-xl bg-salon-900 hover:bg-salon-850 text-slate-200 border border-salon-700 text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-gold-400" />
                      <span>Live Portal</span>
                    </Link>

                    <button
                      onClick={() => {
                        bookingService.setActiveTenant(tenant.id);
                        window.location.href = '/admin';
                      }}
                      className="py-2 px-3 rounded-xl bg-salon-900 hover:bg-salon-850 text-gold-300 border border-gold-500/30 text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                    >
                      <span>Owner Admin</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1 pt-2 border-t border-salon-800/50">
                    <label className="text-[10px] text-salon-400 block mb-1">Portal Theme</label>
                    <select
                      value={tenant.themeMode ?? 'dark'}
                      onChange={(e) => {
                        const next = e.target.value as 'dark' | 'light';
                        bookingService.saveTenant({ ...tenant, themeMode: next });
                        showToast(`Theme set to ${next === 'light' ? 'White' : 'Black'} for ${tenant.name}`);
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 text-xs font-semibold focus:outline-none focus:border-gold-400"
                    >
                      <option value="dark">Black (Dark Mode)</option>
                      <option value="light">White (Light Mode)</option>
                    </select>
                  </div>

                  {tenant.balanceOwed > 0 && (
                    <button
                      onClick={() => {
                        setSelectedTenantForPayout(tenant);
                        setPayoutAmount(tenant.balanceOwed);
                      }}
                      className="w-full py-2 px-3 rounded-xl gold-gradient-button text-salon-950 text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Disburse Payout (LKR {tenant.balanceOwed.toLocaleString()})</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Payout History Ledger */}
      <div className="glass-panel rounded-3xl p-6 border border-salon-800 space-y-4">
        <h2 className="font-serif text-lg font-bold text-slate-100 flex items-center gap-2">
          <Clock className="w-4 h-4 text-emerald-400" />
          <span>PayHere Deposit Disbursement History</span>
        </h2>

        {payouts.length === 0 ? (
          <p className="text-xs text-salon-400 py-4">No disbursements recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-salon-800 text-salon-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="pb-3">Payout ID</th>
                  <th className="pb-3">Salon Tenant</th>
                  <th className="pb-3">Disbursed Amount</th>
                  <th className="pb-3">Disbursement Date</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-salon-800/60 text-slate-200">
                {payouts.map((p) => (
                  <tr key={p.id} className="hover:bg-salon-900/40">
                    <td className="py-3 font-mono text-gold-300">{p.id}</td>
                    <td className="py-3 font-semibold text-slate-100">{p.tenantName}</td>
                    <td className="py-3 font-bold text-emerald-400 font-mono">LKR {p.amount.toLocaleString()}</td>
                    <td className="py-3 text-salon-400">{new Date(p.processedAt || p.createdAt).toLocaleDateString()}</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold text-[10px]">
                        Processed
                      </span>
                    </td>
                    <td className="py-3 text-salon-400 italic">{p.note || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Global Customer Database */}
      <div className="glass-panel rounded-3xl p-4 sm:p-6 border border-salon-800 space-y-5 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-slate-100 flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Global Customer Database ({customers.length})</span>
            </h2>
            <p className="text-xs text-salon-400 mt-0.5">
              All customers across all salons. Auto-created from bookings, walk-ins, and WhatsApp.
            </p>
          </div>
        </div>

        {customers.length === 0 ? (
          <p className="text-xs text-salon-400 py-4">No customers recorded yet across any salon.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-salon-800 text-salon-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="pb-3">Customer</th>
                  <th className="pb-3">Salon</th>
                  <th className="pb-3">Contact</th>
                  <th className="pb-3">Visits</th>
                  <th className="pb-3">Total Spent</th>
                  <th className="pb-3">Last Visit</th>
                  <th className="pb-3">Source</th>
                  <th className="pb-3">Tags</th>
                  <th className="pb-3">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-salon-800/60 text-slate-200">
                {customers.map((cust) => {
                  const tenant = tenants.find((t) => t.id === cust.tenantId);
                  return (
                    <tr key={cust.id} className="hover:bg-salon-900/40">
                      <td className="py-3">
                        <div className="font-semibold text-slate-100">{cust.name}</div>
                        <div className="text-[10px] text-salon-500 font-mono">{cust.id.slice(0, 12)}...</div>
                      </td>
                      <td className="py-3 font-semibold text-gold-400">{tenant?.name || cust.tenantId}</td>
                      <td className="py-3 text-salon-300">
                        <div>{cust.phone}</div>
                        {cust.email && <div className="text-[10px] text-salon-500">{cust.email}</div>}
                      </td>
                      <td className="py-3 font-semibold text-gold-400">{cust.totalVisits}</td>
                      <td className="py-3 font-semibold text-emerald-400">LKR {cust.totalSpent.toLocaleString()}</td>
                      <td className="py-3 text-salon-400">
                        {cust.lastVisit ? format(new Date(cust.lastVisit), 'MMM d, yyyy') : '—'}
                      </td>
                      <td className="py-3">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                          cust.source === 'web' ? 'bg-blue-500/15 text-blue-300 border-blue-500/30' :
                          cust.source === 'walk-in' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' :
                          cust.source === 'whatsapp' ? 'bg-green-500/15 text-green-300 border-green-500/30' :
                          'bg-salon-600/15 text-salon-300 border-salon-600/30'
                        }`}>
                          {cust.source}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-1">
                          {cust.tags.map((tag, i) => (
                            <span key={i} className="px-1.5 py-0.5 rounded bg-salon-800 text-salon-300 text-[10px] border border-salon-700">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 text-salon-400">{format(new Date(cust.createdAt), 'MMM d, yyyy')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* DISBURSE PAYOUT MODAL */}
      {selectedTenantForPayout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-salon-950/80 backdrop-blur-md animate-fade-in overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl p-4 sm:p-6 bg-salon-900 border border-gold-500/30 text-slate-100 shadow-2xl space-y-4 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg sm:text-xl font-bold gold-gradient-text truncate pr-2">
                Disburse Platform Deposits
              </h3>
              <button
                onClick={() => setSelectedTenantForPayout(null)}
                className="p-1 rounded-lg text-salon-400 hover:text-white shrink-0"
              >
                <span className="text-xl leading-none">&times;</span>
              </button>
            </div>
            <p className="text-xs text-salon-300">
              Transfer PayHere collected upfront deposits to <strong>{selectedTenantForPayout.name}</strong>.
            </p>

            <form onSubmit={handleDisbursePayout} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Disbursement Amount (LKR)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={selectedTenantForPayout.balanceOwed}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-sm font-mono focus:outline-none focus:border-gold-400"
                />
              </div>

              <div>
                <label className="block text-salon-300 font-semibold mb-1">Disbursement Note / Reference</label>
                <input
                  type="text"
                  value={payoutNote}
                  onChange={(e) => setPayoutNote(e.target.value)}
                  placeholder="e.g. Bank Transfer Ref: SL-9842"
                  className="w-full px-3.5 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-salon-800">
                <button
                  type="button"
                  onClick={() => setSelectedTenantForPayout(null)}
                  className="px-4 py-2 rounded-xl bg-salon-800 text-salon-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl gold-gradient-button text-salon-950 font-bold"
                >
                  Confirm Payout
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ONBOARD NEW TENANT MODAL */}
      {showNewTenantModal && (
        <NewTenantModal
          onClose={() => setShowNewTenantModal(false)}
          onSuccess={(newTenant) => {
            bookingService.saveTenant(newTenant);
            setShowNewTenantModal(false);
            showToast(`Tenant "${newTenant.name}" onboarded successfully! Access at /book/${newTenant.slug}`);
          }}
        />
      )}

      {/* ASSIGN SALON OWNER MODAL */}
      {showAssignOwnerModal && (
        <AssignOwnerModal
          tenants={tenants}
          initialTenantId={selectedTenantForOwner?.id || tenants[0]?.id || 'salon-tharunya'}
          onClose={() => setShowAssignOwnerModal(false)}
          onSuccess={(email, tenantId) => {
            setShowAssignOwnerModal(false);
            showToast(`Assigned ${email} as Salon Owner of ${tenantId}!`);
            loadData();
          }}
        />
      )}

    </div>
  );
};

// Subcomponent: Assign Salon Owner Modal (Firebase Auth Custom Claims)
const AssignOwnerModal: React.FC<{
  tenants: Tenant[];
  initialTenantId: string;
  onClose: () => void;
  onSuccess: (email: string, tenantId: string) => void;
}> = ({ tenants, initialTenantId, onClose, onSuccess }) => {
  const [targetEmail, setTargetEmail] = useState('');
  const [tenantId, setTenantId] = useState(initialTenantId);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetEmail || !tenantId) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const tenant = bookingService.getTenantById(tenantId);
      if (tenant) {
        bookingService.saveTenant({
          ...tenant,
          ownerEmail: targetEmail.trim(),
          ownerName: targetEmail.trim().split('@')[0],
        });
      }
      onSuccess(targetEmail.trim(), tenantId);
    } catch (err: any) {
      setError(err.message || 'Failed to assign salon owner role.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-salon-950/80 backdrop-blur-md animate-fade-in overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl p-4 sm:p-6 bg-salon-900 border border-purple-500/40 text-slate-100 shadow-2xl space-y-4 my-auto max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif text-base sm:text-lg font-bold text-slate-100">
                Assign Salon Owner Claim
              </h3>
              <p className="text-[10px] sm:text-[11px] text-salon-400">
                Sets Firebase Auth claim <code>{`{ role: "salon_owner" }`}</code>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-salon-400 hover:text-white shrink-0">
            <span className="text-xl leading-none">&times;</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block text-salon-300 font-semibold mb-1">Salon Owner Google Email</label>
            <input
              type="email"
              required
              value={targetEmail}
              onChange={(e) => setTargetEmail(e.target.value)}
              placeholder="owner@gmail.com"
              className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 focus:outline-none focus:border-purple-400 font-mono"
            />
          </div>

          <div>
            <label className="block text-salon-300 font-semibold mb-1">Target Salon Tenant</label>
            <select
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 focus:outline-none focus:border-purple-400"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (/{t.slug})
                </option>
              ))}
            </select>
          </div>

          <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/20 text-[11px] space-y-1 text-purple-200">
            <span className="font-semibold block">Claim Metadata to be Embedded:</span>
            <code className="text-purple-300 font-mono block">
              {JSON.stringify({ role: 'salon_owner', tenantId })}
            </code>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-salon-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-salon-800 text-salon-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold transition-all shadow-md"
            >
              {isSubmitting ? 'Setting Claim...' : 'Assign Role'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const NewTenantModal: React.FC<{
  onClose: () => void;
  onSuccess: (tenant: Tenant) => void;
}> = ({ onClose, onSuccess }) => {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [tagline, setTagline] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [mapsUrl, setMapsUrl] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [depositRequired, setDepositRequired] = useState(true);
  const [depositAmount, setDepositAmount] = useState(500);
  const [depositPaymentMethod, setDepositPaymentMethod] = useState<'bank_transfer' | 'payhere' | 'both'>('both');
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const [bankName, setBankName] = useState('Commercial Bank of Ceylon');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [bankInstructions, setBankInstructions] = useState('Please mention your Booking Reference Number in the deposit slip remarks and send the screenshot via WhatsApp.');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, '-') || name.toLowerCase().replace(/[^a-z0-9]/g, '-');

    const newTenant: Tenant = {
      id: cleanSlug,
      name: name.trim(),
      slug: cleanSlug,
      tagline: tagline.trim(),
      ownerUid: `owner_${cleanSlug}_uid`,
      ownerName: ownerName.trim() || name.trim(),
      ownerEmail: ownerEmail.trim(),
      phone: phone.trim(),
      address: address.trim(),
      mapsUrl: mapsUrl.trim(),
      depositRequired,
      depositAmount: depositRequired ? depositAmount : 0,
      depositPaymentMethod,
      bankDetails: depositRequired && (depositPaymentMethod === 'bank_transfer' || depositPaymentMethod === 'both') ? {
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        accountHolderName: accountHolderName.trim() || name.trim(),
        branchName: branchName.trim(),
        instructions: bankInstructions.trim(),
      } : undefined,
      status: 'active',
      balanceOwed: 0,
      currency: 'LKR',
      themeColor: '#D4AF37',
      themeMode,
      createdAt: new Date().toISOString(),
    };

    onSuccess(newTenant);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-salon-950/80 backdrop-blur-md animate-fade-in overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl p-4 sm:p-6 bg-salon-900 border border-gold-500/30 text-slate-100 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto my-auto">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-lg sm:text-xl font-bold gold-gradient-text truncate pr-2">
            Onboard New Salon Tenant
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg text-salon-400 hover:text-white shrink-0">
            <span className="text-xl leading-none">&times;</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          
          {/* Basic Info */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-salon-950 border border-salon-800 space-y-3">
            <h4 className="font-bold text-gold-400 flex items-center gap-2">
              <Building2 className="w-4 h-4 shrink-0" />
              Basic Information
            </h4>
            
            <div>
              <label className="block text-salon-300 font-semibold mb-1">Salon Business Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slug) setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '-'));
                  if (!accountHolderName) setAccountHolderName(e.target.value);
                }}
                placeholder="e.g. Elegance Hair Lounge"
                className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
              />
            </div>

            <div>
              <label className="block text-salon-300 font-semibold mb-1">URL Identifier Slug (/book/:slug)</label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="elegance-lounge"
                className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 font-mono focus:outline-none focus:border-gold-400"
              />
            </div>

            <div>
              <label className="block text-salon-300 font-semibold mb-1">Tagline / Specialization</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Bespoke hair design & esthetics"
                className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Contact Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+94 77 000 0000"
                  className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                />
              </div>
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Google Maps URL</label>
                <input
                  type="url"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  placeholder="https://maps.app.goo.gl/..."
                  className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-salon-300 font-semibold mb-1">Location Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Colombo 07"
                className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Owner Email</label>
                <input
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="owner@salon.lk"
                  className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                />
              </div>
              <div>
                <label className="block text-salon-300 font-semibold mb-1">Owner Name</label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Salon Owner Name"
                  className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                />
              </div>
            </div>
          </div>

          {/* Theme / Appearance */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-salon-950 border border-salon-800 space-y-3">
            <h4 className="font-bold text-gold-400 flex items-center gap-2">
              <Sun className="w-4 h-4 shrink-0" />
              Appearance & Theme
            </h4>
            <div>
              <label className="block text-salon-300 font-semibold mb-1">Customer Portal Theme</label>
              <select
                value={themeMode}
                onChange={(e) => setThemeMode(e.target.value as 'dark' | 'light')}
                className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
              >
                <option value="dark">Black (Dark Mode)</option>
                <option value="light">White (Light Mode)</option>
              </select>
              <p className="text-[10px] text-salon-500 mt-1">
                Controls the black/white theme of the salon's public booking page. Super admin only.
              </p>
            </div>
          </div>

          {/* Deposit Policy & Bank Details */}
          <div className="p-4 rounded-xl bg-salon-950 border border-salon-800 space-y-3">
            <h4 className="font-bold text-gold-400 flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              Deposit Policy & Bank Details
            </h4>

            <div className="flex items-center justify-between p-3 rounded-lg bg-salon-900 border border-salon-700">
              <span className="text-slate-200 font-semibold">Require Upfront Deposit</span>
              <input
                type="checkbox"
                checked={depositRequired}
                onChange={(e) => setDepositRequired(e.target.checked)}
                className="w-5 h-5 accent-gold-500"
              />
            </div>

            {depositRequired && (
              <div className="space-y-3 border-t border-salon-800 pt-3 animate-fade-in">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-salon-300 font-semibold mb-1">Deposit Amount (LKR)</label>
                    <input
                      type="number"
                      min="100"
                      step="50"
                      value={depositAmount}
                      onChange={(e) => setDepositAmount(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 font-mono focus:outline-none focus:border-gold-400"
                    />
                  </div>
                  <div>
                    <label className="block text-salon-300 font-semibold mb-1">Deposit Payment Method</label>
                    <select
                      value={depositPaymentMethod}
                      onChange={(e) => setDepositPaymentMethod(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl bg-salon-900 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                    >
                      <option value="both">Both (Bank Transfer + PayHere)</option>
                      <option value="bank_transfer">Bank Transfer Only</option>
                      <option value="payhere">PayHere Online Only</option>
                    </select>
                  </div>
                </div>

                {(depositPaymentMethod === 'bank_transfer' || depositPaymentMethod === 'both') && (
                  <div className="p-4 rounded-xl bg-salon-900 border border-gold-500/30 space-y-3 border-t border-gold-500/20 pt-3">
                    <h5 className="font-bold text-gold-300 flex items-center gap-2">
                      <Landmark className="w-4 h-4" />
                      Salon Bank Account Details (Displayed to Clients)
                    </h5>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-salon-300 font-semibold mb-1">Bank Name</label>
                        <input
                          type="text"
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                          placeholder="Commercial Bank of Ceylon"
                          className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                        />
                      </div>
                      <div>
                        <label className="block text-salon-300 font-semibold mb-1">Account Holder Name</label>
                        <input
                          type="text"
                          value={accountHolderName}
                          onChange={(e) => setAccountHolderName(e.target.value)}
                          placeholder="Salon Business Name"
                          className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-salon-300 font-semibold mb-1">Account Number</label>
                        <input
                          type="text"
                          value={accountNumber}
                          onChange={(e) => setAccountNumber(e.target.value)}
                          placeholder="800 1234 5678"
                          className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 font-mono focus:outline-none focus:border-gold-400"
                        />
                      </div>
                      <div>
                        <label className="block text-salon-300 font-semibold mb-1">Branch Name</label>
                        <input
                          type="text"
                          value={branchName}
                          onChange={(e) => setBranchName(e.target.value)}
                          placeholder="Minuwangoda Branch"
                          className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 focus:outline-none focus:border-gold-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-salon-300 font-semibold mb-1">Transfer Instructions (shown to clients)</label>
                      <textarea
                        value={bankInstructions}
                        onChange={(e) => setBankInstructions(e.target.value)}
                        rows={3}
                        placeholder="Please mention your Booking Reference Number in the deposit slip remarks and send the screenshot via WhatsApp."
                        className="w-full px-3 py-2 rounded-xl bg-salon-950 border border-salon-700 text-slate-100 text-xs focus:outline-none focus:border-gold-400 resize-none"
                      />
                    </div>
                  </div>
                )}

                {depositPaymentMethod === 'payhere' && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px]">
                    <p className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      PayHere online card payments will be enabled for deposits. Ensure PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET are configured in Firebase Functions secrets.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-salon-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-salon-800 text-salon-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl gold-gradient-button text-salon-950 font-bold shadow-md"
            >
              Launch Tenant
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
