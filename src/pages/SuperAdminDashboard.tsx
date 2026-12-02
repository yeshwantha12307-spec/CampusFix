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
  Activity,
  Globe,
  X,
  Power,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { Tenant } from '../types';

interface SuperAdminDashboardProps {
  onNavigate: (view: string) => void;
}

interface TenantFormState {
  name: string;
  domain: string;
  adminName: string;
  adminEmail: string;
  phone: string;
  city: string;
  state: string;
}

type TenantFormErrors = Partial<Record<keyof TenantFormState, string>>;

interface DashboardFeedback {
  type: 'success' | 'error';
  message: string;
}

const INITIAL_FORM_STATE: TenantFormState = {
  name: '',
  domain: '',
  adminName: '',
  adminEmail: '',
  phone: '',
  city: '',
  state: '',
};

const DOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

function validateTenantForm(
  form: TenantFormState,
  existingTenants: Tenant[]
): { errors: TenantFormErrors; normalized: TenantFormState } {
  const normalized: TenantFormState = {
    name: form.name.trim(),
    domain: form.domain.trim().toLowerCase(),
    adminName: form.adminName.trim(),
    adminEmail: form.adminEmail.trim().toLowerCase(),
    phone: form.phone.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
  };

  const errors: TenantFormErrors = {};

  if (normalized.name.length < 3 || normalized.name.length > 120) {
    errors.name = 'Institution name must be between 3 and 120 characters.';
  } else if (
    existingTenants.some((t) => t.name.trim().toLowerCase() === normalized.name.toLowerCase())
  ) {
    errors.name = 'An institution with this name already exists.';
  }

  if (!normalized.domain) {
    errors.domain = 'Institutional domain is required (e.g. psgtech.edu).';
  } else if (
    normalized.domain.includes('://') ||
    normalized.domain.includes('/') ||
    !DOMAIN_REGEX.test(normalized.domain)
  ) {
    errors.domain = 'Enter a valid hostname without http:// or paths (e.g. psgtech.edu).';
  } else if (
    existingTenants.some(
      (t) => (t.domain || '').trim().toLowerCase() === normalized.domain
    )
  ) {
    errors.domain = 'This domain is already registered to another tenant.';
  }

  if (normalized.phone) {
    const digitCount = normalized.phone.replace(/\D/g, '').length;
    if (!PHONE_REGEX.test(normalized.phone) || digitCount < 7 || digitCount > 15) {
      errors.phone = 'Enter a valid phone number (7-15 digits) or leave blank.';
    }
  }

  if (normalized.city.length < 2 || normalized.city.length > 80) {
    errors.city = 'City must be between 2 and 80 characters.';
  }

  if (normalized.state.length < 2 || normalized.state.length > 80) {
    errors.state = 'State must be between 2 and 80 characters.';
  }

  if (normalized.adminName.length < 2 || normalized.adminName.length > 100) {
    errors.adminName = 'Admin officer name must be between 2 and 100 characters.';
  }

  if (!normalized.adminEmail || !EMAIL_REGEX.test(normalized.adminEmail)) {
    errors.adminEmail = 'Enter a valid admin email address.';
  }

  return { errors, normalized };
}

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({ onNavigate }) => {
  const {
    tenants,
    currentTenant,
    switchTenant,
    registerNewTenant,
    updateTenantStatus,
    allComplaints,
    switchRole,
  } = useApp();
  const { isSupabaseMode } = useAuth();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState<TenantFormState>(INITIAL_FORM_STATE);
  const [fieldErrors, setFieldErrors] = useState<TenantFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreatingTenant, setIsCreatingTenant] = useState(false);

  const [pendingSuspendId, setPendingSuspendId] = useState<string | null>(null);
  const [updatingStatusTenantId, setUpdatingStatusTenantId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<DashboardFeedback | null>(null);

  // Calculate platform aggregations
  const totalColleges = tenants.length;
  const activeColleges = tenants.filter((t) => t.status === 'active').length;
  const operationalPercent =
    totalColleges > 0 ? Math.round((activeColleges / totalColleges) * 100) : 0;
  const totalPlatformUsers = tenants.reduce((acc, t) => acc + (t.activeUsersCount || 100), 0);
  const totalComplaints = allComplaints.length;
  const resolvedComplaints = allComplaints.filter((c) => c.status === 'Resolved').length;
  const resolutionRate =
    totalComplaints > 0 ? Math.round((resolvedComplaints / totalComplaints) * 100) : 100;

  const openCreateModal = () => {
    setFormData(INITIAL_FORM_STATE);
    setFieldErrors({});
    setFormError(null);
    setShowCreateModal(true);
  };

  const closeCreateModal = () => {
    if (isCreatingTenant) return;
    setShowCreateModal(false);
    setFieldErrors({});
    setFormError(null);
  };

  const updateField = (field: keyof TenantFormState, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (formError) setFormError(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreatingTenant) return;

    const { errors, normalized } = validateTenantForm(formData, tenants);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please correct the highlighted institution details before submitting.');
      return;
    }

    setIsCreatingTenant(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const created = await Promise.resolve(
        registerNewTenant({
          name: normalized.name,
          domain: normalized.domain,
          adminName: normalized.adminName,
          adminEmail: normalized.adminEmail,
          phone: normalized.phone || undefined,
          city: normalized.city,
          state: normalized.state,
        })
      );

      setShowCreateModal(false);
      setFormData(INITIAL_FORM_STATE);
      setFeedback({
        type: 'success',
        message: isSupabaseMode
          ? `Provisioned "${created.name}" (${created.domain}) in the active frontend session. Note: database-level multi-college provisioning is managed centrally.`
          : `Provisioned "${created.name}" (${created.domain}) and switched workspace.`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to provision institution workspace.';
      setFormError(msg);
      setFeedback({ type: 'error', message: msg });
    } finally {
      setIsCreatingTenant(false);
    }
  };

  const handleStatusUpdate = async (tenant: Tenant, nextStatus: 'active' | 'suspended') => {
    if (updatingStatusTenantId) return;
    if (tenant.status === nextStatus) return;

    if (nextStatus === 'suspended' && pendingSuspendId !== tenant.id) {
      setPendingSuspendId(tenant.id);
      return;
    }

    setUpdatingStatusTenantId(tenant.id);
    setPendingSuspendId(null);
    setFeedback(null);

    try {
      await Promise.resolve(updateTenantStatus(tenant.id, nextStatus));
      setFeedback({
        type: 'success',
        message:
          nextStatus === 'suspended'
            ? `Institution "${tenant.name}" has been suspended.`
            : `Institution "${tenant.name}" has been activated.`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : `Failed to update status for "${tenant.name}".`;
      setFeedback({ type: 'error', message: msg });
    } finally {
      setUpdatingStatusTenantId(null);
    }
  };

  const handleEnterTenant = (tenant: Tenant) => {
    try {
      switchTenant(tenant.id);
      if (!isSupabaseMode) {
        switchRole('admin');
      }
      onNavigate('admin-dashboard');
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to switch tenant workspace.',
      });
    }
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
          type="button"
          onClick={openCreateModal}
          className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-500/30 transition-all cursor-pointer shrink-0 hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4" />
          <span>Onboard New Institution</span>
        </button>
      </div>

      {/* Operation Status Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss status message"
            onClick={() => setFeedback(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Platform Metric Cards (Requirement 19) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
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
          <div className="text-[10px] text-slate-400 mt-0.5">{operationalPercent}% Operational</div>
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
            <span className="text-blue-600 font-extrabold">
              {currentTenant?.name || 'None Selected'}
            </span>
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
              {tenants.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-slate-500 text-xs">
                    No institutions provisioned yet. Click &ldquo;Onboard New Institution&rdquo; to add one.
                  </td>
                </tr>
              ) : (
                tenants.map((t) => {
                  const isCurrent = currentTenant?.id === t.id;
                  const isMam = t.id === 'mam-cet-demo';
                  const isUpdating = updatingStatusTenantId === t.id;
                  const isConfirmingSuspend = pendingSuspendId === t.id;
                  const isSuspended = t.status === 'suspended';

                  return (
                    <tr
                      key={t.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isSuspended ? 'bg-slate-50/60' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-8 h-8 rounded-lg font-extrabold text-xs flex items-center justify-center shrink-0 ${
                              isSuspended
                                ? 'bg-slate-300 text-slate-700'
                                : 'bg-blue-600 text-white'
                            }`}
                          >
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
                            <span className="text-[11px] text-slate-400 font-normal">
                              {[t.city, t.state].filter(Boolean).join(', ')}
                            </span>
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
                        {isConfirmingSuspend ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => void handleStatusUpdate(t, 'suspended')}
                              className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Confirm Suspend
                            </button>
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => setPendingSuspendId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={Boolean(updatingStatusTenantId)}
                            aria-label={
                              isSuspended
                                ? `Activate ${t.name}`
                                : `Suspend ${t.name}`
                            }
                            onClick={() =>
                              void handleStatusUpdate(t, isSuspended ? 'active' : 'suspended')
                            }
                            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                              Boolean(updatingStatusTenantId)
                                ? 'opacity-60 cursor-not-allowed'
                                : 'cursor-pointer'
                            } ${
                              t.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-red-100 text-red-800 hover:bg-red-200'
                            }`}
                          >
                            {isUpdating ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Power className="w-3 h-3" />
                            )}
                            <span className="capitalize">
                              {isUpdating ? 'Updating...' : t.status}
                            </span>
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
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
                })
              )}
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
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 relative"
            >
              <button
                type="button"
                aria-label="Close modal"
                disabled={isCreatingTenant}
                onClick={closeCreateModal}
                className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 disabled:opacity-50 p-1 cursor-pointer"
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

              {formError && (
                <div
                  role="alert"
                  className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleCreateSubmit} noValidate className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    College / University Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={isCreatingTenant}
                    value={formData.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="e.g. PSG College of Technology"
                    aria-invalid={Boolean(fieldErrors.name)}
                    className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none ${
                      fieldErrors.name ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.name && (
                    <p className="text-[11px] text-red-600 mt-1 font-medium">{fieldErrors.name}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Domain <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isCreatingTenant}
                      value={formData.domain}
                      onChange={(e) => updateField('domain', e.target.value)}
                      placeholder="e.g. psgtech.edu"
                      aria-invalid={Boolean(fieldErrors.domain)}
                      className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none ${
                        fieldErrors.domain ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
                      }`}
                    />
                    {fieldErrors.domain && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium">
                        {fieldErrors.domain}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
                    <input
                      type="tel"
                      disabled={isCreatingTenant}
                      value={formData.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="+91 422 257 2177"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none ${
                        fieldErrors.phone ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      City <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isCreatingTenant}
                      value={formData.city}
                      onChange={(e) => updateField('city', e.target.value)}
                      placeholder="Coimbatore"
                      aria-invalid={Boolean(fieldErrors.city)}
                      className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none ${
                        fieldErrors.city ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
                      }`}
                    />
                    {fieldErrors.city && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium">{fieldErrors.city}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      State <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isCreatingTenant}
                      value={formData.state}
                      onChange={(e) => updateField('state', e.target.value)}
                      placeholder="Tamil Nadu"
                      aria-invalid={Boolean(fieldErrors.state)}
                      className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none ${
                        fieldErrors.state ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
                      }`}
                    />
                    {fieldErrors.state && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium">
                        {fieldErrors.state}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Admin Officer <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isCreatingTenant}
                      value={formData.adminName}
                      onChange={(e) => updateField('adminName', e.target.value)}
                      placeholder="Dr. K. Prakasan"
                      aria-invalid={Boolean(fieldErrors.adminName)}
                      className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none ${
                        fieldErrors.adminName ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
                      }`}
                    />
                    {fieldErrors.adminName && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium">
                        {fieldErrors.adminName}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Admin Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      disabled={isCreatingTenant}
                      value={formData.adminEmail}
                      onChange={(e) => updateField('adminEmail', e.target.value)}
                      placeholder="principal@psgtech.edu"
                      aria-invalid={Boolean(fieldErrors.adminEmail)}
                      className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none ${
                        fieldErrors.adminEmail ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
                      }`}
                    />
                    {fieldErrors.adminEmail && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium">
                        {fieldErrors.adminEmail}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isCreatingTenant}
                    onClick={closeCreateModal}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingTenant}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                  >
                    {isCreatingTenant ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Provisioning Institution...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>Create Tenant Workspace</span>
                      </>
                    )}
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
