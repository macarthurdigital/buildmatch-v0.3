import {
	Calendar,
	FileText,
	FolderOpen,
	HardHat,
	Receipt,
	Shield,
	Users,
} from "lucide-react";

const forBuilders = [
	{
		icon: FileText,
		text: "Post a job in minutes, receive quotes from vetted trades, and compare by price, rating, and track record — all in one place.",
	},
	{
		icon: Receipt,
		text: "Consolidate subcontractor invoices into branded client invoices with custom margins and GST — download or send as PDF bundles.",
	},
	{
		icon: Calendar,
		text: "Built-in calendar with site diary — log weather, attendance, and daily progress. Share entries with your team instantly.",
	},
	{
		icon: FolderOpen,
		text: "Upload plans and schedules with built-in version control — new revisions automatically supersede old ones across every linked job and notify your subbies instantly.",
	},
	{
		icon: Users,
		text: "Save your best trades to a preferred contacts list, get smart recommendations, and message your network in real time.",
	},
];

const forSubbies = [
	{
		icon: Receipt,
		text: "Get paid on time, every time — payments are secured the moment your quote is accepted.",
	},
	{
		icon: FileText,
		text: "Submit detailed quotes — fixed price or hourly, with milestones, inclusions, and exclusions. Log hours and track approvals from your phone.",
	},
	{
		icon: Calendar,
		text: "Manage your schedule, upcoming jobs, site visits, and deadlines — all in one shared calendar.",
	},
	{
		icon: HardHat,
		text: "Build a reputation that opens doors. Top performers rise to the top — we protect the network.",
	},
	{
		icon: Shield,
		text: "Built by tradies who've lived it. This is our network too, and we're selective about who joins.",
	},
];

export function Problems() {
	return (
		<section className="bg-background py-16 sm:py-24">
			<div className="container mx-auto px-4">
				<div className="grid gap-8 sm:gap-12 lg:grid-cols-2 lg:gap-16">
					{/* For Builders */}
					<div className="rounded-2xl border border-border bg-muted/50 p-6 sm:rounded-3xl sm:p-8 lg:p-10">
						<div className="mb-4 flex flex-wrap items-center gap-2 sm:mb-6 sm:gap-3">
							<span className="inline-block rounded-full bg-foreground px-3 py-1 font-semibold text-background text-xs uppercase tracking-wider">
								For Builders
							</span>
							<span className="inline-block rounded-full bg-accent px-3 py-1 font-semibold text-accent-foreground text-xs uppercase tracking-wider">
								Vetted & Referred
							</span>
						</div>
						<h2 className="mb-6 font-bold text-foreground text-xl sm:mb-8 sm:text-2xl md:text-3xl">
							No more chasing. No more uncertainty.
							<br />
							<span className="font-normal text-muted-foreground">
								Just reliable trades, on demand.
							</span>
						</h2>

						<ul className="space-y-3 sm:space-y-4">
							{forBuilders.map((item, index) => (
								<li key={index} className="flex items-start gap-3 sm:gap-4">
									<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-foreground/5 sm:h-10 sm:w-10">
										<item.icon className="h-4 w-4 text-foreground sm:h-5 sm:w-5" />
									</div>
									<span className="pt-1.5 text-foreground/80 text-sm leading-relaxed sm:pt-2 sm:text-base">
										{item.text}
									</span>
								</li>
							))}
						</ul>
					</div>

					{/* For Subcontractors */}
					<div className="rounded-2xl bg-foreground p-6 text-background sm:rounded-3xl sm:p-8 lg:p-10">
						<div className="mb-4 flex flex-wrap items-center gap-2 sm:mb-6 sm:gap-3">
							<span className="inline-block rounded-full bg-background px-3 py-1 font-semibold text-foreground text-xs uppercase tracking-wider">
								For Subcontractors
							</span>
							<span className="inline-block rounded-full bg-accent px-3 py-1 font-semibold text-accent-foreground text-xs uppercase tracking-wider">
								Vetted & Referred
							</span>
						</div>
						<h2 className="mb-6 font-bold text-xl sm:mb-8 sm:text-2xl md:text-3xl">
							Apply to join the inner circle.
							<br />
							<span className="font-normal opacity-60">
								Where elite tradies belong.
							</span>
						</h2>

						<ul className="space-y-3 sm:space-y-4">
							{forSubbies.map((item, index) => (
								<li key={index} className="flex items-start gap-3 sm:gap-4">
									<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background/10 sm:h-10 sm:w-10">
										<item.icon className="h-4 w-4 text-background sm:h-5 sm:w-5" />
									</div>
									<span className="pt-1.5 text-sm leading-relaxed opacity-80 sm:pt-2 sm:text-base">
										{item.text}
									</span>
								</li>
							))}
						</ul>
					</div>
				</div>
			</div>
		</section>
	);
}
