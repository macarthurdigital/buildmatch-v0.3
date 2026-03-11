"use client";

import { format } from "date-fns";
import { AlertTriangle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import FeatureGate from "@/components/portal/FeatureGate";
import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import DefectDetailSheet from "./DefectDetailSheet";
import type { Defect } from "./types";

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

interface JobDefectsSectionProps {
	jobId: string;
}

export default function JobDefectsSection({ jobId }: JobDefectsSectionProps) {
	const { profile } = useAuth();
	const [defects, setDefects] = useState<Defect[]>([]);
	const [profileMap, setProfileMap] = useState<Record<string, string>>({});
	const [loading, setLoading] = useState(true);
	const [selectedDefect, setSelectedDefect] = useState<Defect | null>(null);
	const [detailOpen, setDetailOpen] = useState(false);

	const fetchDefects = useCallback(async () => {
		try {
			const { data, error } = await supabase
				.from("project_defects")
				.select("*")
				.eq("job_id", jobId)
				.order("created_at", { ascending: false });
			if (error) throw error;
			const newDefects = (data || []) as Defect[];
			setDefects(newDefects);

			setSelectedDefect((prev) => {
				if (!prev) return null;
				return newDefects.find((d) => d.id === prev.id) || null;
			});

			const ids = new Set<string>();
			(data || []).forEach((d: any) => {
				if (d.created_by) ids.add(d.created_by);
				if (d.assigned_to) ids.add(d.assigned_to);
			});
			if (ids.size > 0) {
				const { data: profiles } = await supabase
					.from("profiles")
					.select("id, full_name")
					.in("id", Array.from(ids));
				const map: Record<string, string> = {};
				(profiles || []).forEach((p: any) => {
					map[p.id] = p.full_name;
				});
				setProfileMap(map);
			}
		} catch (err) {
			logger.error("Error fetching job defects:", err);
		} finally {
			setLoading(false);
		}
	}, [jobId]);

	useEffect(() => {
		fetchDefects();
	}, [fetchDefects]);

	const activeDefects = defects.filter(
		(d) => d.status === "open" || d.status === "in_progress",
	);

	if (loading || defects.length === 0) return null;

	return (
		<FeatureGate feature="defects">
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2 text-lg">
						<AlertTriangle className="h-5 w-5" />
						Defects ({activeDefects.length} active)
					</CardTitle>
					<CardDescription>
						Defects assigned to this job from the project
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-2">
					{defects.map((d) => (
						<div
							key={d.id}
							className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/50"
							onClick={() => {
								setSelectedDefect(d);
								setDetailOpen(true);
							}}
						>
							<AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
							<div className="min-w-0 flex-1">
								<p className="truncate font-medium text-sm">{d.title}</p>
								<div className="mt-0.5 flex items-center gap-2 text-muted-foreground text-xs">
									<span>{format(new Date(d.created_at), "MMM d")}</span>
									{d.assigned_to && profileMap[d.assigned_to] && (
										<span>→ {profileMap[d.assigned_to]}</span>
									)}
								</div>
							</div>
							<Badge className={`${priorityBadge[d.priority]} text-[10px]`}>
								{d.priority}
							</Badge>
							<Badge className={`${statusBadge[d.status]} text-[10px]`}>
								{d.status.replace("_", " ")}
							</Badge>
						</div>
					))}
				</CardContent>
			</Card>

			<DefectDetailSheet
				open={detailOpen}
				onOpenChange={setDetailOpen}
				defect={selectedDefect}
				isBuilder={true}
				assigneeName={
					selectedDefect?.assigned_to
						? profileMap[selectedDefect.assigned_to]
						: undefined
				}
				creatorName={
					selectedDefect?.created_by
						? profileMap[selectedDefect.created_by]
						: undefined
				}
				onUpdated={fetchDefects}
				jobs={[]}
			/>
		</FeatureGate>
	);
}
