import { Calendar, CreditCard, MapPin, Shield } from "lucide-react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import type { Job } from "@/lib/types";

interface JobOverviewCardProps {
	job: Job;
}

export function JobOverviewCard({ job }: JobOverviewCardProps) {
	return (
		<Card className="min-w-0">
			<CardHeader>
				<div className="flex items-start justify-between">
					<div>
						<CardTitle className="text-2xl">{job.title}</CardTitle>
						<CardDescription className="mt-2 flex items-center gap-2">
							<Badge variant="secondary">
								{TRADE_TYPE_LABELS[job.trade_type]}
							</Badge>
							<Badge
								variant={
									job.status === "open"
										? "default"
										: job.status === "in_progress"
											? "secondary"
											: "outline"
								}
							>
								{job.status.charAt(0).toUpperCase() +
									job.status.slice(1).replace("_", " ")}
							</Badge>
						</CardDescription>
					</div>
				</div>
			</CardHeader>
			<CardContent className="min-w-0 space-y-6">
				<div className="min-w-0">
					<h3 className="mb-2 font-semibold">Description</h3>
					<p className="break-words text-muted-foreground">
						{job.description}
					</p>
				</div>

				<div className="grid gap-4 sm:grid-cols-2">
					<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
						<MapPin className="h-5 w-5 text-primary" />
						<div>
							<p className="text-muted-foreground text-sm">Location</p>
							<p className="font-medium">
								{job.suburb ? `${job.suburb}, ` : ""}
								{job.state || job.location}
							</p>
						</div>
					</div>

					{job.start_date && (
						<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
							<Calendar className="h-5 w-5 text-primary" />
							<div>
								<p className="text-muted-foreground text-sm">Start Date</p>
								<p className="font-medium">
									{format(new Date(job.start_date), "dd MMM yyyy")}
								</p>
							</div>
						</div>
					)}

					{job.insurance_required && (
						<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
							<Shield className="h-5 w-5 text-primary" />
							<div>
								<p className="text-muted-foreground text-sm">Insurance</p>
								<p className="font-medium">Required</p>
							</div>
						</div>
					)}

					<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
						<CreditCard className="h-5 w-5 text-primary" />
						<div>
							<p className="text-muted-foreground text-sm">Payment terms</p>
							<p className="font-medium">
								{job.payment_terms_days != null
									? `${job.payment_terms_days} days`
									: "7 days"}
							</p>
						</div>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
