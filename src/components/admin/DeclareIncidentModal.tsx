import React, { useState } from 'react';
import { Flame, X, AlertTriangle, Check, Layers, Users, Sparkles } from 'lucide-react';
import { Category, Complaint } from '../../types';
import { CAMPUS_BUILDINGS } from '../../data/mockData';
import { useApp } from '../../context/AppContext';

interface DeclareIncidentModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultBlock?: string;
  complaints: Complaint[];
}

export const DeclareIncidentModal: React.FC<DeclareIncidentModalProps> = ({
  isOpen,
  onClose,
  defaultBlock,
  complaints,
}) => {
  const { declareIncident } = useApp();

  const [title, setTitle] = useState(
    defaultBlock ? `${defaultBlock} Campus Incident` : 'Campus Infrastructure Incident'
  );
  const [block, setBlock] = useState(defaultBlock || 'IT Block');
  const [category, setCategory] = useState<Category>('Network');
  const [severity, setSeverity] = useState<'Critical' | 'High' | 'Medium'>('High');
  const [noticeMessage, setNoticeMessage] = useState(
    'Duty engineering squad deployed on-site. Temporary service fallback active.'
  );
  const [selectedTicketIds, setSelectedTicketIds] = useState<string[]>([]);

  if (!isOpen) return null;

  // Filter complaints in this block
  const blockComplaints = complaints.filter(
    (c) =>
      c.location.building.toLowerCase() === block.toLowerCase() &&
      c.status !== 'Resolved'
  );

  const toggleTicket = (id: string) => {
    setSelectedTicketIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectedTicketIds(blockComplaints.map((c) => c.id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !noticeMessage.trim()) return;

    declareIncident({
      title: title.trim(),
      block,
      category,
      severity,
      relatedTicketIds: selectedTicketIds,
      noticeMessage: noticeMessage.trim(),
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 animate-in zoom-in-95">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-red-100 text-red-600">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Declare Campus-Wide Incident
              </h3>
              <p className="text-xs text-slate-500">
                Merges multiple related complaints into a unified emergency notice
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Incident Headline
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. IT Block 2nd Floor Main Network Outage"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 font-semibold focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Target Block
              </label>
              <select
                value={block}
                onChange={(e) => setBlock(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-blue-500"
              >
                {CAMPUS_BUILDINGS.map((b: string) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Severity Level
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-blue-500"
              >
                <option value="Critical">Critical (Immediate Red Alert)</option>
                <option value="High">High (High Priority)</option>
                <option value="Medium">Medium (Major Maintenance)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Broadcast Message for Students &amp; Staff
            </label>
            <textarea
              required
              rows={2}
              value={noticeMessage}
              onChange={(e) => setNoticeMessage(e.target.value)}
              placeholder="Explain the cause and what contingency measures are in place..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none"
            />
          </div>

          {/* Related Tickets in this Block */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Link Active Complaints ({selectedTicketIds.length} selected)
              </label>
              {blockComplaints.length > 0 && (
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-[11px] text-blue-600 font-semibold hover:underline cursor-pointer"
                >
                  Select All ({blockComplaints.length})
                </button>
              )}
            </div>

            <div className="max-h-36 overflow-y-auto space-y-1.5 border border-slate-200 rounded-xl p-2 bg-slate-50">
              {blockComplaints.length === 0 ? (
                <p className="text-[11px] text-slate-400 italic py-2 text-center">
                  No active individual tickets filed in {block} yet.
                </p>
              ) : (
                blockComplaints.map((c) => {
                  const isChecked = selectedTicketIds.includes(c.id);
                  return (
                    <div
                      key={c.id}
                      onClick={() => toggleTicket(c.id)}
                      className={`p-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition-all ${
                        isChecked
                          ? 'bg-blue-50 border-blue-400 text-blue-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="truncate mr-2">
                        <span className="font-mono font-bold mr-1.5">#{c.id}</span>
                        <span>{c.title}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-semibold shrink-0">
                        {c.location.room}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-500/20 cursor-pointer flex items-center gap-1.5"
            >
              <Flame className="w-4 h-4" />
              <span>Broadcast Campus Incident</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
