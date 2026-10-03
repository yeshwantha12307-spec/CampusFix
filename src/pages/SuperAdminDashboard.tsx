import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Crown,
  Building2,
  Users,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Plus,
  ArrowRight,
  TrendingUp,
  Shield,
  Activity,
  Globe,
  Settings,
  X,
  ExternalLink,
  Power,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Tenant } from '../types';

interface SuperAdminDashboardProps {
  onNavigate: (view: string) => void;
}

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({ onNavigate }) => {
  const {
    tenants,
    currentTenant,
    switchTenant,
    registerNewTenant,
    updateTenantStatus,
    allComplaints,
    activeRole,
    switchRole,
  } = useApp();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    domain: '',
    adminName: '',
    adminEmail: '',
    phone: '',
    city: '',
    state: '',
  });

  // Calculate platform aggregations
  const totalColleges = tenants.length;
  const activeColleges = tenants.filter((t) => t.status === 'active').length;
  const totalPlatformUsers = tenants.reduce((acc, t) => acc + (t.activeUsersCount || 100), 0);
  const totalComplaints = allComplaints.length;
  const resolvedComplaints = allComplaints.filter((c) => c.status === 'Resolved').length;
  const resolutionRate =
    totalComplaints > 0 ? Math.round((resolvedComplaints / totalComplaints) * 100) : 100;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.domain || !formData.adminEmail) return;

    registerNewTenant(formData);
    setShowCreateModal(false);
    setFormData({
      name: '',
      domain: '',
      adminName: '',
      adminEmail: '',
      phone: '',
      city: '',
      state: '',
    });
  };

  const handleEnterTenant = (tenant: Tenant) => {
    switchTenant(tenant.id);
    switchRole('admin');
    onNavigate('admin-dashboard');
  };

  return (
    <div className="py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300">
              <Crown className="w-4 h-4" />
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              Platform Control Plane
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-500/20 text-blue-300 border border-blue-500/30">
              Super Administrator Access
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            CampusFix AI Multi-Tenant SaaS Platform
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
            Global institution management, cross-tenant isolation enforcement, and infrastructure telemetry.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-500/30 transition-all cursor-pointer shrink-0 hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4" />
          <span>Onboard New Institution</span>
        </button>
      </div>

      {/* Platform Metric Cards (Requirement 19) */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-medium mb-1">
            <Building2 className="w-4 h-4 text-blue-600" />
            <span>Total Colleges</span>
          </div>
          <div className="text-2xl font-black text-slate-900">{totalColleges}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">SaaS Tenancies</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-medium mb-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Active Colleges</span>
          </div>
          <div className="text-2xl font-black text-emerald-600">{activeColleges}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">100% Operational</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-medium mb-1">
            <Users className="w-4 h-4 text-indigo-600" />
            <span>Total Users</span>
          </div>
          <div className="text-2xl font-black text-slate-900">
            {totalPlatformUsers.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Students, Staff &amp; Faculty</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-medium mb-1">
            <Layers className="w-4 h-4 text-amber-600" />
            <span>Total Complaints</span>
          </div>
          <div className="text-2xl font-black text-slate-900">{totalComplaints}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Platform Wide</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-medium mb-1">
            <Activity className="w-4 h-4 text-emerald-600" />
            <span>Resolved Issues</span>
          </div>
          <div className="text-2xl font-black text-slate-900">{resolvedComplaints}</div>
          <div className="text-[10px] text-emerald-600 font-bold mt-0.5">{resolutionRate}% Rate</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-medium mb-1">
            <Globe className="w-4 h-4 text-cyan-600" />
            <span>SaaS Health</span>
          </div>
          <div className="text-xs font-black text-emerald-700 mt-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Healthy (99.9%)</span>
          </div>
          <div className="text-[10px] text-slate-400 mt-1">Multi-Region RLS</div>
        </div>
      </div>

      {/* Institutions Directory Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Provisioned Institutions (Tenants)</h2>
            <p className="text-xs text-slate-500">
              Each institution possesses its own isolated schema, departments, locations, and audit logs.
            </p>
          </div>
          <div className="text-xs font-bold text-slate-500">
            Current Workspace:{' '}
            <span className="text-blue-600 font-extrabold">{currentTenant.name}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Institution Name</th>
                <th className="py-3.5 px-4">Tenant ID</th>
                <th className="py-3.5 px-4">Domain</th>
                <th className="py-3.5 px-4">Environment</th>
                <th className="py-3.5 px-4">Admin Officer</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Workspace Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {tenants.map((t) => {
                const isCurrent = currentTenant.id === t.id;
                const isMam = t.id === 'mam-cet-demo';

                return (
                  <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                          {t.code}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold">{t.name}</span>
                            {isMam && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-blue-100 text-blue-800">
                                Live Demo
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-400 font-normal">{t.city}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600 font-semibold">
                      {t.id}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                      {t.domain}
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.environment === 'Live Demo'
                            ? 'bg-amber-100 text-amber-900 border border-amber-200'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {t.environment}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-slate-700">
                      <div className="font-semibold">{t.adminName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{t.adminEmail}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      <button
                        onClick={() =>
                          updateTenantStatus(t.id, t.status === 'active' ? 'suspended' : 'active')
                        }
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
                          t.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-red-100 text-red-800 hover:bg-red-200'
                        }`}
                      >
                        <Power className="w-3 h-3" />
                        <span className="capitalize">{t.status}</span>
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleEnterTenant(t)}
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 ml-auto transition-all cursor-pointer ${
                          isCurrent
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700'
                        }`}
                      >
                        <span>{isCurrent ? 'Current Workspace' : 'Inspect Tenant'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create College */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 relative"
            >
              <button
                onClick={() => setShowCreateModal(false)}
                className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Provision New Institution</h3>
                  <p className="text-xs text-slate-500">
                    Instantly create an isolated tenant workspace
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    College / University Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. PSG College of Technology"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Domain</label>
                    <input
                      type="text"
                      required
                      value={formData.domain}
                      onChange={(e) => setFormData({ ...formData, domain: e.target.value })}
                      placeholder="e.g. psgtech.edu"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+91 422 257 2177"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                    <input
                      type="text"
                      required
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      placeholder="Coimbatore"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">State</label>
                    <input
                      type="text"
                      required
                      value={formData.state}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      placeholder="Tamil Nadu"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Admin Officer</label>
                    <input
                      type="text"
                      required
                      value={formData.adminName}
                      onChange={(e) => setFormData({ ...formData, adminName: e.target.value })}
                      placeholder="Dr. K. Prakasan"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Admin Email</label>
                    <input
                      type="email"
                      required
                      value={formData.adminEmail}
                      onChange={(e) => setFormData({ ...formData, adminEmail: e.target.value })}
                      placeholder="principal@psgtech.edu"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Tenant &amp; Seed Database</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
