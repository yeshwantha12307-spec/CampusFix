import React, { useState } from 'react';
import { Star, CheckCircle2, RotateCcw, X, Camera, MessageSquare, ThumbsUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { compressImageFile } from '../../utils/formatters';

interface VerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  complaintId: string;
  initialMode?: 'confirm' | 'reopen';
}

export const VerificationModal: React.FC<VerificationModalProps> = ({
  isOpen,
  onClose,
  complaintId,
  initialMode = 'confirm',
}) => {
  const { verifyStudentResolution } = useApp();

  const [mode, setMode] = useState<'confirm' | 'reopen'>(initialMode);
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState<string>('');
  const [reopenReason, setReopenReason] = useState<string>('');
  const [reopenPhoto, setReopenPhoto] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      const dataUrl = await compressImageFile(file, 1024, 0.85);
      setReopenPhoto(dataUrl);
    } catch (err) {
      console.error('Failed to compress photo:', err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await verifyStudentResolution(complaintId, true, {
        rating,
        comment: comment.trim() || undefined,
        submittedAt: new Date().toISOString(),
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to confirm resolution.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReopenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reopenReason.trim()) return;
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await verifyStudentResolution(
        complaintId,
        false,
        undefined,
        {
          reason: reopenReason.trim(),
          photoUrl: reopenPhoto || undefined,
        }
      );
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to reopen complaint.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95">
        {submitError && (
          <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
            {submitError}
          </div>
        )}
        {/* Header */}
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div
              className={`p-2 rounded-xl ${
                mode === 'confirm' ? 'bg-emerald-50 text-emerald-700' : 'bg-orange-50 text-orange-700'
              }`}
            >
              {mode === 'confirm' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <RotateCcw className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {mode === 'confirm' ? 'Verify Issue Resolution' : 'Reopen Complaint'}
              </h3>
              <p className="text-xs text-slate-500">Ticket #{complaintId}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl mb-4">
          <button
            type="button"
            onClick={() => setMode('confirm')}
            className={`py-2 text-center rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mode === 'confirm'
                ? 'bg-white text-emerald-800 shadow-xs border border-slate-200'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Yes, Problem Fixed
          </button>
          <button
            type="button"
            onClick={() => setMode('reopen')}
            className={`py-2 text-center rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mode === 'reopen'
                ? 'bg-white text-orange-800 shadow-xs border border-slate-200'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            No, Still Not Fixed
          </button>
        </div>

        {/* Confirm Form */}
        {mode === 'confirm' && (
          <form onSubmit={handleConfirmSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 text-center">
                How satisfied are you with the resolution?
              </label>
              <div className="flex items-center justify-center gap-2 py-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1.5 transition-transform hover:scale-120 cursor-pointer"
                  >
                    <Star
                      className={`w-7 h-7 ${
                        star <= rating
                          ? 'fill-amber-400 text-amber-400 drop-shadow-xs'
                          : 'text-slate-200'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <div className="text-center text-[11px] font-bold text-slate-500">
                {rating === 5 && 'Outstanding & Quick Fix! (5/5)'}
                {rating === 4 && 'Good Resolution (4/5)'}
                {rating === 3 && 'Acceptable (3/5)'}
                {rating === 2 && 'Needs Improvement (2/5)'}
                {rating === 1 && 'Unsatisfactory (1/5)'}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Optional Feedback / Compliment
              </label>
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Thank the technician or leave notes on the repair quality..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-500/20 cursor-pointer flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm &amp; Close Ticket as Resolved</span>
            </button>
          </form>
        )}

        {/* Reopen Form */}
        {mode === 'reopen' && (
          <form onSubmit={handleReopenSubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-orange-900 leading-relaxed">
              Reopening will immediately alert the department coordinator and re-queue this work order for technician revisit.
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Why is the problem still not fixed? <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                rows={3}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Explain what was left unfixed, whether the fault recurred, or if new symptoms appeared..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:border-orange-500 focus:ring-2 focus:ring-orange-100 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Attach Proof Photo (Optional)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer"
              />
              {reopenPhoto && (
                <div className="mt-2 relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200">
                  <img src={reopenPhoto} alt="Reopen proof" className="w-full h-full object-cover" />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isUploading || !reopenReason.trim()}
              className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-md shadow-orange-500/20 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Submit Reopen Request</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
