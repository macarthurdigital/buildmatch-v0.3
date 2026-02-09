import { Building2, HardHat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
	AdminStats,
	BuilderApplicationData,
	SubcontractorApplicationData,
} from "@/app/(admin)/admin/types";
import { BuilderApplicationCard } from "./BuilderApplicationCard";
import { SubcontractorApplicationCard } from "./SubcontractorApplicationCard";

interface AdminApplicationsTabProps {
	builderApplications: BuilderApplicationData[];
	subcontractorApplications: SubcontractorApplicationData[];
	stats: AdminStats;
	rejectingId: string | null;
	rejectingType: "builder" | "subcontractor" | null;
	rejectionReason: string;
	setRejectionReason: (value: string) => void;
	setRejectingId: (id: string | null) => void;
	setRejectingType: (type: "builder" | "subcontractor" | null) => void;
	onApproveBuilder: (app: BuilderApplicationData) => void;
	onRejectBuilder: (app: BuilderApplicationData) => void;
	onApproveSubcontractor: (app: SubcontractorApplicationData) => void;
	onRejectSubcontractor: (app: SubcontractorApplicationData) => void;
}

export function AdminApplicationsTab({
	builderApplications,
	subcontractorApplications,
	stats,
	rejectingId,
	rejectingType,
	rejectionReason,
	setRejectionReason,
	setRejectingId,
	setRejectingType,
	onApproveBuilder,
	onRejectBuilder,
	onApproveSubcontractor,
	onRejectSubcontractor,
}: AdminApplicationsTabProps) {
	return (
		<div className="space-y-6">
			{/* Builder Applications */}
			<Card>
				<CardHeader>
					<div className="flex items-center gap-2">
						<Building2 className="h-5 w-5 text-primary" />
						<CardTitle>Builder Applications</CardTitle>
						{stats.pendingBuilderApps > 0 && (
							<Badge variant="destructive">
								{stats.pendingBuilderApps} pending
							</Badge>
						)}
					</div>
				</CardHeader>
				<CardContent>
					<div className="space-y-4">
						{builderApplications.map((app) => (
							<BuilderApplicationCard
								key={app.id}
								app={app}
								isRejecting={
									rejectingId === app.id && rejectingType === "builder"
								}
								rejectionReason={rejectionReason}
								onRejectionReasonChange={setRejectionReason}
								onApprove={() => onApproveBuilder(app)}
								onReject={() => {
									setRejectingId(app.id);
									setRejectingType("builder");
								}}
								onConfirmReject={() => onRejectBuilder(app)}
								onCancelReject={() => {
									setRejectingId(null);
									setRejectingType(null);
									setRejectionReason("");
								}}
							/>
						))}
						{builderApplications.length === 0 && (
							<div className="py-8 text-center text-muted-foreground">
								No builder applications found
							</div>
						)}
					</div>
				</CardContent>
			</Card>

			{/* Subcontractor Applications */}
			<Card>
				<CardHeader>
					<div className="flex items-center gap-2">
						<HardHat className="h-5 w-5 text-primary" />
						<CardTitle>Subcontractor Applications</CardTitle>
						{stats.pendingSubApps > 0 && (
							<Badge variant="destructive">
								{stats.pendingSubApps} pending
							</Badge>
						)}
					</div>
				</CardHeader>
				<CardContent>
					<div className="space-y-4">
						{subcontractorApplications.map((app) => (
							<SubcontractorApplicationCard
								key={app.id}
								app={app}
								isRejecting={
									rejectingId === app.id && rejectingType === "subcontractor"
								}
								rejectionReason={rejectionReason}
								onRejectionReasonChange={setRejectionReason}
								onApprove={() => onApproveSubcontractor(app)}
								onReject={() => {
									setRejectingId(app.id);
									setRejectingType("subcontractor");
								}}
								onConfirmReject={() => onRejectSubcontractor(app)}
								onCancelReject={() => {
									setRejectingId(null);
									setRejectingType(null);
									setRejectionReason("");
								}}
							/>
						))}
						{subcontractorApplications.length === 0 && (
							<div className="py-8 text-center text-muted-foreground">
								No subcontractor applications found
							</div>
						)}
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
