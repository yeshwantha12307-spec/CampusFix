// ==============================================================================
// CAMPUSFIX AI — PROBLEM REPORTING WIZARD
// Mobile-First, Location-Driven, Database-Backed Asset Selection & AI Triage
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { analyzeProblemReport } from '@/lib/ai';
import {
  canSubmitProblem,
  isUserVerified,
  normalizeRole,
  setStoredUser,
} from '@/lib/auth';
import {
  INITIAL_CATEGORIES,
  INITIAL_LOCATIONS,
  INITIAL_PROBLEM_TYPES,
  INITIAL_RESPONSIBLE_TEAMS,
  INITIAL_ROUTING_RULES,
  INSTITUTION,
} from '@/lib/constants';
import { RoleBadge } from '@/components/ui/StatusBadge';
import {
  AIAnalysisResult,
  CampusAsset,
  LocationItem,
  ProblemCategory,
  ProblemTicket,
  ProblemType,
  ResponsibleTeam,
  RoutingRule,
  SeverityLevel,
  User,
} from '@/types';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Cpu,
  Layers,
  LogIn,
  MapPin,
  Monitor,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { ReportWizardSkeleton } from '@/components/ui/PageSkeleton';

export default function ReportProblemPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // Wizard Steps:
  // 1 = Location
  // 2 = Asset (if applicable)
  // 3 = Category & Specific Issue
  // 4 = Description & Photo
  // 5 = AI Review & Triage
  // 6 = Ticket Confirmed
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);

  // Dynamic Campus Reference Data (hydrated from Supabase via /api/reference)
  const [locations, setLocations] = useState<LocationItem[]>(INITIAL_LOCATIONS);
  const [categories, setCategories] = useState<ProblemCategory[]>(INITIAL_CATEGORIES);
  const [problemTypes, setProblemTypes] = useState<ProblemType[]>(INITIAL_PROBLEM_TYPES);
  const [responsibleTeams, setResponsibleTeams] = useState<ResponsibleTeam[]>(
    INITIAL_RESPONSIBLE_TEAMS
  );
  const [routingRules, setRoutingRules] = useState<RoutingRule[]>(INITIAL_ROUTING_RULES);
  const [allAssets, setAllAssets] = useState<CampusAsset[]>([]);
  const [existingTickets, setExistingTickets] = useState<ProblemTicket[]>([]);

  // Form State
  const [selectedFloorNumber, setSelectedFloorNumber] = useState<number>(0); // 0 = Ground, 1 = First
  const [selectedLocation, setSelectedLocation] = useState<LocationItem | null>(null);
  const [availableAssets, setAvailableAssets] = useState<CampusAsset[]>([]);
  const [selectedAsset, setSelectedAsset] = useState<CampusAsset | null>(null);
  const [isGeneralAreaNoAsset, setIsGeneralAreaNoAsset] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<ProblemCategory | null>(null);
  const [selectedProblemType, setSelectedProblemType] = useState<ProblemType | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoStorageUri, setPhotoStorageUri] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isAnalyzingPhoto, setIsAnalyzingPhoto] = useState(false);
  const [photoAiSuggestion, setPhotoAiSuggestion] = useState<{
    title: string;
    description: string;
    suggestedCategorySlug?: string;
    suggestedSeverity: SeverityLevel;
    confidence: number;
    analysisNotes: string;
    provider?: string;
  } | null>(null);

  // AI & Submission State
  const [aiResult, setAiResult] = useState<AIAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [overrideSeverity, setOverrideSeverity] = useState<SeverityLevel | null>(null);
  const [createdTicket, setCreatedTicket] = useState<ProblemTicket | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const initPortal = async () => {
      try {
        const [meRes, refRes] = await Promise.all([
          fetch('/api/auth/me', { cache: 'no-store' }),
          fetch('/api/reference', { cache: 'no-store' }),
        ]);

        if (refRes.ok) {
          const refData = await refRes.json();
          if (refData.success) {
            if (Array.isArray(refData.locations) && refData.locations.length > 0) {
              setLocations(refData.locations);
            }
            if (Array.isArray(refData.categories) && refData.categories.length > 0) {
              setCategories(refData.categories);
            }
            if (Array.isArray(refData.problemTypes) && refData.problemTypes.length > 0) {
              setProblemTypes(refData.problemTypes);
            }
            if (
              Array.isArray(refData.responsibleTeams) &&
              refData.responsibleTeams.length > 0
            ) {
              setResponsibleTeams(refData.responsibleTeams);
            }
            if (Array.isArray(refData.routingRules) && refData.routingRules.length > 0) {
              setRoutingRules(refData.routingRules);
            }
            if (Array.isArray(refData.assets)) {
              setAllAssets(refData.assets);
            }
          }
        }

        if (!meRes.ok) {
          setStoredUser(null);
          setIsAuthLoading(false);
          return;
        }

        const meData = await meRes.json();
        if (meData.success && meData.user) {
          const normalizedUser: User = {
            ...meData.user,
            role: normalizeRole(meData.user.role),
          };
          if (!normalizedUser.email.toLowerCase().endsWith('@mamcet.com')) {
            setError(
              'Access denied: CampusFix AI is restricted to verified @mamcet.com accounts.'
            );
          } else if (!canSubmitProblem(normalizedUser.role)) {
            setError('Your role does not permit submitting new problem reports.');
          } else {
            setCurrentUser(normalizedUser);
            setStoredUser(normalizedUser);
            // Fetch authorized tickets cleanly for AI duplicate hint
            try {
              const tRes = await fetch('/api/tickets', { cache: 'no-store' });
              if (tRes.ok) {
                const tData = await tRes.json();
                setExistingTickets(tData.tickets || []);
              }
            } catch {
              // Optional duplicate check
            }
          }
        }
      } catch {
        setError('Unable to verify session. Please sign in again.');
      } finally {
        setIsAuthLoading(false);
      }
    };

    initPortal();

    const syncReferences = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const refRes = await fetch('/api/reference', { cache: 'no-store' });
        if (!refRes.ok) return;
        const refData = await refRes.json();
        if (!refData.success) return;
        if (Array.isArray(refData.locations) && refData.locations.length > 0) {
          setLocations(refData.locations);
        }
        if (Array.isArray(refData.categories) && refData.categories.length > 0) {
          setCategories(refData.categories);
        }
        if (Array.isArray(refData.problemTypes) && refData.problemTypes.length > 0) {
          setProblemTypes(refData.problemTypes);
        }
        if (
          Array.isArray(refData.responsibleTeams) &&
          refData.responsibleTeams.length > 0
        ) {
          setResponsibleTeams(refData.responsibleTeams);
        }
        if (Array.isArray(refData.routingRules) && refData.routingRules.length > 0) {
          setRoutingRules(refData.routingRules);
        }
        if (Array.isArray(refData.assets)) {
          setAllAssets(refData.assets);
        }
      } catch {
        // Silent background sync error is non-fatal
      }
    };

    document.addEventListener('visibilitychange', syncReferences);
    return () => document.removeEventListener('visibilitychange', syncReferences);
  }, []);

  // When location changes, filter available assets for that location
  const handleLocationSelect = (loc: LocationItem) => {
    setSelectedLocation(loc);
    setSelectedCategory(null);
    setSelectedProblemType(null);
    setSelectedAsset(null);
    setIsGeneralAreaNoAsset(false);

    const assetsForLoc = allAssets.filter((a) => a.locationId === loc.id);
    setAvailableAssets(assetsForLoc);
  };

  // Move from Location to next step (Asset if applicable/lab, otherwise Category)
  const handleProceedFromLocation = () => {
    if (!selectedLocation) return;
    if (selectedLocation.locationType === 'LAB' || availableAssets.length > 0) {
      setStep(2);
    } else {
      setStep(3);
    }
  };

  // Move from Asset to Category
  const handleProceedFromAsset = () => {
    if (selectedAsset?.assetType === 'COMPUTER') {
      const itHardwareCategory = categories.find(
        (c) => c.slug === 'computer' || c.id === 'cat-computer'
      );
      if (itHardwareCategory) {
        setSelectedCategory(itHardwareCategory);
      }
    }
    setStep(3);
  };

  // Filter locations by selected floor
  const floorLocations = locations.filter(
    (loc) => loc.floorNumber === selectedFloorNumber
  );

  // Filter categories relevant to selected location
  const availableCategories = selectedLocation
    ? categories.filter((cat) =>
        cat.locationTypes.includes(selectedLocation.locationType)
      )
    : [];

  // Filter specific problem types for selected category
  const availableProblemTypes = selectedCategory
    ? problemTypes.filter((t) => t.categoryId === selectedCategory.id)
    : [];

  // Validate & stage complaint 'before' photo locally, then run AI photo auto-fill
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    if (file.size > 5 * 1024 * 1024) {
      setError('Photo size exceeds 5MB limit. Please upload a smaller image.');
      return;
    }

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('Only JPEG, PNG, and WebP images are permitted.');
      return;
    }

    setIsUploadingPhoto(true);
    setPhotoFile(file);
    setPhotoStorageUri(null);
    setPhotoAiSuggestion(null);

    try {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotoPreview(reader.result);
        }
        setIsUploadingPhoto(false);
      };
      reader.onerror = () => {
        setError('Could not read the selected photo.');
        setIsUploadingPhoto(false);
      };
      reader.readAsDataURL(file);
    } catch {
      setError('Image selection failed. Please try again.');
      setIsUploadingPhoto(false);
    }

    // Automatically inspect uploaded photo with AI to pre-fill title, description & severity
    setIsAnalyzingPhoto(true);
    try {
      const analyzeForm = new FormData();
      analyzeForm.append('file', file);
      if (selectedLocation?.name) analyzeForm.append('locationName', selectedLocation.name);
      if (selectedLocation?.locationType) {
        analyzeForm.append('locationType', selectedLocation.locationType);
      }
      if (selectedLocation?.floorName) {
        analyzeForm.append('floorName', selectedLocation.floorName);
      }
      if (selectedCategory?.name) analyzeForm.append('categoryName', selectedCategory.name);
      if (selectedCategory?.slug) analyzeForm.append('categorySlug', selectedCategory.slug);
      if (selectedAsset?.name) analyzeForm.append('assetName', selectedAsset.name);

      const aiRes = await fetch('/api/ai/analyze-photo', {
        method: 'POST',
        body: analyzeForm,
      });

      if (aiRes.ok) {
        const aiData = await aiRes.json();
        if (aiData.success && aiData.analysis) {
          const analysis = aiData.analysis;
          setPhotoAiSuggestion(analysis);
          if (typeof analysis.title === 'string' && analysis.title.trim()) {
            setCustomTitle(analysis.title.trim());
          }
          if (typeof analysis.description === 'string' && analysis.description.trim()) {
            setDescription(analysis.description.trim());
          }
          if (analysis.suggestedSeverity) {
            setOverrideSeverity(analysis.suggestedSeverity);
          }
        }
      }
    } catch {
      // Non-blocking: user can always type or edit details manually
    } finally {
      setIsAnalyzingPhoto(false);
    }
  };

  // Run AI Triage Engine
  const handleProceedToAIReview = () => {
    setError(null);
    if (!selectedLocation) {
      setError('Please select a specific location in the IT Building.');
      return;
    }
    if (!selectedCategory) {
      setError('Please select an issue category.');
      return;
    }
    if (!description.trim() || description.trim().length < 10) {
      setError('Please provide a descriptive explanation (at least 10 characters).');
      return;
    }

    setIsAnalyzing(true);
    setStep(5);

    const assetInfo = selectedAsset ? ` (Asset: ${selectedAsset.name})` : '';
    const titleToUse =
      customTitle.trim() ||
      (selectedProblemType
        ? `${selectedProblemType.name}${assetInfo}`
        : `${selectedCategory.name} Issue${assetInfo}`);

    setTimeout(() => {
      const analysis = analyzeProblemReport({
        title: titleToUse,
        description,
        locationName: selectedLocation.name,
        locationType: selectedLocation.locationType,
        selectedCategoryId: selectedCategory.id,
        existingTickets,
        categories,
        responsibleTeams,
        routingRules,
      });

      const severityOrder: Record<SeverityLevel, number> = {
        LOW: 1,
        MEDIUM: 2,
        HIGH: 3,
        CRITICAL: 4,
      };

      let finalSuggestedSeverity = analysis.suggestedSeverity;
      if (
        photoAiSuggestion?.suggestedSeverity &&
        severityOrder[photoAiSuggestion.suggestedSeverity] >
          severityOrder[finalSuggestedSeverity]
      ) {
        finalSuggestedSeverity = photoAiSuggestion.suggestedSeverity;
      }

      const mergedAnalysis: AIAnalysisResult = {
        ...analysis,
        suggestedSeverity: finalSuggestedSeverity,
        confidenceScore: photoAiSuggestion?.confidence
          ? Math.max(analysis.confidenceScore, photoAiSuggestion.confidence)
          : analysis.confidenceScore,
        reasoning: photoAiSuggestion?.analysisNotes
          ? `${photoAiSuggestion.analysisNotes} ${analysis.reasoning}`
          : analysis.reasoning,
      };

      setAiResult(mergedAnalysis);
      setOverrideSeverity(mergedAnalysis.suggestedSeverity);
      setIsAnalyzing(false);
    }, 450);
  };

  // Submit Ticket Strictly via Backend API + Synced Profile (Zero Client Fallback)
  const handleSubmitTicket = async () => {
    setError(null);

    if (!currentUser || !isUserVerified(currentUser)) {
      setError(
        'Authentication required. Please sign in with your verified @mamcet.com email.'
      );
      return;
    }
    if (!canSubmitProblem(currentUser.role)) {
      setError('Your institutional role is not permitted to submit reports.');
      return;
    }
    if (!selectedLocation || !selectedCategory || !aiResult) return;

    const finalSeverity = overrideSeverity || aiResult.suggestedSeverity;
    const assetInfo = selectedAsset ? ` (${selectedAsset.name})` : '';
    const titleToUse =
      customTitle.trim() ||
      (selectedProblemType
        ? `${selectedProblemType.name}${assetInfo}`
        : `${selectedCategory.name} Issue${assetInfo}`);

    const recommendedDefault = INITIAL_RESPONSIBLE_TEAMS.find(
      (t) => t.id === aiResult.recommendedTeamId
    );
    const responsibleTeam =
      responsibleTeams.find(
        (t) =>
          t.id === aiResult.recommendedTeamId ||
          (recommendedDefault &&
            t.name.toLowerCase() === recommendedDefault.name.toLowerCase())
      ) ||
      responsibleTeams[0] ||
      INITIAL_RESPONSIBLE_TEAMS[0];

    const ticketPayload = {
      locationId: selectedLocation.id,
      locationName: selectedLocation.name,
      locationType: selectedLocation.locationType,
      floorName: selectedLocation.floorName,
      buildingName: selectedLocation.buildingName,
      assetId: selectedAsset?.id,
      assetName: selectedAsset?.name,
      assetCode: selectedAsset?.assetCode,
      assetType: selectedAsset?.assetType,
      categoryId: selectedCategory.id,
      categoryName: selectedCategory.name,
      problemTypeId: selectedProblemType?.id,
      problemTypeName: selectedProblemType?.name,
      title: titleToUse,
      description: description.trim(),
      photoUrl: photoStorageUri || undefined,
      severity: finalSeverity,
      aiSuggestedSeverity: aiResult.suggestedSeverity,
      aiConfidence: aiResult.confidenceScore,
      aiAnalysisNotes: aiResult.reasoning,
      responsibleTeamId: responsibleTeam.id,
      responsibleTeamName: responsibleTeam.name,
    };

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ticketPayload),
      });

      const data = await res.json();
      if (!res.ok || !data.success || !data.ticket) {
        setError(
          data.error ||
            'Failed to submit problem report. Please review your details and try again.'
        );
        return;
      }

      let finalTicket: ProblemTicket = data.ticket;

      // Upload initial complaint photo directly into {collegeId}/{problemId}/before/{ts}-{file}
      if (photoFile) {
        const uploadForm = new FormData();
        uploadForm.append('file', photoFile);
        uploadForm.append('problemId', data.ticket.id);
        uploadForm.append('evidenceType', 'before');

        const uploadRes = await fetch('/api/storage/upload', {
          method: 'POST',
          body: uploadForm,
        });

        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          const uploadedRef =
            uploadData.storageUri || uploadData.path || uploadData.url || photoPreview;

          if (uploadedRef) {
            const attachRes = await fetch(`/api/tickets/${data.ticket.id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'ATTACH_PHOTO',
                photoUrl: uploadedRef,
              }),
            });
            if (attachRes.ok) {
              const attachData = await attachRes.json();
              if (attachData.success && attachData.ticket) {
                finalTicket = attachData.ticket;
              }
            }
          }
        }
      }

      setCreatedTicket(finalTicket);
      setStep(6);
      router.refresh();
    } catch {
      setError('Network error while submitting complaint. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <Header />
        <ReportWizardSkeleton />
        <Footer />
      </div>
    );
  }

  // If user is not authenticated, show institutional authentication required notice
  if (!currentUser) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <Header />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-lg w-full mx-auto text-center space-y-6 animate-fade-in">
          <div className="w-16 h-16 rounded-full bg-red-50 text-[#A6192E] flex items-center justify-center mx-auto border border-red-200 shadow-sm">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="text-xs font-bold text-[#A6192E] uppercase tracking-wider">
              Official MAMCET Institutional Service
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-[#0B1B3D] font-serif uppercase tracking-tight">
              Authentication Required
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              To log a verified problem report, please sign in with your official <strong>@mamcet.com</strong> institutional email.
              Your verified identity will be automatically attached to your submission.
            </p>
          </div>

          <div className="p-4 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900 text-left space-y-1.5">
            <div className="font-bold flex items-center">
              <AlertCircle className="w-4 h-4 mr-1.5 text-amber-700" />
              MAMCET Security Policy:
            </div>
            <ul className="list-disc pl-5 space-y-1 text-[11px] text-amber-800">
              <li>Personal email providers (@gmail.com, @yahoo.com) are strictly rejected.</li>
              <li>Reports are cryptographically linked to your verified student/faculty profile.</li>
              <li>Only you can confirm problem resolution to close the report.</li>
            </ul>
          </div>

          <Link
            href="/login?redirect=/report"
            className="w-full inline-flex items-center justify-center bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs py-3.5 px-6 rounded-lg shadow-md transition-colors space-x-2"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In with @mamcet.com Email</span>
          </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="max-w-4xl w-full mx-auto">
        
        {/* Wizard Header */}
        <div className="mb-5">
          <div className="flex items-center space-x-2 text-xs text-slate-500 mb-1">
            <Link href="/" className="hover:text-[#0B1B3D]">
              Home
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">Report a Problem</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h1 className="text-lg sm:text-2xl font-black text-[#0B1B3D] uppercase font-serif tracking-tight">
                IT Department Facility Problem Report
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                Official institutional maintenance triage • Department of Information Technology
              </p>
            </div>

            {/* Step Progress Pill */}
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-600 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-2xs self-start">
              <span className="w-2 h-2 rounded-full bg-[#A6192E]"></span>
              <span>Step {step} of {availableAssets.length > 0 ? 6 : 5}:</span>
              <span className="text-[#0B1B3D]">
                {step === 1 && 'Select Location'}
                {step === 2 && 'Select Asset'}
                {step === 3 && 'Pick Issue'}
                {step === 4 && 'Details & Photo'}
                {step === 5 && 'AI Triage Review'}
                {step === 6 && 'Ticket Created'}
              </span>
            </div>
          </div>
        </div>

        {/* Mandatory Authenticated Reporter Banner (Automatic Session Binding) */}
        {currentUser && step < 6 && (
          <div className="mb-5 p-3 bg-white rounded-lg border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#0B1B3D] text-white flex items-center justify-center font-bold text-xs shrink-0">
                {currentUser.fullName.charAt(0)}
              </div>
              <div className="text-xs min-w-0">
                <div className="font-bold text-[#0B1B3D] flex flex-wrap items-center gap-1.5">
                  <span className="break-words">Reporter: {currentUser.fullName}</span>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded border border-emerald-300">
                    Verified
                  </span>
                </div>
                <div className="text-slate-500 font-mono text-[11px] break-all">
                  {currentUser.email} • {currentUser.role}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 italic">
              Auto-attached to report • Non-editable
            </div>
          </div>
        )}

        {/* Global Error Banner */}
        {error && (
          <div className="mb-5 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start space-x-2 animate-fade-in">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">{error}</div>
            <button onClick={() => setError(null)} className="font-bold text-rose-400">
              ×
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 1: SELECT LOCATION (College -> Building -> Floor -> Room)           */}
        {/* ========================================================================= */}
        {step === 1 && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6 animate-fade-in">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#0B1B3D] flex items-center">
                <MapPin className="w-4 h-4 text-[#A6192E] mr-2" />
                Select Problem Location (IT Building)
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Hierarchy: MAMCET → IT Building → Select Floor → Room/Facility
              </p>
            </div>

            {/* Floor Selector */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                1. Select Floor
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFloorNumber(0);
                    setSelectedLocation(null);
                    setAvailableAssets([]);
                    setSelectedAsset(null);
                  }}
                  className={`p-3 rounded-lg border text-xs font-bold transition-all text-left flex items-center justify-between min-h-[48px] ${
                    selectedFloorNumber === 0
                      ? 'border-[#0B1B3D] bg-[#0B1B3D] text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div>
                    <div>Ground Floor</div>
                    <div className="text-[10px] opacity-80 font-normal">Labs 1–3, Handwash, Restroom</div>
                  </div>
                  {selectedFloorNumber === 0 && <CheckCircle2 className="w-4 h-4 text-red-300" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedFloorNumber(1);
                    setSelectedLocation(null);
                    setAvailableAssets([]);
                    setSelectedAsset(null);
                  }}
                  className={`p-3 rounded-lg border text-xs font-bold transition-all text-left flex items-center justify-between min-h-[48px] ${
                    selectedFloorNumber === 1
                      ? 'border-[#0B1B3D] bg-[#0B1B3D] text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div>
                    <div>First Floor</div>
                    <div className="text-[10px] opacity-80 font-normal">Classrooms 1–3, HOD Office, Water Point</div>
                  </div>
                  {selectedFloorNumber === 1 && <CheckCircle2 className="w-4 h-4 text-red-300" />}
                </button>
              </div>
            </div>

            {/* Location Cards */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                2. Select Room or Facility
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {floorLocations.map((loc) => {
                  const isSelected = selectedLocation?.id === loc.id;
                  const assetsInLoc = allAssets.filter((a) => a.locationId === loc.id);
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => handleLocationSelect(loc)}
                      className={`p-3.5 rounded-lg border text-left transition-all flex flex-col justify-between min-h-[64px] ${
                        isSelected
                          ? 'border-[#A6192E] bg-red-50/50 ring-2 ring-[#A6192E]/20 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-start justify-between w-full">
                        <div>
                          <div className="text-xs font-bold text-[#0B1B3D]">{loc.name}</div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            {assetsInLoc.length > 0
                              ? `${loc.locationType} • ${assetsInLoc.length} Assets Registered`
                              : loc.locationType}
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#A6192E] shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Navigation */}
            <div className="pt-4 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                disabled={!selectedLocation}
                onClick={handleProceedFromLocation}
                className="bg-[#A6192E] hover:bg-[#831222] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs px-6 py-3 rounded-lg shadow-sm transition-colors inline-flex items-center space-x-1.5 min-h-[44px]"
              >
                <span>
                  {selectedLocation?.locationType === 'LAB' || availableAssets.length > 0
                    ? 'Continue to Asset Selection'
                    : 'Continue to Category'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 2: ASSET SELECTION (Database-Driven: Real Assets Only)               */}
        {/* Shows real assets if registered, or exact institutional empty state       */}
        {/* ========================================================================= */}
        {step === 2 && selectedLocation && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#0B1B3D] flex items-center">
                  <Monitor className="w-4 h-4 text-[#A6192E] mr-2" />
                  Select Affected Computer or Asset
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Location: <span className="font-bold text-[#0B1B3D]">{selectedLocation.name}</span>
                  {availableAssets.length > 0 && ` (${availableAssets.length} registered assets)`}
                </p>
              </div>

              <button
                onClick={() => setStep(1)}
                className="text-xs text-slate-500 hover:text-[#0B1B3D] font-medium flex items-center min-h-[36px]"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                Change Location
              </button>
            </div>

            {availableAssets.length === 0 ? (
              <div className="p-8 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Monitor className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#0B1B3D]">
                    No assets registered for this location.
                  </h3>
                  <div className="text-xs text-slate-600">
                    Affected Asset:{' '}
                    <span className="font-semibold text-[#A6192E]">
                      No registered computers available
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 max-w-sm mx-auto pt-1">
                    Specific computer workstation IDs have not yet been registered in the database for{' '}
                    <strong>{selectedLocation.name}</strong>. You may proceed to describe the defect as a general room or facility issue.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAsset(null);
                      setIsGeneralAreaNoAsset(true);
                      setStep(3);
                    }}
                    className="bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs px-6 py-2.5 rounded-lg shadow-sm transition-colors inline-flex items-center space-x-1.5"
                  >
                    <span>Proceed as General Room Defect</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* General Room Option */}
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      Is this a room-wide issue (e.g. AC, lights, network switch)?
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Select this if the defect is not isolated to an individual workstation.
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAsset(null);
                      setIsGeneralAreaNoAsset(true);
                    }}
                    className={`text-xs px-3.5 py-2 rounded-lg font-bold border transition-all ${
                      isGeneralAreaNoAsset
                        ? 'bg-[#0B1B3D] text-white border-[#0B1B3D]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {isGeneralAreaNoAsset ? '✓ Room-Wide Issue Selected' : 'General Room Defect'}
                  </button>
                </div>

                {/* Asset Grid (Computers) */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    Select Specific Workstation / Equipment
                  </label>

                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 max-h-80 overflow-y-auto pr-1">
                    {availableAssets.map((asset) => {
                      const isSelected = selectedAsset?.id === asset.id;
                      return (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() => {
                            setSelectedAsset(asset);
                            setIsGeneralAreaNoAsset(false);
                          }}
                          className={`p-2.5 rounded-lg border text-left transition-all flex flex-col justify-between min-h-[58px] ${
                            isSelected
                              ? 'border-[#A6192E] bg-red-50 text-[#0B1B3D] ring-2 ring-[#A6192E]/30 font-bold'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <div className="flex items-center space-x-1.5">
                              <Monitor className="w-3.5 h-3.5 text-[#0B1B3D] shrink-0" />
                              <span className="text-xs font-bold">{asset.name}</span>
                            </div>
                            {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[#A6192E] shrink-0" />}
                          </div>
                          {asset.assetCode && (
                            <div className="text-[10px] text-slate-400 font-mono mt-1">
                              {asset.assetCode}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Navigation */}
                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="btn-outline text-xs min-h-[44px]"
                  >
                    Back to Location
                  </button>

                  <button
                    type="button"
                    disabled={!selectedAsset && !isGeneralAreaNoAsset}
                    onClick={handleProceedFromAsset}
                    className="bg-[#A6192E] hover:bg-[#831222] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs px-6 py-3 rounded-lg shadow-sm transition-colors inline-flex items-center space-x-1.5 min-h-[44px]"
                  >
                    <span>Continue to Issue Details</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 3: CATEGORY & SPECIFIC ISSUE (Dynamically Filtered)                  */}
        {/* ========================================================================= */}
        {step === 3 && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#0B1B3D] flex items-center">
                  <Layers className="w-4 h-4 text-[#A6192E] mr-2" />
                  Select Problem Category & Specific Issue
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Location: <span className="font-bold text-[#0B1B3D]">{selectedLocation?.name}</span>
                  {selectedAsset && (
                    <span> • Asset: <span className="font-bold text-[#A6192E]">{selectedAsset.name}</span></span>
                  )}
                </p>
              </div>

              <button
                onClick={() => (availableAssets.length > 0 ? setStep(2) : setStep(1))}
                className="text-xs text-slate-500 hover:text-[#0B1B3D] font-medium flex items-center min-h-[36px]"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                Change Selection
              </button>
            </div>

            {/* Category Grid */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                1. Issue Category
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {availableCategories.map((cat) => {
                  const isSelected = selectedCategory?.id === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setSelectedProblemType(null);
                      }}
                      className={`p-3.5 rounded-lg border text-left transition-all min-h-[64px] ${
                        isSelected
                          ? 'border-[#A6192E] bg-red-50/50 ring-2 ring-[#A6192E]/20 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="font-bold text-xs text-[#0B1B3D]">{cat.name}</div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#A6192E] shrink-0" />}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 leading-normal">
                        {cat.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Specific Problem Types (Section 7 Computer issues & Room specific defects) */}
            {selectedCategory && availableProblemTypes.length > 0 && (
              <div className="pt-4 border-t border-slate-100">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  2. Select Specific Issue
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {availableProblemTypes.map((pt) => {
                    const isSelected = selectedProblemType?.id === pt.id;
                    return (
                      <button
                        key={pt.id}
                        type="button"
                        onClick={() => {
                          setSelectedProblemType(pt);
                          setCustomTitle(pt.name);
                        }}
                        className={`p-3 rounded-md border text-left text-xs transition-all flex items-center justify-between min-h-[44px] ${
                          isSelected
                            ? 'border-[#0B1B3D] bg-slate-100 font-bold text-[#0B1B3D]'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span>{pt.name}</span>
                        <SeverityBadge severity={pt.defaultSeverity} size="sm" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Navigation */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => (availableAssets.length > 0 ? setStep(2) : setStep(1))}
                className="btn-outline text-xs min-h-[44px]"
              >
                Back
              </button>

              <button
                type="button"
                disabled={!selectedCategory}
                onClick={() => setStep(4)}
                className="bg-[#A6192E] hover:bg-[#831222] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs px-6 py-3 rounded-lg shadow-sm transition-colors inline-flex items-center space-x-1.5 min-h-[44px]"
              >
                <span>Continue to Description</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 4: DESCRIPTION & PHOTO                                               */}
        {/* ========================================================================= */}
        {step === 4 && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#0B1B3D]">
                  Problem Description & Evidence Photo
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Location: <span className="font-semibold text-slate-800">{selectedLocation?.name}</span>
                  {selectedAsset && (
                    <span> • Asset: <span className="font-semibold text-slate-800">{selectedAsset.name}</span></span>
                  )}
                  <span> • Category: <span className="font-semibold text-slate-800">{selectedCategory?.name}</span></span>
                </p>
              </div>

              <button
                onClick={() => setStep(3)}
                className="text-xs text-slate-500 hover:text-[#0B1B3D] font-medium flex items-center min-h-[36px]"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                Change Category
              </button>
            </div>

            {/* Photo Attachment FIRST (Camera or File -> Automatic AI Inspection) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Upload Photo Evidence (Mobile Camera or File)
                </label>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0B1B3D] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                  <Sparkles className="w-3 h-3 text-[#A6192E]" />
                  <span>AI Auto-Fills Title &amp; Description</span>
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4">
                <label className="flex-1 w-full border-2 border-dashed border-slate-300 hover:border-[#0B1B3D] rounded-lg p-4 text-center cursor-pointer bg-slate-50 hover:bg-slate-100 transition-colors min-h-[92px] flex flex-col items-center justify-center">
                  <Camera className="w-6 h-6 text-slate-400 mx-auto mb-1.5" />
                  <span className="text-xs font-bold text-[#0B1B3D] block">
                    {isUploadingPhoto
                      ? 'Preparing photo...'
                      : 'Click to capture photo with camera or browse file'}
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    JPG, PNG or WEBP (Max 5MB) • Uploading inspects the photo automatically
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>

                {photoPreview && (
                  <div className="relative w-28 h-28 rounded-lg overflow-hidden border border-slate-300 shadow-xs shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoPreview}
                      alt="Uploaded preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoFile(null);
                        setPhotoPreview(null);
                        setPhotoStorageUri(null);
                        setPhotoAiSuggestion(null);
                        setIsAnalyzingPhoto(false);
                      }}
                      className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-5 h-5 text-[10px] font-bold flex items-center justify-center shadow"
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>

              {isAnalyzingPhoto && (
                <div className="p-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-[#0B1B3D] flex items-center gap-2 animate-pulse">
                  <Sparkles className="w-4 h-4 text-[#A6192E] shrink-0" />
                  <span className="font-medium">
                    AI is inspecting your photo to auto-fill details...
                  </span>
                </div>
              )}

              {!isAnalyzingPhoto && photoAiSuggestion && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>
                      <strong>AI pre-filled summary &amp; description</strong> — feel free to edit either field below.
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] uppercase font-bold text-slate-500">
                      Suggested Severity:
                    </span>
                    <SeverityBadge severity={photoAiSuggestion.suggestedSeverity} size="sm" />
                  </div>
                </div>
              )}
            </div>

            {/* Title / Summary */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Summary / Title
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Computer 07 not powering on; power LED unlit"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D] min-h-[44px]"
              />
            </div>

            {/* Detailed Description */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Detailed Description of the Issue <span className="text-red-600">*</span>
              </label>
              <textarea
                rows={4}
                required
                placeholder="Explain what symptoms were observed (e.g. system shut down mid-session, burning odor, network socket unplugged, etc.)."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-xs p-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
              ></textarea>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                <span>Clear details help the AI engine classify urgency and dispatch the correct maintenance team.</span>
                <span>{description.length} chars</span>
              </div>
            </div>

            {/* Navigation */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="btn-outline text-xs min-h-[44px]"
              >
                Back
              </button>

              <button
                type="button"
                onClick={handleProceedToAIReview}
                className="bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs px-6 py-3 rounded-lg shadow-sm transition-colors inline-flex items-center space-x-1.5 min-h-[44px]"
              >
                <Sparkles className="w-3.5 h-3.5 text-red-300" />
                <span>Run AI Analysis & Triage</span>
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 5: AI ANALYSIS & ROUTING CONFIRMATION                                */}
        {/* ========================================================================= */}
        {step === 5 && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6 animate-fade-in">
            {isAnalyzing ? (
              <div className="py-12 text-center space-y-3">
                <Cpu className="w-10 h-10 text-[#A6192E] mx-auto animate-pulse" />
                <h3 className="text-base font-bold text-[#0B1B3D]">
                  CampusFix AI Analyzing Problem...
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Evaluating description context, checking routing rules, estimating urgency, and verifying duplicate reports.
                </p>
              </div>
            ) : aiResult ? (
              <div className="space-y-6">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <div>
                    <div className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-[#0B1B3D] px-2 py-0.5 rounded border border-slate-200 mb-1">
                      <Sparkles className="w-3 h-3 text-[#A6192E] mr-1" />
                      Hybrid Triage Complete
                    </div>
                    <h2 className="text-sm sm:text-base font-bold text-[#0B1B3D]">
                      AI Analysis & Routing Recommendation
                    </h2>
                  </div>

                  <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                    Confidence: {Math.round(aiResult.confidenceScore * 100)}%
                  </span>
                </div>

                {/* AI Reasoning Box */}
                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-2 text-xs">
                  <div className="font-bold text-slate-800 flex items-center">
                    <Cpu className="w-3.5 h-3.5 text-[#0B1B3D] mr-1.5" />
                    Triage Reasoning:
                  </div>
                  <p className="text-slate-600 leading-relaxed font-sans">
                    {aiResult.reasoning}
                  </p>
                </div>

                {/* Hierarchy Summary (College -> Building -> Floor -> Room -> Asset -> Issue) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-1.5 min-w-0">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Location & Asset Hierarchy
                    </div>
                    <div className="font-bold text-[#0B1B3D] break-words">
                      {INSTITUTION.name} → IT Building → {selectedLocation?.floorName} → {selectedLocation?.name}
                    </div>
                    {selectedAsset ? (
                      <div className="text-[11px] text-[#A6192E] font-bold flex items-center gap-1 break-words">
                        <Monitor className="w-3.5 h-3.5 shrink-0" />
                        Affected Asset: {selectedAsset.name} {selectedAsset.assetCode ? `(${selectedAsset.assetCode})` : ''}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500">
                        Affected Asset:{' '}
                        <span className="font-semibold text-slate-700">
                          {availableAssets.length === 0 && selectedLocation?.locationType === 'LAB'
                            ? 'No registered computers available'
                            : 'General Facility'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-1.5">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Responsible Resolution Team
                    </div>
                    <div className="font-bold text-[#A6192E] text-sm flex items-center">
                      <Wrench className="w-3.5 h-3.5 mr-1" />
                      {(() => {
                        const recDefault = INITIAL_RESPONSIBLE_TEAMS.find(
                          (t) => t.id === aiResult.recommendedTeamId
                        );
                        return (
                          responsibleTeams.find(
                            (t) =>
                              t.id === aiResult.recommendedTeamId ||
                              (recDefault &&
                                t.name.toLowerCase() === recDefault.name.toLowerCase())
                          )?.name ||
                          recDefault?.name ||
                          'IT Technical Support'
                        );
                      })()}
                    </div>
                    <div className="text-slate-500 text-[11px]">
                      Automated routing rule applied based on issue type
                    </div>
                  </div>
                </div>

                {/* Urgency Review */}
                <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-800">Assessed Urgency Level</div>
                      <div className="text-[11px] text-slate-500">
                        Suggested by AI analysis. Adjust if physical danger or exam disruption exists.
                      </div>
                    </div>
                    <SeverityBadge severity={overrideSeverity || aiResult.suggestedSeverity} />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                    {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as SeverityLevel[]).map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setOverrideSeverity(sev)}
                        className={`py-2 px-2 rounded border text-center font-bold transition-colors min-h-[40px] ${
                          overrideSeverity === sev
                            ? 'bg-[#0B1B3D] text-white border-[#0B1B3D]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {sev}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Duplicate Alert (if any) */}
                {aiResult.potentialDuplicates && aiResult.potentialDuplicates.length > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-900 flex items-start space-x-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Similar Active Report Detected: </span>
                      An issue with matching characteristics is already logged at this location (
                      {aiResult.potentialDuplicates.join(', ')}). Your report will be linked.
                    </div>
                  </div>
                )}

                {/* Non-Negotiable Reporter Verification Guarantee */}
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-start space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Reporter Verification Guarantee: </span>
                    When maintenance marks this issue resolved, you will receive an institutional verification prompt.
                    The ticket cannot be closed without your explicit confirmation.
                  </div>
                </div>

                {/* Navigation */}
                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="btn-outline text-xs min-h-[44px]"
                  >
                    Edit Details
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting || isUploadingPhoto}
                    onClick={handleSubmitTicket}
                    className="bg-[#A6192E] hover:bg-[#831222] disabled:opacity-50 text-white font-bold text-xs px-8 py-3 rounded-lg shadow-md transition-all inline-flex items-center space-x-2 min-h-[44px] cursor-pointer"
                  >
                    <span>
                      {isSubmitting ? 'SUBMITTING REPORT...' : 'SUBMIT OFFICIAL REPORT'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 6: TICKET CREATED & CONFIRMATION                                      */}
        {/* ========================================================================= */}
        {step === 6 && createdTicket && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-md p-6 sm:p-8 text-center space-y-6 animate-fade-in max-w-xl mx-auto">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-1">
              <div className="text-xs font-bold text-[#A6192E] uppercase tracking-wider">
                Official Report Registered
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[#0B1B3D] font-mono">
                {createdTicket.ticketId}
              </h2>
              <p className="text-xs text-slate-500">
                Logged to MAMCET IT Department Problem Register
              </p>
            </div>

            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 text-xs text-left space-y-2">
              <div className="flex justify-between gap-3 border-b border-slate-200 pb-1.5">
                <span className="text-slate-500 shrink-0">Location:</span>
                <span className="font-bold text-slate-800 text-right break-words min-w-0">
                  {createdTicket.buildingName} → {createdTicket.floorName} → {createdTicket.locationName}
                </span>
              </div>
              {createdTicket.assetName && (
                <div className="flex justify-between gap-3 border-b border-slate-200 pb-1.5">
                  <span className="text-slate-500 shrink-0">Affected Asset:</span>
                  <span className="font-bold text-[#0B1B3D] text-right break-words min-w-0">
                    {createdTicket.assetName} {createdTicket.assetCode ? `(${createdTicket.assetCode})` : ''}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-3 border-b border-slate-200 pb-1.5">
                <span className="text-slate-500 shrink-0">Issue:</span>
                <span className="font-bold text-slate-800 text-right break-words min-w-0">{createdTicket.title}</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-slate-200 pb-1.5">
                <span className="text-slate-500 shrink-0">Assigned Team:</span>
                <span className="font-bold text-[#A6192E] text-right break-words min-w-0">{createdTicket.responsibleTeamName}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">Severity:</span>
                <SeverityBadge severity={createdTicket.severity} size="sm" />
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-amber-50 p-3 rounded-lg border border-amber-200 text-left">
              <span className="font-bold text-amber-900 block mb-0.5">What happens next?</span>
              <p className="text-[11px] text-amber-800">
                The {createdTicket.responsibleTeamName} has received this dispatch. When repairs are finished, you will receive a verification request. The ticket will remain open until you confirm satisfaction.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link
                href={`/tickets/${createdTicket.ticketId}`}
                className="flex-1 bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs py-3.5 rounded-lg transition-colors inline-flex items-center justify-center space-x-1.5 min-h-[44px]"
              >
                <span>VIEW TICKET & TIMELINE</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setSelectedLocation(null);
                  setSelectedAsset(null);
                  setAvailableAssets([]);
                  setSelectedCategory(null);
                  setSelectedProblemType(null);
                  setCustomTitle('');
                  setDescription('');
                  setPhotoPreview(null);
                  setPhotoStorageUri(null);
                  setCreatedTicket(null);
                }}
                className="btn-outline text-xs min-h-[44px]"
              >
                Report Another Issue
              </button>
            </div>
          </div>
        )}

        </div>
      </main>

      <Footer />
    </div>
  );
}
