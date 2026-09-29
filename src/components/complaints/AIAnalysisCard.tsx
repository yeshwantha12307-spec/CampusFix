import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Brain, CheckCircle, ShieldAlert, Clock, Building2, Tag, ArrowRight } from 'lucide-react';
import { AIAnalysisResult } from '../../types';
import { PriorityBadge } from './StatusBadge';
import { getCategoryBadge } from '../../utils/formatters';

interface AIAnalysisCardProps {
  analysis: AIAnalysisResult;
  ticketId?: string;
  isCompact?: boolean;
}

export const AIAnalysisCard: React.FC<AIAnalysisCardProps> = ({
  analysis,
  ticketId,
  isCompact = false,
}) => {
  const categoryBadge = getCategoryBadge(analysis.category);

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-white to-blue-50/40 rounded-2xl border border-blue-200/80 shadow-md p-6 relative overflow-hidden"
    >
      {/* Decorative top-right badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-blue-100">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-blue-600 text-white shadow-sm">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded-md">
                AI DETECTED
              </span>
              {analysis.hasVisualEvidence && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1 border border-emerald-200">
                  <CheckCircle className="w-3 h-3 text-emerald-600" />
                  <span>Photo Evidence Verified</span>
                </span>
              )}
            </div>
            <h4 className="text-base font-bold text-slate-900 mt-0.5">
              {analysis.detectedProblem || 'Multimodal Defect Classification Report'}
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {ticketId && (
            <span className="px-3 py-1 rounded-lg bg-slate-900 text-white font-mono text-xs font-semibold shadow-sm">
              #{ticketId}
            </span>
          )}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
            <span>AI Confidence: <strong className="font-mono">{analysis.confidence}%</strong></span>
          </div>
        </div>
      </div>

      {/* Grid of Key AI Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mb-5">
        <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs font-medium text-slate-500 block mb-1">Detected Category</span>
          <span className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-semibold border ${categoryBadge.badge}`}>
            {analysis.category}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs font-medium text-slate-500 block mb-1">Calculated Priority</span>
          <PriorityBadge priority={analysis.priority} size="sm" />
        </div>

        <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-slate-500">Hazard Severity</span>
            <span className="text-xs font-bold font-mono text-slate-800">{analysis.severity}/10</span>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${
                analysis.severity >= 8
                  ? 'bg-red-500'
                  : analysis.severity >= 5
                  ? 'bg-amber-500'
                  : 'bg-blue-500'
              }`}
              style={{ width: `${analysis.severity * 10}%` }}
            />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs font-medium text-slate-500 block mb-1">Expected SLA Target</span>
          <div className="flex items-center gap-1.5 text-slate-800 text-xs font-semibold">
            <Clock className="w-3.5 h-3.5 text-blue-600" />
            <span>&lt; {analysis.suggestedSlaHours} Hours</span>
          </div>
        </div>
      </div>

      {/* Department Routing Box */}
      <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100 flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-white rounded-lg border border-blue-200 text-blue-600 shadow-2xs">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-800 block">
              Auto-Routed Campus Department
            </span>
            <span className="text-sm font-bold text-slate-900">
              {analysis.department}
            </span>
          </div>
        </div>
        <span className="hidden sm:inline-flex items-center text-xs font-medium text-blue-700 bg-white px-2.5 py-1 rounded-md border border-blue-200">
          Smart Dispatched
        </span>
      </div>

      {/* AI Summary */}
      <div className="mb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-600 block mb-1.5">
          AI Problem Summary
        </span>
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm leading-relaxed shadow-xs">
          &ldquo;{analysis.summary}&rdquo;
        </div>
      </div>

      {/* Suggested Action */}
      {!isCompact && (
        <div className="mb-4">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600 block mb-1.5">
            Recommended Action for Department
          </span>
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-950 text-sm leading-relaxed shadow-xs flex items-start gap-2.5">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{analysis.recommendation}</span>
          </div>
        </div>
      )}

      {/* Keywords detected */}
      {analysis.extractedKeywords && analysis.extractedKeywords.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2">
          <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1 mr-1">
            <Tag className="w-3 h-3" /> Signals:
          </span>
          {analysis.extractedKeywords.map((kw, idx) => (
            <span
              key={idx}
              className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 text-slate-600 border border-slate-200"
            >
              #{kw}
            </span>
          ))}
          <span className="ml-auto text-[11px] font-medium text-slate-400">
            Sentiment: <strong className="text-slate-700">{analysis.sentiment}</strong>
          </span>
        </div>
      )}
    </motion.div>
  );
};
