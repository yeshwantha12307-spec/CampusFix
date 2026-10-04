// ==============================================================================
// CAMPUSFIX AI — PROBLEM REPORTING WIZARD
// Mobile-First, Location-Driven, AI-Assisted Campus Problem Reporting
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { db } from '@/lib/db';
import { analyzeProblemReport } from '@/lib/ai';
import { getStoredUser, setStoredUser } from '@/lib/auth';
import {
  INITIAL_CATEGORIES,
  INITIAL_DEMO_USERS,
  INITIAL_FLOORS,
  INITIAL_LOCATIONS,
  INITIAL_PROBLEM_TYPES,
  INITIAL_RESPONSIBLE_TEAMS,
  INSTITUTION,
} from '@/lib/constants';
import {
  AIAnalysisResult,
  LocationItem,
  LocationType,
  ProblemCategory,
  ProblemTicket,
  ProblemType,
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
  Clock,
  Cpu,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  Upload,
  Wrench,
} from 'lucide-react';
import { SeverityBadge } from '@/components/ui/SeverityBadge';

export default function ReportProblemPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Wizard Step: 1 = Location, 2 = Category & Issue, 3 = Description & Photo, 4 = AI Review, 5 = Confirmed
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Form State
  const [selectedFloorNumber, setSelectedFloorNumber] = useState<number>(0); // 0 = Ground, 1 = First
  const [selectedLocation, setSelectedLocation] = useState<LocationItem | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ProblemCategory | null>(null);
  const [selectedProblemType, setSelectedProblemType] = useState<ProblemType | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  // AI & Submission State
  const [aiResult, setAiResult] = useState<AIAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [overrideSeverity, setOverrideSeverity] = useState<SeverityLevel | null>(null);
  const [createdTicket, setCreatedTicket] = useState<ProblemTicket | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    db.init();
    const stored = getStoredUser();
    if (stored) {
      setCurrentUser(stored);
    } else {
      // Default to student demo user for smooth testing
      const defaultUser = INITIAL_DEMO_USERS[0];
      setStoredUser(defaultUser);
      setCurrentUser(defaultUser);
    }
  }, []);

  // Filter locations by selected floor
  const floorLocations = INITIAL_LOCATIONS.filter(
    (loc) => loc.floorNumber === selectedFloorNumber
  );

  // Filter categories relevant ONLY to the selected location type (Section 12 requirement)
  const availableCategories = selectedLocation
    ? INITIAL_CATEGORIES.filter((cat) =>
        cat.locationTypes.includes(selectedLocation.locationType)
      )
    : [];

  // Filter specific problem types for selected category
  const availableProblemTypes = selectedCategory
    ? INITIAL_PROBLEM_TYPES.filter((t) => t.categoryId === selectedCategory.id)
    : [];

  // Handle Photo upload simulation
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Photo size must be less than 5MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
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
    setStep(4);

    const titleToUse = customTitle.trim() || selectedProblemType?.name || `${selectedCategory.name} Problem`;

    setTimeout(() => {
      const existingTickets = db.getProblems();
      const analysis = analyzeProblemReport({
        title: titleToUse,
        description,
        locationName: selectedLocation.name,
        locationType: selectedLocation.locationType,
        selectedCategoryId: selectedCategory.id,
        existingTickets,
      });

      setAiResult(analysis);
      setOverrideSeverity(analysis.suggestedSeverity);
      setIsAnalyzing(false);
    }, 700);
  };

  // Submit Ticket
  const handleSubmitTicket = () => {
    if (!currentUser) {
      setError('Please sign in with your official @mamcet.com email.');
      return;
    }
    if (!selectedLocation || !selectedCategory || !aiResult) return;

    const finalSeverity = overrideSeverity || aiResult.suggestedSeverity;
    const titleToUse = customTitle.trim() || selectedProblemType?.name || `${selectedCategory.name} Issue`;
    const responsibleTeam = INITIAL_RESPONSIBLE_TEAMS.find((t) => t.id === aiResult.recommendedTeamId) || INITIAL_RESPONSIBLE_TEAMS[0];

    const newTicket = db.createProblem(
      {
        reporterId: currentUser.id,
        reporterName: currentUser.fullName,
        reporterEmail: currentUser.email,
        reporterRole: currentUser.role,
        locationId: selectedLocation.id,
        locationName: selectedLocation.name,
        locationType: selectedLocation.locationType,
        floorName: selectedLocation.floorName,
        buildingName: selectedLocation.buildingName,
        categoryId: selectedCategory.id,
        categoryName: selectedCategory.name,
        problemTypeId: selectedProblemType?.id,
        problemTypeName: selectedProblemType?.name,
        title: titleToUse,
        description,
        photoUrl: photoPreview || undefined,
        severity: finalSeverity,
        aiSuggestedSeverity: aiResult.suggestedSeverity,
        aiConfidence: aiResult.confidenceScore,
        aiAnalysisNotes: aiResult.reasoning,
        responsibleTeamId: responsibleTeam.id,
        responsibleTeamName: responsibleTeam.name,
      },
      currentUser
    );

    setCreatedTicket(newTicket);
    setStep(5);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8">
        
        {/* Wizard Header */}
        <div className="mb-6">
          <div className="flex items-center space-x-2 text-xs text-slate-500 mb-1">
            <Link href="/" className="hover:text-[#0B1B3D]">
              Home
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">Report a Problem</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#0B1B3D] uppercase font-serif tracking-tight">
                IT Department Facility Problem Report
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                Official institutional maintenance triage • Department of Information Technology
              </p>
            </div>

            {/* Step Progress Pill */}
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-600 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-2xs self-start">
              <span className="w-2 h-2 rounded-full bg-[#A6192E]"></span>
              <span>Step {step} of 5:</span>
              <span className="text-[#0B1B3D]">
                {step === 1 && 'Select Location'}
                {step === 2 && 'Pick Category'}
                {step === 3 && 'Details & Photo'}
                {step === 4 && 'AI Triage Review'}
                {step === 5 && 'Ticket Created'}
              </span>
            </div>
          </div>
        </div>

        {/* Global Error Banner */}
        {error && (
          <div className="mb-6 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start space-x-2 animate-fade-in">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 1: SELECT LOCATION (Database-Driven Hierarchy)                      */}
        {/* ========================================================================= */}
        {step === 1 && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6 animate-fade-in">
            <div>
              <h2 className="text-base font-bold text-[#0B1B3D] flex items-center">
                <MapPin className="w-4 h-4 text-[#A6192E] mr-2" />
                Select Problem Location (IT Block)
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Choose the floor and the specific room or area where the defect is located.
              </p>
            </div>

            {/* Floor Selector */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                1. Select Floor
              </label>
              <div className="grid grid-cols-2 gap-3 max-w-md">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFloorNumber(0);
                    setSelectedLocation(null);
                    setSelectedCategory(null);
                  }}
                  className={`p-3 rounded-lg border text-xs font-bold transition-all text-left flex items-center justify-between ${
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
                    setSelectedCategory(null);
                  }}
                  className={`p-3 rounded-lg border text-xs font-bold transition-all text-left flex items-center justify-between ${
                    selectedFloorNumber === 1
                      ? 'border-[#0B1B3D] bg-[#0B1B3D] text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div>
                    <div>First Floor</div>
                    <div className="text-[10px] opacity-80 font-normal">Classrooms 1–3, Staff, Water Point</div>
                  </div>
                  {selectedFloorNumber === 1 && <CheckCircle2 className="w-4 h-4 text-red-300" />}
                </button>
              </div>
            </div>

            {/* Locations on this Floor (Section 11 Specifics) */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                2. Select Specific Location
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {floorLocations.map((loc) => {
                  const isSelected = selectedLocation?.id === loc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => setSelectedLocation(loc)}
                      className={`p-3.5 rounded-lg border text-left transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'border-[#A6192E] bg-red-50/50 ring-2 ring-[#A6192E]/20 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="text-xs font-bold text-[#0B1B3D]">{loc.name}</div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            Type: {loc.locationType}
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#A6192E] shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 1 Actions */}
            <div className="pt-4 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                disabled={!selectedLocation}
                onClick={() => setStep(2)}
                className="bg-[#A6192E] hover:bg-[#831222] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs px-6 py-2.5 rounded-lg shadow-sm transition-colors inline-flex items-center space-x-1.5"
              >
                <span>Continue to Category</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 2: CATEGORY & SPECIFIC ISSUE (Dynamically Mapped to Location)         */}
        {/* ========================================================================= */}
        {step === 2 && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-[#0B1B3D] flex items-center">
                  <Layers className="w-4 h-4 text-[#A6192E] mr-2" />
                  Select Problem Category
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Showing categories strictly valid for:{' '}
                  <span className="font-bold text-[#0B1B3D]">
                    {selectedLocation?.name} ({selectedLocation?.locationType})
                  </span>
                </p>
              </div>

              <button
                onClick={() => setStep(1)}
                className="text-xs text-slate-500 hover:text-[#0B1B3D] font-medium flex items-center"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                Change Location
              </button>
            </div>

            {/* Location-Filtered Category Grid */}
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
                    className={`p-3.5 rounded-lg border text-left transition-all ${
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

            {/* Specific Problem Type (if any mapped) */}
            {selectedCategory && availableProblemTypes.length > 0 && (
              <div className="pt-4 border-t border-slate-100">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Specific Known Defect (Optional Shortcut)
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
                        className={`p-2.5 rounded-md border text-left text-xs transition-all flex items-center justify-between ${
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

            {/* Navigation buttons */}
            <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="btn-outline text-xs"
              >
                Back
              </button>

              <button
                type="button"
                disabled={!selectedCategory}
                onClick={() => setStep(3)}
                className="bg-[#A6192E] hover:bg-[#831222] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs px-6 py-2.5 rounded-lg shadow-sm transition-colors inline-flex items-center space-x-1.5"
              >
                <span>Continue to Description</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 3: DESCRIPTION, PHOTO & ATTACHMENT                                   */}
        {/* ========================================================================= */}
        {step === 3 && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-[#0B1B3D]">
                  Problem Description & Evidence Photo
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Location: <span className="font-semibold text-slate-800">{selectedLocation?.name}</span> • Category:{' '}
                  <span className="font-semibold text-slate-800">{selectedCategory?.name}</span>
                </p>
              </div>

              <button
                onClick={() => setStep(2)}
                className="text-xs text-slate-500 hover:text-[#0B1B3D] font-medium flex items-center"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                Change Category
              </button>
            </div>

            {/* Title / Summary */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Summary / Title
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Workstation PC 12 monitor blank and power light blinking red"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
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
                placeholder="Explain exactly what happened, specific workstation or fixture number, whether it is causing hazard or water leakage, and any symptoms noticed."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-xs p-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
              ></textarea>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                <span>Clear details help the AI engine classify urgency and assign the correct maintenance team.</span>
                <span>{description.length} chars</span>
              </div>
            </div>

            {/* Photo Attachment (Optional but highly recommended) */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Upload Photo Evidence (Mobile Camera or File)
              </label>
              
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <label className="flex-1 w-full border-2 border-dashed border-slate-300 hover:border-slate-400 rounded-lg p-4 text-center cursor-pointer bg-slate-50 hover:bg-slate-100 transition-colors">
                  <Camera className="w-6 h-6 text-slate-400 mx-auto mb-1.5" />
                  <span className="text-xs font-bold text-[#0B1B3D] block">
                    Click to capture photo or upload
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    JPG, PNG or WEBP (Max 5MB)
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
                    <img
                      src={photoPreview}
                      alt="Uploaded preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoPreview(null)}
                      className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-5 h-5 text-[10px] font-bold flex items-center justify-center shadow"
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Navigation buttons */}
            <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="btn-outline text-xs"
              >
                Back
              </button>

              <button
                type="button"
                onClick={handleProceedToAIReview}
                className="bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs px-6 py-2.5 rounded-lg shadow-sm transition-colors inline-flex items-center space-x-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-red-300" />
                <span>Run AI Analysis & Triage</span>
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 4: AI ANALYSIS & ROUTING CONFIRMATION                                */}
        {/* ========================================================================= */}
        {step === 4 && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6 animate-fade-in">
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
                    <h2 className="text-base font-bold text-[#0B1B3D]">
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

                {/* Intelligent Routing Verification (Problem Dept != Responsible Dept) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-lg border border-slate-200 bg-white">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Problem Location
                    </div>
                    <div className="font-bold text-[#0B1B3D] text-sm">
                      {selectedLocation?.name}
                    </div>
                    <div className="text-slate-500 text-[11px] mt-0.5">
                      {selectedLocation?.floorName}, IT Block ({selectedLocation?.locationType})
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 bg-white">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Responsible Resolution Team
                    </div>
                    <div className="font-bold text-[#A6192E] text-sm flex items-center">
                      <Wrench className="w-3.5 h-3.5 mr-1" />
                      {
                        INITIAL_RESPONSIBLE_TEAMS.find((t) => t.id === aiResult.recommendedTeamId)?.name
                      }
                    </div>
                    <div className="text-slate-500 text-[11px] mt-0.5">
                      Direct automated routing according to configured college rules
                    </div>
                  </div>
                </div>

                {/* Severity Review & Admin Override option */}
                <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-800">Assessed Urgency Level</div>
                      <div className="text-[11px] text-slate-500">
                        Suggested by AI analysis. You can adjust if immediate physical danger exists.
                      </div>
                    </div>
                    <SeverityBadge severity={overrideSeverity || aiResult.suggestedSeverity} />
                  </div>

                  {/* Severity Selector */}
                  <div className="grid grid-cols-4 gap-2 pt-1 text-xs">
                    {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as SeverityLevel[]).map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setOverrideSeverity(sev)}
                        className={`py-2 px-2 rounded border text-center font-bold transition-colors ${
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

                {/* Duplicate Detection Alert (if found) */}
                {aiResult.potentialDuplicates && aiResult.potentialDuplicates.length > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-900 flex items-start space-x-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Similar Active Report Detected: </span>
                      An issue with matching characteristics is already logged at this location (
                      {aiResult.potentialDuplicates.join(', ')}). Your report will be linked to prevent duplicate dispatch.
                    </div>
                  </div>
                )}

                {/* Non-Negotiable Business Rule Notice */}
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-start space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Reporter Verification Guarantee: </span>
                    When maintenance marks this issue resolved, you will receive a verification prompt. The ticket cannot be closed without your explicit confirmation.
                  </div>
                </div>

                {/* Navigation Buttons */}
                <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="btn-outline text-xs"
                  >
                    Edit Details
                  </button>

                  <button
                    type="button"
                    onClick={handleSubmitTicket}
                    className="bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs px-8 py-3 rounded-lg shadow-md transition-all inline-flex items-center space-x-2"
                  >
                    <span>SUBMIT OFFICIAL REPORT</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 5: TICKET CREATED & CONFIRMATION                                      */}
        {/* ========================================================================= */}
        {step === 5 && createdTicket && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-md p-8 text-center space-y-6 animate-fade-in max-w-xl mx-auto">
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
              <div className="flex justify-between border-b border-slate-200 pb-1.5">
                <span className="text-slate-500">Location:</span>
                <span className="font-bold text-slate-800">{createdTicket.locationName}</span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-1.5">
                <span className="text-slate-500">Category:</span>
                <span className="font-bold text-slate-800">{createdTicket.categoryName}</span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-1.5">
                <span className="text-slate-500">Assigned Team:</span>
                <span className="font-bold text-[#A6192E]">{createdTicket.responsibleTeamName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Severity:</span>
                <SeverityBadge severity={createdTicket.severity} size="sm" />
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-amber-50 p-3 rounded-lg border border-amber-200">
              <span className="font-bold text-amber-900">What happens next?</span>
              <p className="mt-1 text-[11px] text-amber-800">
                The {createdTicket.responsibleTeamName} has been alerted. Once repairs are completed, you will be asked to confirm that you are satisfied before this ticket is closed.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link
                href={`/tickets/${createdTicket.ticketId}`}
                className="flex-1 bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs py-3 rounded-lg transition-colors inline-flex items-center justify-center space-x-1.5"
              >
                <span>VIEW TICKET & TIMELINE</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setSelectedLocation(null);
                  setSelectedCategory(null);
                  setSelectedProblemType(null);
                  setCustomTitle('');
                  setDescription('');
                  setPhotoPreview(null);
                  setCreatedTicket(null);
                }}
                className="btn-outline text-xs"
              >
                Report Another Issue
              </button>
            </div>
          </div>
        )}

      </main>

      <Footer />
    </div>
  );
}
