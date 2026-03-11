import {
	Building2,
	Calendar,
	CheckCircle,
	Clock,
	DollarSign,
	MapPin,
	Star,
	User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getBidTotalAmount } from "@/lib/bid-utils";

const mockBids = [
	{
		id: 1,
		name: "Mike's Electrical Services",
		rating: 4.9,
		reviews: 47,
		amount: 12500,
		days: 5,
		message:
			"I can start immediately and have experience with similar residential projects.",
		status: "pending",
	},
	{
		id: 2,
		name: "Pro Sparks Electrical",
		rating: 4.7,
		reviews: 32,
		amount: 14200,
		days: 7,
		message:
			"Fully insured with 15+ years experience. Quality workmanship guaranteed.",
		status: "pending",
	},
	{
		id: 3,
		name: "Sydney Electrical Co",
		rating: 4.8,
		reviews: 89,
		amount: 11800,
		days: 6,
		message: "Competitive pricing with premium materials included.",
		status: "pending",
	},
];

export function BuilderDashboardPreview() {
	return (
		<div className="w-full overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
			{/* Header Bar */}
			<div className="flex items-center justify-between border-border border-b bg-muted/50 px-4 py-3 sm:px-6 sm:py-4">
				<div className="flex items-center gap-2 sm:gap-3">
					<div className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground sm:h-8 sm:w-8">
						<Building2 className="h-3.5 w-3.5 text-background sm:h-4 sm:w-4" />
					</div>
					<span className="font-semibold text-foreground text-sm sm:text-base">
						Builder Portal
					</span>
					<Badge variant="secondary" className="hidden text-xs sm:inline-flex">
						Preview
					</Badge>
				</div>
				<div className="flex items-center gap-2 text-muted-foreground text-xs sm:text-sm">
					<User className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
					<span className="xs:inline hidden">John Builder</span>
				</div>
			</div>

			<div className="p-4 sm:p-6">
				{/* Job Card */}
				<Card className="mb-4 border-border p-4 sm:mb-6 sm:p-5">
					<div className="mb-3 flex flex-col sm:mb-4 sm:flex-row sm:items-start sm:justify-between">
						<div>
							<div className="mb-2 flex flex-wrap items-center gap-2">
								<h3 className="font-bold text-base text-foreground sm:text-lg">
									Home Renovation Electrical
								</h3>
								<Badge className="border-emerald-500/20 bg-emerald-500/10 text-emerald-600 text-xs">
									Open
								</Badge>
							</div>
							<p className="line-clamp-2 text-muted-foreground text-xs sm:text-sm">
								Complete electrical upgrade for kitchen and bathroom renovation
								including new lighting, power points, and switchboard upgrade.
							</p>
						</div>
					</div>

					<div className="grid grid-cols-2 gap-2 text-xs sm:gap-4 sm:text-sm">
						<div className="flex items-center gap-1.5 text-muted-foreground sm:gap-2">
							<MapPin className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
							<span className="truncate">Mosman, NSW</span>
						</div>
						<div className="flex items-center gap-1.5 text-muted-foreground sm:gap-2">
							<Calendar className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
							<span>Start: Dec 15</span>
						</div>
					</div>
				</Card>

				{/* Bids Section */}
				<div className="mb-4">
					<div className="mb-3 flex items-center justify-between sm:mb-4">
						<h4 className="font-semibold text-foreground text-sm sm:text-base">
							Bids Received
						</h4>
						<Badge variant="outline" className="text-xs">
							{mockBids.length} bids
						</Badge>
					</div>

					<div className="space-y-3">
						{mockBids.map((bid, index) => (
							<Card
								key={bid.id}
								className={`border-border p-3 transition-all sm:p-4 ${index === 0 ? "bg-accent/5 ring-2 ring-accent/50" : ""}`}
							>
								<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
									<div className="min-w-0 flex-1">
										<div className="mb-1 flex flex-wrap items-center gap-1.5 sm:gap-2">
											<span className="truncate font-medium text-foreground text-sm sm:text-base">
												{bid.name}
											</span>
											<div className="flex items-center gap-1 text-amber-500">
												<Star className="h-3 w-3 fill-current" />
												<span className="text-xs">{bid.rating}</span>
											</div>
											<span className="text-muted-foreground text-xs">
												({bid.reviews})
											</span>
											{index === 0 && (
												<Badge className="border-accent/20 bg-accent/10 text-accent text-xs">
													Best Match
												</Badge>
											)}
										</div>
										<p className="mb-2 line-clamp-1 text-muted-foreground text-xs sm:text-sm">
											{bid.message}
										</p>
										<div className="flex items-center gap-3 text-xs sm:gap-4 sm:text-sm">
											<span className="font-semibold text-foreground">
												${getBidTotalAmount(bid).toLocaleString()}
											</span>
											<span className="flex items-center gap-1 text-muted-foreground">
												<Clock className="h-3 w-3" />
												{bid.days} days
											</span>
										</div>
									</div>
									<div className="flex gap-2 sm:ml-4">
										<Button
											size="sm"
											variant="outline"
											className="h-8 flex-1 text-xs sm:flex-none"
										>
											View
										</Button>
										<Button
											size="sm"
											className="h-8 flex-1 bg-emerald-600 text-white text-xs hover:bg-emerald-700 sm:flex-none"
										>
											<CheckCircle className="mr-1 h-3 w-3" />
											Accept
										</Button>
									</div>
								</div>
							</Card>
						))}
					</div>
				</div>
			</div>
		</div>
	);
}
