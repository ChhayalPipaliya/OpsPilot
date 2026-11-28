import React from "react";
import { HeroSection } from "./components/HeroSection";
import { SyncOperationsSection } from "./components/ProblemSolutionSection";
import { IndustriesSection } from "./components/IndustriesSection";
import { HowItWorksSection } from "./components/HowItWorksSection";
import { DualPanelSection } from "./components/DualPanelSection";
import { ProductExperienceSection } from "./components/ProductExperienceSection";
import { CtaSection } from "./components/CtaSection";

export const LandingPage = () => {
    return (
        <div className="relative bg-[#FBFAF8] font-sans text-slate-800 antialiased selection:bg-[#1D68FE] selection:text-white">
            <HeroSection />
            <SyncOperationsSection />
            <IndustriesSection />
            <HowItWorksSection />
            <DualPanelSection />
            <ProductExperienceSection />
            <CtaSection />
        </div>
    );
};

export default LandingPage;