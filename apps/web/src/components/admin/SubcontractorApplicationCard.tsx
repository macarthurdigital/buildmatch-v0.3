import { format } from "date-fns";
import { CheckCircle, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { SubcontractorApplicationData } from "@/app/(admin)/admin/types";

interface SubcontractorApplicationCardProps {
	app: SubcontractorApplicationData;
	isRejecting: boolean;
	rejectionReason: string;
	onRejectionReasonChange: (value: string) => void;
	onApprove: () => void;
	onReject: () => void;
	onConfirmReject: () => void;
	onCancelReject: () => void;
}

export function SubcontractorApplicationCard({
	app,
	isRejecting,
	rejectionReason,
	onRejectionReasonChange,
	onApprove,
	onReject,
	onConfirmReject,
	onCancelReject,
}: SubcontractorApplicationCardProps) {
	return (
		<Card
			className={
				app.application_status === "pending" ? "border-primary/50" : ""
			}
		>
			<CardContent className="pt-4">
				<div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
					<div className="flex-1 space-y-3">
						<div className="flex items-center gap-3">
							<h3 className="font-semibold text-lg">{app.full_name}</h3>
							<Badge
								variant={
									app.application_status === "pending"
										? "secondary"
										: app.application_status === "approved"
											? "default"
											: "destructive"
								}
							>
								{app.application_status}
							</Badge>
						</div>

						<div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
							<div className="min-w-0">
								<span className="text-muted-foreground">Email:</span>
								<p className="truncate font-medium">{app.email}</p>
							</div>
							<div className="min-w-0">
								<span className="text-muted-foreground">Phone:</span>
								<p className="truncate font-medium">{app.phone || "-"}</p>
							</div>
							<div className="min-w-0">
								<span className="text-muted-foreground">Company:</span>
								<p className="truncate font-medium">
									{app.company_name || "-"}
								</p>
							</div>
							<div className="min-w-0">
								<span className="text-muted-foreground">ABN:</span>
								<p className="truncate font-medium">{app.abn || "-"}</p>
							</div>
							<div className="min-w-0">
								<span className="text-muted-foreground">License Number:</span>
								<p className="truncate font-medium">
									{app.license_number || "-"}
								</p>
							</div>
							<div className="min-w-0">
								<span className="text-muted-foreground">
									Years Experience:
								</span>
								<p className="truncate font-medium">
									{app.years_experience ?? "-"}
								</p>
							</div>
							<div className="min-w-0 sm:col-span-2">
								<span className="text-muted-foreground">
									Business Address:
								</span>
								<p className="break-words font-medium">
									{app.business_address || "-"}
								</p>
							</div>
							<div className="min-w-0">
								<span className="text-muted-foreground">Website:</span>
								<p className="truncate font-medium">
									{app.website ? (
										<a
											href={app.website}
											target="_blank"
											rel="noopener noreferrer"
											className="truncate text-primary hover:underline"
										>
											{app.website}
										</a>
									) : (
										"-"
									)}
								</p>
							</div>
							<div className="min-w-0">
								<span className="text-muted-foreground">
									Insurance Provider:
								</span>
								<p className="truncate font-medium">
									{app.insurance_provider || "-"}
								</p>
							</div>
							<div className="min-w-0">
								<span className="text-muted-foreground">
									Insurance Expiry:
								</span>
								<p className="truncate font-medium">
									{app.insurance_expiry
										? format(new Date(app.insurance_expiry), "dd MMM yyyy")
										: "-"}
								</p>
							</div>
							<div className="min-w-0">
								<span className="text-muted-foreground">Applied:</span>
								<p className="truncate font-medium">
									{format(new Date(app.created_at), "dd MMM yyyy")}
								</p>
							</div>
						</div>

						<div>
							<span className="text-muted-foreground text-sm">Trades:</span>
							<div className="mt-1 flex flex-wrap gap-1">
								{app.trades.map((trade) => (
									<Badge
										key={trade}
										variant="outline"
										className="text-xs capitalize"
									>
										{trade.replace("_", " ")}
									</Badge>
								))}
							</div>
						</div>

						{app.service_areas.length > 0 && (
							<div>
								<span className="text-muted-foreground text-sm">
									Service Areas:
								</span>
								<div className="mt-1 flex flex-wrap gap-1">
									{app.service_areas.map((area) => (
										<Badge
											key={area}
											variant="secondary"
											className="text-xs"
										>
											{area}
										</Badge>
									))}
								</div>
							</div>
						)}

						{app.bio && (
							<div>
								<span className="text-muted-foreground text-sm">Bio:</span>
								<p className="mt-1 text-sm">{app.bio}</p>
							</div>
						)}
					</div>

					{app.application_status === "pending" && (
						<div className="flex w-full flex-col gap-2 lg:w-auto lg:min-w-[200px]">
							{isRejecting ? (
								<>
									<Textarea
										placeholder="Reason for rejection..."
										value={rejectionReason}
										onChange={(e) => onRejectionReasonChange(e.target.value)}
										className="text-sm"
										rows={3}
									/>
									<div className="flex flex-col gap-2 sm:flex-row">
										<Button
											size="sm"
											variant="destructive"
											className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
											onClick={onConfirmReject}
										>
											Confirm Reject
										</Button>
										<Button
											size="sm"
											variant="ghost"
											className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
											onClick={onCancelReject}
										>
											Cancel
										</Button>
									</div>
								</>
							) : (
								<>
									<Button
										size="sm"
										variant="default"
										className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
										onClick={onApprove}
									>
										<CheckCircle className="mr-1 h-4 w-4 shrink-0" />
										Approve
									</Button>
									<Button
										size="sm"
										variant="outline"
										className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
										onClick={onReject}
									>
										<XCircle className="mr-1 h-4 w-4 shrink-0" />
										Reject
									</Button>
								</>
							)}
						</div>
					)}
				</div>
			</CardContent>
		</Card>
	);
}
