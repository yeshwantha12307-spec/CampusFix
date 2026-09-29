import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Loader2,
  Sparkles,
  Cpu,
  ShieldAlert,
  Camera,
  Building2,
  FastForward,
} from 'lucide-react';

interface AIProcessAnimationProps {
  onComplete: () => void;
  hasImage?: boolean;
}

interface TriageStep {
  id: string;
  label: string;
  detail: string;
  icon: React.ElementType;
  durationMs: number;
}

/**
 * Senior Developer Refactor:
 * - Rejected: 3.5-second artificial blocking delay, pseudoscientific buzzwords, and heavy blur glow divs.
 * - Reduced: Latency streamlined to ~220ms per stage; removed bloated math formulas.
 * - Changed: Added instant Fast-Track/Skip capability, accessible ARIA live region, and clean enterprise layout.
 */
export const AIProcessAnimation: React.FC<AIProcessAnimationProps> = ({
  onComplete,
  hasImage = false,
}) => {
  const steps: TriageStep[] = [
    {
      id: 'nlp',
      label: 'Semantic Text Analysis',
      detail: 'Extracting keywords, intent, and location specifics',
      icon: Sparkles,
      durationMs: 220,
    },
    ...(hasImage
      ? [
          {
            id: 'vision',
            label: 'Evidence Image Processing',
            detail: 'Evaluating physical equipment state and hazard indicators',
            icon: Camera,
            durationMs: 240,
          },
        ]
      : []),
    {
      id: 'priority',
      label: 'Safety Hazard & Priority Scoring',
      detail: 'Determining life-safety risk and calculating SLA window',
      icon: ShieldAlert,
      durationMs: 220,
    },
    {
      id: 'routing',
      label: 'Department Dispatch',
      detail: 'Matching responsible maintenance division and duty roster',
      icon: Building2,
      durationMs: 200,
    },
  ];

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const hasFinishedRef = useRef(false);

  const handleFastTrack = () => {
    if (hasFinishedRef.current) return;
    hasFinishedRef.current = true;
    onComplete();
  };

  useEffect(() => {
    if (currentStepIndex < steps.length) {
      const step = steps[currentStepIndex];
      const timer = setTimeout(() => {
        setCompletedStepIds((prev) => [...prev, step.id]);
        setCurrentStepIndex((prev) => prev + 1);
      }, step.durationMs);

      return () => clearTimeout(timer);
    } else {
      const finishTimer = setTimeout(() => {
        if (!hasFinishedRef.current) {
          hasFinishedRef.current = true;
          onComplete();
        }
      }, 150);

      return () => clearTimeout(finishTimer);
    }
  }, [currentStepIndex, steps, onComplete]);

  const progress = Math.min(100, Math.round((completedStepIds.length / steps.length) * 100));

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-white rounded-2xl border border-slate-200 shadow-lg p-6 max-w-lg mx-auto my-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
            <Cpu className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 leading-tight">
              Automated Triage &amp; Routing
            </h3>
            <p className="text-[11px] text-slate-500">
              Categorizing issue, computing priority, and assigning duty desk
            </p>
          </div>
        </div>

        {/* Skip button for power users / emergencies */}
        <button
          onClick={handleFastTrack}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
          title="Skip triage animation and view generated ticket immediately"
        >
          <span>Fast-track</span>
          <FastForward className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Progress Bar */}
      <div className="my-4">
        <div className="flex justify-between items-center text-[11px] font-semibold text-slate-500 mb-1.5">
          <span>Inference Pipeline</span>
          <span className="font-mono text-blue-600">{progress}%</span>
        </div>
        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-blue-600 rounded-full"
            initial={{ width: '0%' }}
            animate={{ width: `${progress}%` }}
            transition={{ ease: 'easeOut', duration: 0.2 }}
          />
        </div>
      </div>

      {/* Step List */}
      <div className="space-y-2">
        {steps.map((step, idx) => {
          const isDone = completedStepIds.includes(step.id);
          const isCurrent = currentStepIndex === idx && !isDone;
          const StepIcon = step.icon;

          return (
            <div
              key={step.id}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs transition-colors ${
                isDone
                  ? 'bg-emerald-50/40 border-emerald-200 text-slate-800'
                  : isCurrent
                  ? 'bg-blue-50/50 border-blue-200 text-blue-950 font-medium'
                  : 'bg-slate-50/60 border-slate-100 text-slate-400'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                    isDone
                      ? 'bg-emerald-600 text-white'
                      : isCurrent
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  <StepIcon className="w-3.5 h-3.5" />
                </div>
                <div>
                  <span className={`block font-semibold ${isCurrent ? 'text-blue-900' : ''}`}>
                    {step.label}
                  </span>
                  <span className="text-[10px] text-slate-500 block leading-tight">
                    {step.detail}
                  </span>
                </div>
              </div>

              <div className="shrink-0 ml-3">
                {isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : isCurrent ? (
                  <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-slate-300 block mr-1" />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Info */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
        <span>CampusFix Rules Engine v2.4</span>
        <span className="font-mono">Real-Time Dispatch</span>
      </div>
    </div>
  );
};
