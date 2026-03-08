 import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
 import { Button } from "@/components/ui/button";
import { 
   FileText, Users, Wallet, FolderOpen, Calendar,
   MapPin, Gavel, Clock, Star, HardHat, Wrench,
   ChevronLeft, ChevronRight, Building2, Shield, AlertTriangle, GitBranch
} from "lucide-react";
import { 
  PostJobMockup, 
  ReviewBidsMockup, 
  MilestonePaymentsMockup, 
  DocumentsMockup, 
  CalendarMockup,
  DefectsMockup,
  VariationsMockup
} from "./mockups/BuilderMockups";
import {
  SiteVisitMockup,
  SubmitBidMockup,
  TimeLogMockup,
  MilestoneSubmitMockup,
  ReviewsMockup,
  SubVariationsMockup
} from "./mockups/SubcontractorMockups";

interface DemoStep {
  icon: React.ElementType;
  title: string;
  description: string;
  mockup: React.ComponentType<{ isExpanded?: boolean }>;
}

const builderSteps: DemoStep[] = [
  {
    icon: FileText,
    title: "Post a Job",
    description: "Create detailed project briefs with scope, timeline, budget, and trade requirements.",
    mockup: PostJobMockup,
  },
  {
    icon: Users,
    title: "Review & Accept Bids",
    description: "Compare quotes from vetted subcontractors, view profiles, ratings, and track records.",
    mockup: ReviewBidsMockup,
  },
  {
    icon: Wallet,
    title: "Pay on Approval",
    description: "Break projects into milestones. The builder pays when they approve each one — they're only charged when work is approved.",
    mockup: MilestonePaymentsMockup,
  },
  {
    icon: FolderOpen,
    title: "Document Management",
    description: "Manage invoices, consolidate for clients, and keep all project documents in one place.",
    mockup: DocumentsMockup,
  },
  {
    icon: AlertTriangle,
    title: "Defect & Snagging",
    description: "Drop pins on plans to log defects, assign to jobs, and track resolution with a full version history.",
    mockup: DefectsMockup,
  },
  {
    icon: GitBranch,
    title: "Variations & Audit Trail",
    description: "Manage scope changes with a complete audit trail. Approved variations auto-update milestones and contract value.",
    mockup: VariationsMockup,
  },
  {
    icon: Calendar,
    title: "Calendar & Site Diary",
    description: "Schedule events, track site visits, and share daily site diaries with your team.",
    mockup: CalendarMockup,
  },
];

const subcontractorSteps: DemoStep[] = [
  {
    icon: MapPin,
    title: "Request Site Visits",
    description: "Visit job sites before quoting to provide accurate estimates. No surprises.",
    mockup: SiteVisitMockup,
  },
  {
    icon: Gavel,
    title: "Submit Bids",
    description: "Browse relevant jobs in your area and trade. Submit competitive quotes with confidence.",
    mockup: SubmitBidMockup,
  },
  {
    icon: Clock,
    title: "Log Time & Milestones",
    description: "Track hours for day-rate jobs or submit milestone completion for fixed-price work.",
    mockup: TimeLogMockup,
  },
  {
    icon: Wallet,
    title: "Get Paid Instantly",
    description: "You're paid when the builder approves each milestone. No chasing invoices.",
    mockup: MilestoneSubmitMockup,
  },
  {
    icon: GitBranch,
    title: "Variations & Scope Changes",
    description: "Request scope or material changes with evidence. Approved variations auto-update your contract value.",
    mockup: SubVariationsMockup,
  },
  {
    icon: Star,
    title: "Build Your Reputation",
    description: "Collect reviews after each job. Top performers get priority access to the best projects.",
    mockup: ReviewsMockup,
  },
];

function DemoSection({ 
  steps, 
  userType
}: { 
  steps: DemoStep[]; 
  userType: 'builder' | 'subcontractor';
}) {
  const [activeStep, setActiveStep] = useState(0);

   const currentStep = steps[activeStep];
   const Mockup = currentStep.mockup;
   const Icon = currentStep.icon;

   const goToNext = () => {
     setActiveStep((prev) => Math.min(prev + 1, steps.length - 1));
  };

   const goToPrev = () => {
     setActiveStep((prev) => Math.max(prev - 1, 0));
  };

  return (
     <div className="space-y-4 sm:space-y-6">
       {/* Step indicators - wrap on mobile, scroll on very small */}
       <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 min-w-0">
         {steps.map((step, index) => (
          <button
            key={index}
             onClick={() => setActiveStep(index)}
             className={`flex items-center gap-1.5 sm:gap-2 px-2 py-1.5 sm:px-3 sm:py-2 rounded-lg transition-all duration-300 text-left ${
              index === activeStep 
                 ? 'bg-accent text-accent-foreground shadow-md' 
                 : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
           >
             <span className="text-xs font-semibold tabular-nums">{index + 1}</span>
             <span className="text-xs font-medium hidden sm:inline">{step.title}</span>
           </button>
        ))}
      </div>

       {/* Main preview area */}
       <div className="bg-card rounded-xl sm:rounded-2xl border border-border shadow-lg overflow-hidden min-w-0">
         {/* Header with step info */}
         <div className="bg-linear-to-r from-muted/50 to-muted/30 px-4 py-3 sm:px-6 sm:py-4 border-b border-border">
           <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
             <div className="flex items-center gap-3 sm:gap-4 min-w-0">
               <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-accent flex items-center justify-center shrink-0">
                 <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-accent-foreground" />
               </div>
               <div className="min-w-0">
                 <div className="flex items-center gap-2 mb-0.5">
                   <span className="text-xs font-semibold px-2 py-0.5 rounded bg-accent/20 text-accent whitespace-nowrap">
                     Step {activeStep + 1} of {steps.length}
                   </span>
                 </div>
                 <h3 className="text-lg sm:text-xl font-bold text-foreground truncate">{currentStep.title}</h3>
               </div>
             </div>
             <p className="text-sm text-muted-foreground max-w-md hidden md:block">
               {currentStep.description}
             </p>
          </div>
           <p className="text-sm text-muted-foreground mt-1 sm:mt-2 md:hidden">
             {currentStep.description}
           </p>
         </div>

         {/* Full-size mockup */}
         <div className="p-3 sm:p-6 bg-linear-to-br from-background to-muted/20 min-w-0 overflow-hidden">
           <div className="max-w-4xl mx-auto min-w-0">
             <Mockup isExpanded={true} />
           </div>
         </div>

         {/* Navigation footer */}
         <div className="px-3 py-3 sm:px-6 sm:py-4 border-t border-border bg-muted/30 flex items-center justify-between gap-2 min-w-0">
           <Button
             variant="outline"
             size="sm"
             onClick={goToPrev}
             disabled={activeStep === 0}
             className="gap-1 sm:gap-2 shrink-0 h-9 sm:h-10"
           >
             <ChevronLeft className="w-4 h-4" />
             <span className="hidden sm:inline">Previous</span>
           </Button>

           <div className="flex items-center gap-1 sm:gap-2 shrink-0 overflow-x-auto justify-center max-w-[50vw]">
             {steps.map((_, index) => (
               <button
                 key={index}
                 onClick={() => setActiveStep(index)}
                 className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 transition-all duration-300 ${
                   index === activeStep 
                     ? 'bg-accent scale-125' 
                     : 'bg-muted-foreground/30 hover:bg-muted-foreground/50'
                 }`}
                 aria-label={`Go to step ${index + 1}`}
               />
             ))}
           </div>

           <Button
             onClick={goToNext}
             disabled={activeStep === steps.length - 1}
             size="sm"
             className="gap-1 sm:gap-2 shrink-0 bg-accent hover:bg-accent/90 text-accent-foreground h-9 sm:h-10"
           >
             <span className="hidden sm:inline">Next</span>
             <ChevronRight className="w-4 h-4" />
           </Button>
         </div>
       </div>
    </div>
  );
}

export function KeyFeaturesDemo() {
  return (
    <section className="py-10 sm:py-16 md:py-24 bg-muted/30">
      <div className="container mx-auto px-3 sm:px-4">
        <div className="max-w-6xl mx-auto min-w-0">
          {/* Header */}
          <div className="text-center mb-8 sm:mb-10 md:mb-12">
            <span className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs sm:text-sm font-medium mb-3 sm:mb-4">
              Platform Walkthrough
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-3 sm:mb-4 px-1">
              Key Features in Action
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base md:text-lg max-w-2xl mx-auto px-1">
              See how BuildMatch streamlines the entire workflow — from job posting to payment.
            </p>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="builder" className="w-full min-w-0">
            <TabsList className="grid w-full grid-cols-2 mb-6 sm:mb-8 h-12 sm:h-16 p-1.5 bg-muted items-stretch min-w-0">
              <TabsTrigger 
                value="builder" 
                className="h-full min-h-0 flex items-center justify-center gap-2 text-sm sm:text-base font-medium data-[state=active]:bg-accent data-[state=active]:text-accent-foreground data-[state=active]:shadow-sm"
              >
                <HardHat className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>For Builders</span>
              </TabsTrigger>
              <TabsTrigger 
                value="subcontractor" 
                className="h-full min-h-0 flex items-center justify-center gap-2 text-sm sm:text-base font-medium data-[state=active]:bg-accent data-[state=active]:text-accent-foreground data-[state=active]:shadow-sm"
              >
                <Wrench className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>For Subcontractors</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="builder" className="animate-fade-in mt-0">
              <DemoSection steps={builderSteps} userType="builder" />
              {/* Multi-site callout */}
              <div className="mt-4 sm:mt-6 rounded-xl sm:rounded-2xl border border-border bg-muted/30 p-4 sm:p-5 md:p-6 min-w-0">
                <div className="flex flex-col sm:flex-row items-start gap-3 sm:gap-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-foreground font-semibold text-sm sm:text-base mb-1">
                      Running a building company with multiple sites?
                    </p>
                    <p className="text-muted-foreground text-sm wrap-break-word">
                      Keep each site organised under its own project hub (plans, schedules, photos, access notes), delegate Site Managers per project, and post multiple jobs faster using the saved site details.
                    </p>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="subcontractor" className="animate-fade-in mt-0">
              {/* Payment Policy Callout */}
              <div className="mb-4 sm:mb-6 rounded-xl sm:rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 sm:p-5 md:p-6 min-w-0">
                <div className="flex flex-col sm:flex-row items-start gap-3 sm:gap-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-foreground font-semibold text-sm sm:text-base mb-1">
                      Builders are incentivised to pay on time
                    </p>
                    <p className="text-muted-foreground text-sm wrap-break-word">
                      Builders must approve & pay within 7 days for a 5★ rating. 7–14 days = 4★ + blocked from posting tenders. 14–30 days = 3★. 30+ days = strike recorded. Avg 4★+ earns the "Pays on Time" badge.
                    </p>
                  </div>
                </div>
              </div>
              <DemoSection steps={subcontractorSteps} userType="subcontractor" />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </section>
  );
}
