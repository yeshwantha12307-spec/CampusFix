'use client';

import React, { useState } from 'react';
import { Archive } from 'lucide-react';

interface EvidenceImageProps {
  src: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  fallbackClassName?: string;
  onExpand?: () => void;
}

/**
 * Renders complaint/resolution evidence photos with graceful handling for
 * auto-purged or expired signed URLs under the 30-day retention policy.
 */
export function EvidenceImage({
  src,
  alt,
  className = 'w-full max-h-56 object-cover rounded-lg border border-slate-200',
  wrapperClassName = 'block w-full text-left cursor-zoom-in group relative overflow-hidden rounded-lg border border-slate-200',
  fallbackClassName = 'min-h-[8rem]',
  onExpand,
}: EvidenceImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cleanSrc = (src || '').trim();
  const isArchived = !cleanSrc || failedSrc === cleanSrc;

  if (isArchived) {
    return (
      <div
        role="img"
        aria-label={`${alt} — Evidence photo archived (30-day retention policy)`}
        className={`w-full rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-5 flex flex-col items-center justify-center gap-2 text-center ${fallbackClassName}`}
      >
        <div className="w-8 h-8 rounded-full bg-slate-200/80 text-slate-500 flex items-center justify-center shrink-0">
          <Archive className="w-4 h-4" />
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold text-slate-600 bg-white border border-slate-200 shadow-2xs break-words max-w-full">
          Evidence photo archived (30-day retention policy)
        </span>
      </div>
    );
  }

  const imageElement = (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={cleanSrc}
      alt={alt}
      onError={() => setFailedSrc(cleanSrc)}
      className={className}
    />
  );

  if (onExpand) {
    return (
      <button type="button" onClick={onExpand} className={wrapperClassName}>
        {imageElement}
      </button>
    );
  }

  return imageElement;
}
