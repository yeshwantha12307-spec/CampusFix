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
  ArrowRightLeft,
} from 'lucide-react';

interface AIProcessAnimationProps {
  isOpen?: boolean;
  onComplete: () => void;
  hasImage?: boolean;
  complaintData?: {
    title: string;
    description: string;
    location: { building: string; floor: string; room: string };
    category?: string;
  };
}

interface TriageStep {
  id: string;
  label: string;
  detail: string;
  icon: React.ElementType;
  durationMs: number;
}

export const AIProcessAnimation: React.FC<AIProcessAnimationProps> = ({
  isOpen = true,
  onComplete,
  hasImage = false,
  complaintData,
}) => {
  if (!isOpen) return null;
  const steps: TriageStep[] = [
    {
      id: 'nlp',
      label: 'Analyzing Issue Description (NLP)',
      detail: 'Extracting technical symptoms, severity indicators, and bilingual intent',
      icon: Sparkles,
      durationMs: 220,
    },
    {
      id: 'location',
      label: 'Detecting Location Coordinates',
      detail: complaintData?.location?.building
        ? `${complaintData.location.building} • ${complaintData.location.floor || 'Floor'} (${complaintData.location.room})`
        : 'Anchoring physical campus zone & originating department space',
      icon: Building2,
      durationMs: 200,
    },
    ...(hasImage
      ? [
          {
            id: 'vision',
            label: 'Evidence Image Verification',
            detail: 'Validating physical defect patterns and equipment degradation',
            icon: Camera,
            durationMs: 240,
          },
        ]
      : []),
    {
      id: 'priority',
      label: 'Safety Hazard & Priority Scoring',
      detail: 'Computing multi-hazard risks (water + electrical) and SLA target',
      icon: ShieldAlert,
      durationMs: 220,
    },
    {
      id: 'routing',
      label: 'Cross-Department Routing Evaluation',
      detail: 'Applying paradigm: Problem Location ≠ Responsible Department',
      icon: ArrowRightLeft,
      durationMs: 250,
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
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="status"
        aria-live="polite"
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 max-w-lg w-full animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shadow-sm">
              <Cpu className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 leading-tight">
                CampusFix AI Triage &amp; Routing
              </h3>
              <p className="text-xs text-slate-500">
                Multi-modal analysis: Text + Physical Location + Visual State
              </p>
            </div>
          </div>

          {/* Skip button for power users / emergencies */}
          <button
            onClick={handleFastTrack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer border border-slate-200/80"
            title="Skip triage animation and view generated ticket immediately"
          >
            <span>Fast-track</span>
            <FastForward className="w-3.5 h-3.5 text-blue-600" />
          </button>
        </div>

        {/* Complaint snippet if provided */}
        {complaintData && (
          <div className="my-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs">
            <div className="font-bold text-slate-900 truncate">{complaintData.title}</div>
            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
              <span>{complaintData.location.building}</span>
              <span>•</span>
              <span>{complaintData.location.room}</span>
            </div>
          </div>
        )}

        {/* Progress Bar */}
        <div className="my-4">
          <div className="flex justify-between items-center text-[11px] font-bold text-slate-500 mb-1.5">
            <span>Inference Pipeline</span>
            <span className="font-mono text-blue-600 font-bold">{progress}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full"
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
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border text-xs transition-colors ${
                  isDone
                    ? 'bg-emerald-50/60 border-emerald-200 text-slate-800'
                    : isCurrent
                    ? 'bg-blue-50/70 border-blue-300 text-blue-950 font-medium ring-1 ring-blue-400/30'
                    : 'bg-slate-50/60 border-slate-100 text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                      isDone
                        ? 'bg-emerald-600 text-white'
                        : isCurrent
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-200 text-slate-400'
                    }`}
                  >
                    <StepIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <span className={`block font-bold ${isCurrent ? 'text-blue-950' : ''}`}>
                      {step.label}
                    </span>
                    <span className="text-[11px] text-slate-500 block leading-tight">
                      {step.detail}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 ml-3">
                  {isDone ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  ) : isCurrent ? (
                    <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                  ) : (
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300 block mr-1" />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Info */}
        <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400 font-medium gap-2">
          <span>CampusFix Routing Engine • Reporter Dept ≠ Responsible Team</span>
          <span className="font-mono text-blue-600 font-semibold whitespace-nowrap">Rule-Based Dispatch</span>
        </div>
      </div>
    </div>
  );
};
