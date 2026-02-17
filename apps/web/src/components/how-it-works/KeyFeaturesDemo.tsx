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
    title: "Milestone Payments",
    description: "Break projects into milestones. Payment is secured upfront, released when work is approved.",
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
    description: "Payment is released immediately when work is approved. No chasing invoices.",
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
     <div className="space-y-6">
       {/* Step indicators */}
       <div className="flex items-center justify-center gap-3">
         {steps.map((step, index) => (
          <button
            key={index}
             onClick={() => setActiveStep(index)}
             className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-300 ${
              index === activeStep 
                 ? 'bg-accent text-accent-foreground shadow-md' 
                 : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
           >
             <span className="text-xs font-semibold">{index + 1}</span>
             <span className="text-xs font-medium hidden sm:inline">{step.title}</span>
           </button>
        ))}
      </div>

       {/* Main preview area */}
       <div className="bg-card rounded-2xl border border-border shadow-lg overflow-hidden">
         {/* Header with step info */}
         <div className="bg-gradient-to-r from-muted/50 to-muted/30 px-6 py-4 border-b border-border">
           <div className="flex items-center justify-between">
             <div className="flex items-center gap-4">
               <div className="w-12 h-12 rounded-xl bg-accent flex items-center justify-center">
                 <Icon className="w-6 h-6 text-accent-foreground" />
               </div>
               <div>
                 <div className="flex items-center gap-2 mb-1">
                   <span className="text-xs font-semibold px-2 py-0.5 rounded bg-accent/20 text-accent">
                     Step {activeStep + 1} of {steps.length}
                   </span>
                 </div>
                 <h3 className="text-xl font-bold text-foreground">{currentStep.title}</h3>
               </div>
             </div>
             <p className="text-sm text-muted-foreground max-w-md hidden md:block">
               {currentStep.description}
             </p>
          </div>
           <p className="text-sm text-muted-foreground mt-2 md:hidden">
             {currentStep.description}
           </p>
         </div>
 
         {/* Full-size mockup */}
         <div className="p-6 bg-gradient-to-br from-background to-muted/20">
           <div className="max-w-4xl mx-auto">
             <Mockup isExpanded={true} />
          </div>
         </div>
 
         {/* Navigation footer */}
         <div className="px-6 py-4 border-t border-border bg-muted/30 flex items-center justify-between">
           <Button
             variant="outline"
             onClick={goToPrev}
             disabled={activeStep === 0}
             className="gap-2"
           >
             <ChevronLeft className="w-4 h-4" />
             Previous
           </Button>
 
           <div className="flex items-center gap-2">
             {steps.map((_, index) => (
               <button
                 key={index}
                 onClick={() => setActiveStep(index)}
                 className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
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
             className="gap-2 bg-accent hover:bg-accent/90 text-accent-foreground"
           >
             Next
             <ChevronRight className="w-4 h-4" />
           </Button>
         </div>
       </div>
    </div>
  );
}

export function KeyFeaturesDemo() {
  return (
    <section className="py-16 sm:py-24 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="text-center mb-10 sm:mb-12">
            <span className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs sm:text-sm font-medium mb-4">
              Platform Walkthrough
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-4">
              Key Features in Action
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base md:text-lg max-w-2xl mx-auto">
              See how BuildMatch streamlines the entire workflow — from job posting to payment.
            </p>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="builder" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-8 h-16! sm:h-16 p-1.5 bg-muted items-stretch">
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
              <div className="mt-6 rounded-2xl border border-border bg-muted/30 p-5 sm:p-6">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Building2 className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-foreground font-semibold text-sm sm:text-base mb-1">
                      Running a building company with multiple sites?
                    </p>
                    <p className="text-muted-foreground text-sm">
                      Keep each site organised under its own project hub (plans, schedules, photos, access notes), delegate Site Managers per project, and post multiple jobs faster using the saved site details.
                    </p>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="subcontractor" className="animate-fade-in mt-0">
              {/* Payment Policy Callout */}
              <div className="mb-6 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 sm:p-6">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                    <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-foreground font-semibold text-sm sm:text-base mb-1">
                      Builders are incentivised to pay on time
                    </p>
                    <p className="text-muted-foreground text-sm">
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
