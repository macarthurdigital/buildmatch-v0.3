import {
	AlertTriangle,
	Building2,
	Calendar,
	ChevronLeft,
	ChevronRight,
	Clock,
	FileText,
	FolderOpen,
	Gavel,
	GitBranch,
	HardHat,
	MapPin,
	Shield,
	Star,
	Users,
	Wallet,
	Wrench,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	CalendarMockup,
	DefectsMockup,
	DocumentsMockup,
	MilestonePaymentsMockup,
	PostJobMockup,
	ReviewBidsMockup,
	VariationsMockup,
} from "./mockups/BuilderMockups";
import {
	MilestoneSubmitMockup,
	ReviewsMockup,
	SiteVisitMockup,
	SubmitBidMockup,
	SubVariationsMockup,
	TimeLogMockup,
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
		description:
			"Create detailed project briefs with scope, timeline, budget, and trade requirements.",
		mockup: PostJobMockup,
	},
	{
		icon: Users,
		title: "Review & Accept Bids",
		description:
			"Compare quotes from vetted subcontractors, view profiles, ratings, and track records.",
		mockup: ReviewBidsMockup,
	},
	{
		icon: Wallet,
		title: "Milestone Payments",
		description:
			"Break projects into milestones. Payment is secured upfront, released when work is approved.",
		mockup: MilestonePaymentsMockup,
	},
	{
		icon: FolderOpen,
		title: "Document Management",
		description:
			"Manage invoices, consolidate for clients, and keep all project documents in one place.",
		mockup: DocumentsMockup,
	},
	{
		icon: AlertTriangle,
		title: "Defect & Snagging",
		description:
			"Drop pins on plans to log defects, assign to jobs, and track resolution with a full version history.",
		mockup: DefectsMockup,
	},
	{
		icon: GitBranch,
		title: "Variations & Audit Trail",
		description:
			"Manage scope changes with a complete audit trail. Approved variations auto-update milestones and contract value.",
		mockup: VariationsMockup,
	},
	{
		icon: Calendar,
		title: "Calendar & Site Diary",
		description:
			"Schedule events, track site visits, and share daily site diaries with your team.",
		mockup: CalendarMockup,
	},
];

const subcontractorSteps: DemoStep[] = [
	{
		icon: MapPin,
		title: "Request Site Visits",
		description:
			"Visit job sites before quoting to provide accurate estimates. No surprises.",
		mockup: SiteVisitMockup,
	},
	{
		icon: Gavel,
		title: "Submit Bids",
		description:
			"Browse relevant jobs in your area and trade. Submit competitive quotes with confidence.",
		mockup: SubmitBidMockup,
	},
	{
		icon: Clock,
		title: "Log Time & Milestones",
		description:
			"Track hours for day-rate jobs or submit milestone completion for fixed-price work.",
		mockup: TimeLogMockup,
	},
	{
		icon: Wallet,
		title: "Get Paid Instantly",
		description:
			"Payment is released immediately when work is approved. No chasing invoices.",
		mockup: MilestoneSubmitMockup,
	},
	{
		icon: GitBranch,
		title: "Variations & Scope Changes",
		description:
			"Request scope or material changes with evidence. Approved variations auto-update your contract value.",
		mockup: SubVariationsMockup,
	},
	{
		icon: Star,
		title: "Build Your Reputation",
		description:
			"Collect reviews after each job. Top performers get priority access to the best projects.",
		mockup: ReviewsMockup,
	},
];

function DemoSection({
	steps,
	userType,
}: {
	steps: DemoStep[];
	userType: "builder" | "subcontractor";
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
						className={`flex items-center gap-2 rounded-lg px-3 py-2 transition-all duration-300 ${
							index === activeStep
								? "bg-accent text-accent-foreground shadow-md"
								: "bg-muted text-muted-foreground hover:bg-muted/80"
						}`}
					>
						<span className="font-semibold text-xs">{index + 1}</span>
						<span className="hidden font-medium text-xs sm:inline">
							{step.title}
						</span>
					</button>
				))}
			</div>

			{/* Main preview area */}
			<div className="overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
				{/* Header with step info */}
				<div className="border-border border-b bg-gradient-to-r from-muted/50 to-muted/30 px-6 py-4">
					<div className="flex items-center justify-between">
						<div className="flex items-center gap-4">
							<div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent">
								<Icon className="h-6 w-6 text-accent-foreground" />
							</div>
							<div>
								<div className="mb-1 flex items-center gap-2">
									<span className="rounded bg-accent/20 px-2 py-0.5 font-semibold text-accent text-xs">
										Step {activeStep + 1} of {steps.length}
									</span>
								</div>
								<h3 className="font-bold text-foreground text-xl">
									{currentStep.title}
								</h3>
							</div>
						</div>
						<p className="hidden max-w-md text-muted-foreground text-sm md:block">
							{currentStep.description}
						</p>
					</div>
					<p className="mt-2 text-muted-foreground text-sm md:hidden">
						{currentStep.description}
					</p>
				</div>

				{/* Full-size mockup */}
				<div className="bg-gradient-to-br from-background to-muted/20 p-6">
					<div className="mx-auto max-w-4xl">
						<Mockup isExpanded={true} />
					</div>
				</div>

				{/* Navigation footer */}
				<div className="flex items-center justify-between border-border border-t bg-muted/30 px-6 py-4">
					<Button
						variant="outline"
						onClick={goToPrev}
						disabled={activeStep === 0}
						className="gap-2"
					>
						<ChevronLeft className="h-4 w-4" />
						Previous
					</Button>

					<div className="flex items-center gap-2">
						{steps.map((_, index) => (
							<button
								key={index}
								onClick={() => setActiveStep(index)}
								className={`h-2.5 w-2.5 rounded-full transition-all duration-300 ${
									index === activeStep
										? "scale-125 bg-accent"
										: "bg-muted-foreground/30 hover:bg-muted-foreground/50"
								}`}
								aria-label={`Go to step ${index + 1}`}
							/>
						))}
					</div>

					<Button
						onClick={goToNext}
						disabled={activeStep === steps.length - 1}
						className="gap-2 bg-accent text-accent-foreground hover:bg-accent/90"
					>
						Next
						<ChevronRight className="h-4 w-4" />
					</Button>
				</div>
			</div>
		</div>
	);
}

export function KeyFeaturesDemo() {
	return (
		<section className="bg-muted/30 py-16 sm:py-24">
			<div className="container mx-auto px-4">
				<div className="mx-auto max-w-6xl">
					{/* Header */}
					<div className="mb-10 text-center sm:mb-12">
						<span className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 font-medium text-primary text-xs sm:px-4 sm:py-2 sm:text-sm">
							Platform Walkthrough
						</span>
						<h2 className="mb-4 font-bold text-2xl text-foreground sm:text-3xl md:text-4xl">
							Key Features in Action
						</h2>
						<p className="mx-auto max-w-2xl text-muted-foreground text-sm sm:text-base md:text-lg">
							See how BuildMatch streamlines the entire workflow — from job
							posting to payment.
						</p>
					</div>

					{/* Tabs */}
					<Tabs defaultValue="builder" className="w-full">
						<TabsList className="mb-8 grid h-auto w-full grid-cols-2 bg-muted p-1.5">
							<TabsTrigger
								value="builder"
								className="flex items-center gap-2 py-3 font-medium text-sm data-[state=active]:bg-accent data-[state=active]:text-accent-foreground data-[state=active]:shadow-sm sm:py-4 sm:text-base"
							>
								<HardHat className="h-4 w-4 sm:h-5 sm:w-5" />
								<span>For Builders</span>
							</TabsTrigger>
							<TabsTrigger
								value="subcontractor"
								className="flex items-center gap-2 py-3 font-medium text-sm data-[state=active]:bg-accent data-[state=active]:text-accent-foreground data-[state=active]:shadow-sm sm:py-4 sm:text-base"
							>
								<Wrench className="h-4 w-4 sm:h-5 sm:w-5" />
								<span>For Subcontractors</span>
							</TabsTrigger>
						</TabsList>

						<TabsContent value="builder" className="mt-0 animate-fade-in">
							<DemoSection steps={builderSteps} userType="builder" />
							{/* Multi-site callout */}
							<div className="mt-6 rounded-2xl border border-border bg-muted/30 p-5 sm:p-6">
								<div className="flex items-start gap-4">
									<div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10 sm:h-12 sm:w-12">
										<Building2 className="h-5 w-5 text-primary sm:h-6 sm:w-6" />
									</div>
									<div>
										<p className="mb-1 font-semibold text-foreground text-sm sm:text-base">
											Running a building company with multiple sites?
										</p>
										<p className="text-muted-foreground text-sm">
											Keep each site organised under its own project hub (plans,
											schedules, photos, access notes), delegate Site Managers
											per project, and post multiple jobs faster using the saved
											site details.
										</p>
									</div>
								</div>
							</div>
						</TabsContent>

						<TabsContent value="subcontractor" className="mt-0 animate-fade-in">
							{/* Payment Policy Callout */}
							<div className="mb-6 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 sm:p-6">
								<div className="flex items-start gap-4">
									<div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 sm:h-12 sm:w-12">
										<Shield className="h-5 w-5 text-emerald-600 sm:h-6 sm:w-6 dark:text-emerald-400" />
									</div>
									<div>
										<p className="mb-1 font-semibold text-foreground text-sm sm:text-base">
											Builders are incentivised to pay on time
										</p>
										<p className="text-muted-foreground text-sm">
											Builders must approve & pay within 7 days for a 5★ rating.
											7–14 days = 4★ + blocked from posting tenders. 14–30 days
											= 3★. 30+ days = strike recorded. Avg 4★+ earns the "Pays
											on Time" badge.
										</p>
									</div>
								</div>
							</div>
							<DemoSection
								steps={subcontractorSteps}
								userType="subcontractor"
							/>
						</TabsContent>
					</Tabs>
				</div>
			</div>
		</section>
	);
}
