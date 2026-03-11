"use client";

import { format } from "date-fns";
import {
	AlertTriangle,
	ChevronDown,
	ChevronUp,
	Clock,
	FileText,
	MapPin,
	X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import DefectDetailSheet from "./DefectDetailSheet";
import DefectVersionHistory from "./DefectVersionHistory";
import type { Defect } from "./types";

interface SubcontractorDefectsSectionProps {
	jobId: string;
}

const priorityBadge: Record<string, string> = {
	low: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
	medium:
		"bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
	high: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
	critical: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

const statusBadge: Record<string, string> = {
	open: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
	in_progress:
		"bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
	resolved:
		"bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
	closed: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400",
};

export default function SubcontractorDefectsSection({
	jobId,
}: SubcontractorDefectsSectionProps) {
	const [defects, setDefects] = useState<Defect[]>([]);
	const [loading, setLoading] = useState(true);
	const [selectedDefect, setSelectedDefect] = useState<Defect | null>(null);
	const [detailOpen, setDetailOpen] = useState(false);
	const [expandedId, setExpandedId] = useState<string | null>(null);
	const [planViewDefect, setPlanViewDefect] = useState<Defect | null>(null);

	const fetchDefects = useCallback(async () => {
		try {
			const { data, error } = await supabase
				.from("project_defects")
				.select("*")
				.eq("job_id", jobId)
				.not("published_at", "is", null)
				.order("created_at", { ascending: false });
			if (error) throw error;
			setDefects((data || []) as Defect[]);
		} catch (err) {
			logger.error("Error fetching defects for job:", err);
		} finally {
			setLoading(false);
		}
	}, [jobId]);

	useEffect(() => {
		fetchDefects();
	}, [fetchDefects]);

	if (loading) return null;
	if (defects.length === 0) return null;

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2 text-lg">
					<AlertTriangle className="h-5 w-5 text-destructive" />
					Defects ({defects.length})
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-2">
				{defects.map((d) => (
					<div
						key={d.id}
						className="overflow-hidden rounded-lg border border-border"
					>
						<div
							className="flex cursor-pointer items-center gap-3 p-3 transition-colors hover:bg-muted/50"
							onClick={() => {
								setSelectedDefect(d);
								setDetailOpen(true);
							}}
						>
							<AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
							<div className="min-w-0 flex-1">
								<p className="truncate font-medium text-sm">{d.title}</p>
								<p className="mt-0.5 text-muted-foreground text-xs">
									{format(new Date(d.created_at), "MMM d, yyyy")}
								</p>
							</div>
							<Badge className={`${priorityBadge[d.priority]} text-[10px]`}>
								{d.priority}
							</Badge>
							<Badge className={`${statusBadge[d.status]} text-[10px]`}>
								{d.status.replace("_", " ")}
							</Badge>
							{d.plan_image_url && (
								<Button
									variant="outline"
									size="sm"
									className="h-7 shrink-0 px-2 text-xs"
									onClick={(e) => {
										e.stopPropagation();
										setPlanViewDefect(d);
									}}
								>
									<FileText className="mr-1 h-3.5 w-3.5" />
									Plan
								</Button>
							)}
							<Button
								variant="ghost"
								size="sm"
								className="h-7 w-7 p-0"
								onClick={(e) => {
									e.stopPropagation();
									setExpandedId(expandedId === d.id ? null : d.id);
								}}
							>
								{expandedId === d.id ? (
									<ChevronUp className="h-4 w-4" />
								) : (
									<ChevronDown className="h-4 w-4" />
								)}
							</Button>
						</div>

						{/* Inline version history */}
						{expandedId === d.id && (
							<div className="border-border border-t bg-muted/20 p-3">
								<DefectVersionHistory defectId={d.id} publishedOnly />
							</div>
						)}
					</div>
				))}

				<DefectDetailSheet
					open={detailOpen}
					onOpenChange={setDetailOpen}
					defect={selectedDefect}
					isBuilder={false}
					onUpdated={fetchDefects}
				/>

				{/* Fullscreen plan viewer - scrollable full document */}
				{planViewDefect && (
					<div
						className="fixed inset-0 z-[100] flex flex-col bg-background"
						onClick={() => setPlanViewDefect(null)}
					>
						<div className="flex shrink-0 items-center justify-between border-border border-b bg-background p-3">
							<div className="flex min-w-0 items-center gap-2">
								<AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
								<h3 className="truncate font-medium text-sm">
									{planViewDefect.title}
								</h3>
								<Badge
									className={`${priorityBadge[planViewDefect.priority]} shrink-0 text-[10px]`}
								>
									{planViewDefect.priority}
								</Badge>
							</div>
							<Button
								variant="outline"
								size="sm"
								onClick={() => setPlanViewDefect(null)}
							>
								<X className="mr-1 h-4 w-4" />
								Close
							</Button>
						</div>
						<div
							className="flex-1 overflow-auto p-4"
							onClick={(e) => e.stopPropagation()}
						>
							<div className="relative inline-block min-w-full">
								<img
									src={planViewDefect.plan_image_url}
									alt="Full Plan Document"
									className="h-auto w-full"
								/>
								<div
									className="absolute -mt-5 -ml-5 flex h-10 w-10 items-center justify-center"
									style={{
										left: `${planViewDefect.pin_x}%`,
										top: `${planViewDefect.pin_y}%`,
									}}
								>
									<MapPin className="h-10 w-10 text-destructive drop-shadow-lg" />
								</div>
							</div>
						</div>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
