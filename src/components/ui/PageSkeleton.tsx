// ==============================================================================
// CAMPUSFIX AI — REUSABLE LOADING SKELETON PLACEHOLDERS
// Prevents blank loading flashes and layout shifts across 360px - 1440px+
// ==============================================================================

import React from 'react';

export const CardListSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-hidden="true">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 animate-pulse"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="h-4 w-28 bg-slate-200 rounded" />
          <div className="h-5 w-24 bg-slate-200 rounded-full" />
        </div>
        <div className="h-4 w-3/4 bg-slate-200 rounded" />
        <div className="h-3 w-full bg-slate-100 rounded" />
        <div className="h-2 w-full bg-slate-100 rounded-full" />
        <div className="pt-2 border-t border-slate-100 flex justify-between">
          <div className="h-3 w-1/3 bg-slate-100 rounded" />
          <div className="h-3 w-20 bg-slate-200 rounded" />
        </div>
      </div>
    ))}
  </div>
);

export const PortalDashboardSkeleton: React.FC<{ isAdmin?: boolean }> = ({
  isAdmin = false,
}) => (
  <div
    className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 animate-pulse"
    aria-label="Loading portal content"
  >
    {/* Banner / Header Card Skeleton */}
    <div
      className={`rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
        isAdmin ? 'bg-[#0B1B3D]/90' : 'bg-white border border-slate-200'
      }`}
    >
      <div className="space-y-2 flex-1 min-w-0">
        <div
          className={`h-3 w-40 rounded ${isAdmin ? 'bg-white/20' : 'bg-slate-200'}`}
        />
        <div
          className={`h-6 w-56 rounded ${isAdmin ? 'bg-white/30' : 'bg-slate-200'}`}
        />
        <div
          className={`h-3 w-64 max-w-full rounded ${
            isAdmin ? 'bg-white/15' : 'bg-slate-100'
          }`}
        />
      </div>
      <div
        className={`h-10 w-36 rounded-lg shrink-0 ${
          isAdmin ? 'bg-white/20' : 'bg-slate-200'
        }`}
      />
    </div>

    {/* 4 KPI Card Skeletons (1 col mobile -> 2 sm -> 4 lg) */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="p-5 rounded-xl border border-slate-200 bg-white space-y-2.5 h-full"
        >
          <div className="h-3 w-28 bg-slate-200 rounded" />
          <div className="h-8 w-16 bg-slate-300 rounded" />
          <div className="h-3 w-32 bg-slate-100 rounded" />
        </div>
      ))}
    </div>

    {/* Filter / Optimizer Bar Skeleton */}
    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
      <div className="h-10 w-full bg-slate-100 rounded-lg" />
      <div className="flex flex-wrap gap-2">
        <div className="h-8 w-28 bg-slate-100 rounded-lg" />
        <div className="h-8 w-28 bg-slate-100 rounded-lg" />
        <div className="h-8 w-24 bg-slate-100 rounded-lg" />
      </div>
    </div>

    <CardListSkeleton count={4} />
  </div>
);

export const TicketDetailSkeleton: React.FC = () => (
  <div
    className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 animate-pulse"
    aria-label="Loading ticket details"
  >
    <div className="flex justify-between">
      <div className="h-4 w-48 bg-slate-200 rounded" />
      <div className="h-4 w-28 bg-slate-200 rounded" />
    </div>

    <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <div className="h-6 w-36 bg-slate-200 rounded" />
        <div className="h-6 w-28 bg-slate-200 rounded-full" />
        <div className="h-6 w-20 bg-slate-100 rounded-full" />
      </div>
      <div className="h-6 w-2/3 bg-slate-200 rounded" />
      <div className="h-4 w-1/2 bg-slate-100 rounded" />
      <div className="h-12 w-full bg-slate-100 rounded-lg" />
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
          <div className="h-4 w-48 bg-slate-200 rounded" />
          <div className="h-20 w-full bg-slate-100 rounded" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="aspect-video bg-slate-100 rounded-lg" />
            <div className="aspect-video bg-slate-100 rounded-lg" />
          </div>
        </div>
      </div>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="h-4 w-32 bg-slate-200 rounded" />
          <div className="h-3 w-full bg-slate-100 rounded" />
          <div className="h-3 w-3/4 bg-slate-100 rounded" />
          <div className="h-3 w-5/6 bg-slate-100 rounded" />
        </div>
      </div>
    </div>
  </div>
);

export const ReportWizardSkeleton: React.FC = () => (
  <div
    className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-pulse"
    aria-label="Loading problem report wizard"
  >
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="space-y-2 border-b border-slate-200 pb-3">
        <div className="h-3 w-32 bg-slate-200 rounded" />
        <div className="h-7 w-72 max-w-full bg-slate-200 rounded" />
        <div className="h-3 w-64 max-w-full bg-slate-100 rounded" />
      </div>
      <div className="h-14 w-full bg-white rounded-lg border border-slate-200" />
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="h-5 w-48 bg-slate-200 rounded" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-14 bg-slate-100 rounded-lg" />
          <div className="h-14 bg-slate-100 rounded-lg" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-16 bg-slate-100 rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  </div>
);
