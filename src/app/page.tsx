// ==============================================================================
// CAMPUSFIX AI — MAMCET IT DEPARTMENT OFFICIAL PUBLIC HOMEPAGE
// ==============================================================================

import { IntroAnimation } from '@/components/common/IntroAnimation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { HeroSection } from '@/components/home/HeroSection';
import { DepartmentSection } from '@/components/home/DepartmentSection';
import { FacilitiesSection } from '@/components/home/FacilitiesSection';
import { HowItWorksSection } from '@/components/home/HowItWorksSection';
import { PoweredByCampusFix } from '@/components/home/PoweredByCampusFix';
import { ReportCtaBanner } from '@/components/home/ReportCtaBanner';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      {/* Subtle 1.8s Intro Animation (Logo -> MAMCET -> Dept of IT -> Homepage) */}
      <IntroAnimation />

      {/* Institutional Header */}
      <Header />

      {/* Main Content */}
      <main className="flex-1">
        <HeroSection />
        <DepartmentSection />
        <FacilitiesSection />
        <HowItWorksSection />
        <PoweredByCampusFix />
        <ReportCtaBanner />
      </main>

      {/* Institutional Footer */}
      <Footer />
    </div>
  );
}
