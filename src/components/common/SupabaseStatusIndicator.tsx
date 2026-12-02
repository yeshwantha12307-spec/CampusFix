import React, { useCallback, useEffect, useState } from 'react';
import { Database, RefreshCw, CheckCircle2, AlertTriangle, XCircle, X } from 'lucide-react';
import { checkSupabaseHealth, SupabaseHealthReport } from '../../lib/supabaseHealth';

/**
 * Development-only diagnostic pill displaying live Supabase integration and health-check status.
 * Never logs or renders sensitive keys or URLs.
 */
export const SupabaseStatusIndicator: React.FC = () => {
  const [report, setReport] = useState<SupabaseHealthReport | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const runCheck = useCallback(async () => {
    setIsChecking(true);
    try {
      const result = await checkSupabaseHealth();
      setReport(result);
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    void runCheck();
  }, [runCheck]);

  // Only render in development builds for diagnostics
  if (!import.meta.env.DEV) {
    return null;
  }

  const statusMeta = (() => {
    if (!report || isChecking) {
      return {
        label: 'Checking Supabase...',
        pillClass: 'bg-slate-900 text-slate-200 border-slate-700',
        dotClass: 'bg-slate-400 animate-pulse',
        Icon: RefreshCw,
      };
    }

    switch (report.status) {
      case 'connected':
        return {
          label: `Supabase Connected${report.latencyMs !== null ? ` (${report.latencyMs}ms)` : ''}`,
          pillClass: 'bg-emerald-950/95 text-emerald-100 border-emerald-700/80',
          dotClass: 'bg-emerald-400',
          Icon: CheckCircle2,
        };
      case 'schema_missing':
        return {
          label: 'Supabase: Migrations Pending',
          pillClass: 'bg-amber-950/95 text-amber-100 border-amber-700/80',
          dotClass: 'bg-amber-400 animate-pulse',
          Icon: AlertTriangle,
        };
      case 'not_configured':
        return {
          label: 'Supabase: Not Configured (localStorage)',
          pillClass: 'bg-slate-900/95 text-slate-200 border-slate-700',
          dotClass: 'bg-amber-400',
          Icon: Database,
        };
      default:
        return {
          label: 'Supabase: Disconnected',
          pillClass: 'bg-rose-950/95 text-rose-100 border-rose-700/80',
          dotClass: 'bg-rose-400',
          Icon: XCircle,
        };
    }
  })();

  const StatusIcon = statusMeta.Icon;

  return (
    <div className="fixed bottom-20 md:bottom-5 left-4 z-40">
      {!isExpanded ? (
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          title="Supabase Development Diagnostics"
          className={`flex items-center gap-2 px-3 py-2 rounded-full border text-[11px] font-bold shadow-lg backdrop-blur-md transition-all cursor-pointer hover:opacity-95 ${statusMeta.pillClass}`}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${statusMeta.dotClass}`} />
          <StatusIcon className={`w-3.5 h-3.5 shrink-0 ${isChecking ? 'animate-spin' : ''}`} />
          <span>{statusMeta.label}</span>
        </button>
      ) : (
        <div className="w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 text-xs text-slate-800 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-blue-600" />
              <span className="font-extrabold text-slate-900">Supabase Dev Diagnostics</span>
            </div>
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Close Supabase Diagnostics"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <span className="font-mono font-bold uppercase text-slate-900">
                {report?.status || 'checking'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">VITE_SUPABASE_URL</span>
              <span className={`font-bold ${report?.config.hasUrl && report.config.isValidUrl ? 'text-emerald-700' : 'text-amber-700'}`}>
                {report?.config.hasUrl ? (report.config.isValidUrl ? 'Valid' : 'Invalid URL') : 'Missing'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">VITE_SUPABASE_ANON_KEY</span>
              <span className={`font-bold ${report?.config.hasAnonKey && !report.config.isSecurityViolation ? 'text-emerald-700' : 'text-amber-700'}`}>
                {report?.config.isSecurityViolation
                  ? 'Rejected (service_role)'
                  : report?.config.hasAnonKey
                  ? 'Configured'
                  : 'Missing'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Auth Endpoint</span>
              <span className={`font-bold ${report?.authReachable ? 'text-emerald-700' : 'text-slate-400'}`}>
                {report?.authReachable ? 'Reachable' : 'Not Verified'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">PostgreSQL Schema</span>
              <span className={`font-bold ${report?.schemaReady ? 'text-emerald-700' : 'text-slate-400'}`}>
                {report?.schemaReady ? 'Ready' : 'Pending / Unverified'}
              </span>
            </div>
            {report?.latencyMs !== null && report?.latencyMs !== undefined && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Latency</span>
                <span className="font-mono font-semibold text-slate-700">{report.latencyMs} ms</span>
              </div>
            )}
          </div>

          {report?.message && (
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-snug">
              {report.message}
            </div>
          )}

          <button
            type="button"
            onClick={() => void runCheck()}
            disabled={isChecking}
            className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{isChecking ? 'Running Health Check...' : 'Re-run Connection Check'}</span>
          </button>
        </div>
      )}
    </div>
  );
};

