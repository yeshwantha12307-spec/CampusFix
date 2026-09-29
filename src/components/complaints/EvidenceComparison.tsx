import React, { useState } from 'react';
import { Camera, CheckCircle2, Clock, User, Maximize2, X, AlertCircle } from 'lucide-react';
import { EvidencePhoto } from '../../types';
import { formatDate } from '../../utils/formatters';

interface EvidenceComparisonProps {
  beforePhoto?: EvidencePhoto;
  afterPhoto?: EvidencePhoto;
  initialPhoto?: string; // photo uploaded by student at report time
  ticketId: string;
}

export const EvidenceComparison: React.FC<EvidenceComparisonProps> = ({
  beforePhoto,
  afterPhoto,
  initialPhoto,
  ticketId,
}) => {
  const [activeLightbox, setActiveLightbox] = useState<{ url: string; title: string } | null>(null);

  const displayBefore = beforePhoto?.url || initialPhoto;

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Visual Evidence &amp; Repair Verification
            </h3>
            <p className="text-xs text-slate-500">
              Side-by-side verification photos logged with technician timestamps
            </p>
          </div>
        </div>

        {afterPhoto && (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Repair Evidence Verified</span>
          </span>
        )}
      </div>

      {/* Side-by-side Evidence Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* BEFORE PHOTO */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
              Before / Defect Photo
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              {beforePhoto?.uploadedAt ? formatDate(beforePhoto.uploadedAt) : 'Logged at intake'}
            </span>
          </div>

          {displayBefore ? (
            <div
              onClick={() =>
                setActiveLightbox({
                  url: displayBefore,
                  title: `Before Repair — Ticket #${ticketId}`,
                })
              }
              className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-200 cursor-pointer group shadow-2xs"
            >
              <img
                src={displayBefore}
                alt="Before repair"
                className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-slate-950/20 group-hover:bg-slate-950/40 transition-colors flex items-center justify-center">
                <span className="px-3 py-1.5 rounded-lg bg-slate-900/80 backdrop-blur-xs text-white text-xs font-semibold flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Enlarge Before Photo</span>
                </span>
              </div>
            </div>
          ) : (
            <div className="aspect-video rounded-xl border border-dashed border-slate-200 flex flex-col items-center justify-center p-4 text-center">
              <Camera className="w-8 h-8 text-slate-300 mb-1" />
              <span className="text-xs text-slate-400">No before photo provided</span>
            </div>
          )}

          <div className="text-[11px] text-slate-500">
            {beforePhoto?.uploadedBy ? (
              <span>Captured by {beforePhoto.uploadedBy.name} ({beforePhoto.uploadedBy.role})</span>
            ) : (
              <span>Attached by student at submission</span>
            )}
          </div>
        </div>

        {/* AFTER PHOTO */}
        <div className="p-4 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
              After / Repaired Photo
            </span>
            {afterPhoto && (
              <span className="text-[11px] text-slate-500 font-mono">
                {formatDate(afterPhoto.uploadedAt)}
              </span>
            )}
          </div>

          {afterPhoto ? (
            <div
              onClick={() =>
                setActiveLightbox({
                  url: afterPhoto.url,
                  title: `After Repair Verification — Ticket #${ticketId}`,
                })
              }
              className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 border border-emerald-200 cursor-pointer group shadow-2xs"
            >
              <img
                src={afterPhoto.url}
                alt="After repair"
                className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-slate-950/20 group-hover:bg-slate-950/40 transition-colors flex items-center justify-center">
                <span className="px-3 py-1.5 rounded-lg bg-emerald-900/90 backdrop-blur-xs text-white text-xs font-semibold flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Enlarge After Photo</span>
                </span>
              </div>
            </div>
          ) : (
            <div className="aspect-video rounded-xl border border-dashed border-emerald-200 bg-emerald-50/20 flex flex-col items-center justify-center p-4 text-center">
              <Camera className="w-8 h-8 text-emerald-300 mb-1" />
              <span className="text-xs font-semibold text-emerald-800">
                Awaiting Technician After-Photo
              </span>
              <span className="text-[11px] text-emerald-600 mt-0.5">
                Staff uploads visual evidence upon work completion
              </span>
            </div>
          )}

          <div className="text-[11px] text-slate-600">
            {afterPhoto ? (
              <span>
                Verified by <strong>{afterPhoto.uploadedBy.name}</strong> • {afterPhoto.notes || 'Repaired and tested'}
              </span>
            ) : (
              <span className="text-slate-400 italic">Work in progress</span>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox Modal */}
      {activeLightbox && (
        <div
          onClick={() => setActiveLightbox(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl overflow-hidden max-w-3xl w-full shadow-2xl animate-in zoom-in-95"
          >
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-800">{activeLightbox.title}</h4>
              <button
                onClick={() => setActiveLightbox(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 bg-slate-950 flex items-center justify-center max-h-[75vh]">
              <img
                src={activeLightbox.url}
                alt="Enlarged evidence"
                className="max-h-[70vh] object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
