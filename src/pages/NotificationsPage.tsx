import React from 'react';
import {
  Bell,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ArrowRight,
  CheckCheck,
  Building2,
  Wrench,
  Check,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { timeAgo } from '../utils/formatters';

interface NotificationsPageProps {
  onNavigate: (view: string, complaintId?: string) => void;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({ onNavigate }) => {
  const {
    notifications,
    activeRole,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    unreadNotificationCount,
    dataError,
  } = useApp();

  const roleFilteredNotifs = notifications.filter(
    (n) => !n.targetRole || n.targetRole === 'all' || n.targetRole === activeRole
  );

  const getNotifIcon = (type: string) => {
    switch (type) {
      case 'resolution':
        return <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
      case 'urgent_alert':
        return <ShieldAlert className="w-5 h-5 text-red-600" />;
      case 'assignment':
        return <Wrench className="w-5 h-5 text-blue-600" />;
      default:
        return <Clock className="w-5 h-5 text-amber-600" />;
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Notifications &amp; Activity
            </h1>
            {unreadNotificationCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700">
                {unreadNotificationCount} new
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Real-time automated status changes, technician assignments, and resolution alerts.
          </p>
        </div>

        {unreadNotificationCount > 0 && (
          <button
            onClick={markAllNotificationsAsRead}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4 text-blue-600" />
            <span>Mark all as read</span>
          </button>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden divide-y divide-slate-100">
        {dataError && (
          <div className="p-4 bg-red-50 border-b border-red-200 text-xs text-red-700 font-semibold">
            {dataError}
          </div>
        )}
        {roleFilteredNotifs.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400">
            No notifications available for this profile.
          </div>
        ) : (
          roleFilteredNotifs.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                void markNotificationAsRead(item.id);
                if (item.complaintId) {
                  onNavigate('complaint-detail', item.complaintId);
                }
              }}
              className={`p-4 sm:p-5 flex items-start gap-4 transition-colors cursor-pointer hover:bg-blue-50/40 ${
                !item.read ? 'bg-blue-50/20' : ''
              }`}
            >
              <div className="p-2.5 rounded-2xl bg-white border border-slate-200 shadow-2xs shrink-0 mt-0.5">
                {getNotifIcon(item.type)}
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 leading-snug">
                    {item.title}
                  </h4>
                  <span className="text-[11px] text-slate-400 font-mono shrink-0">
                    {timeAgo(item.createdAt)}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.message}
                </p>

                <div className="flex items-center gap-2 pt-1">
                  <span className="font-mono text-[11px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                    Ticket #{item.ticketId}
                  </span>
                  {!item.read && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                      Unread
                    </span>
                  )}
                </div>
              </div>

              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 self-center hidden sm:block" />
            </div>
          ))
        )}
      </div>
    </div>
  );
};
