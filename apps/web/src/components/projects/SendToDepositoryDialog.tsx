"use client";

import { Briefcase, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import type { ProjectDocument } from "@/lib/projectTypes";

interface SendToDepositoryDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	document: ProjectDocument;
	projectId: string;
}

interface ProjectJob {
	id: string;
	title: string;
	status: string;
}

const FOLDER_MAP: Record<string, string> = {
	plan: "Plans & Drawings",
	schedule: "Invoices & Payments",
	photo: "Plans & Drawings",
};

export default function SendToDepositoryDialog({
	open,
	onOpenChange,
	document,
	projectId,
}: SendToDepositoryDialogProps) {
	const { profile } = useAuth();
	const [jobs, setJobs] = useState<ProjectJob[]>([]);
	const [selectedJobIds, setSelectedJobIds] = useState<Set<string>>(new Set());
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		if (open && profile) fetchJobs();
	}, [open, profile, projectId]);

	const fetchJobs = async () => {
		setLoading(true);
		try {
			const { data, error } = await supabase
				.from("jobs")
				.select("id, title, status")
				.eq("project_id", projectId)
				.order("created_at", { ascending: false });
			if (error) throw error;
			setJobs(data || []);
			setSelectedJobIds(new Set());
		} catch (error) {
			logger.error("Error fetching jobs:", error);
			toast.error("Failed to load jobs");
		} finally {
			setLoading(false);
		}
	};

	const toggleJob = (jobId: string) => {
		setSelectedJobIds((prev) => {
			const next = new Set(prev);
			next.has(jobId) ? next.delete(jobId) : next.add(jobId);
			return next;
		});
	};

	const selectAll = () => {
		if (selectedJobIds.size === jobs.length) {
			setSelectedJobIds(new Set());
		} else {
			setSelectedJobIds(new Set(jobs.map((j) => j.id)));
		}
	};

	const handleSend = async () => {
		if (!profile || selectedJobIds.size === 0) return;
		setSaving(true);

		const targetFolder = FOLDER_MAP[document.type] || "Plans & Drawings";

		try {
			for (const jobId of selectedJobIds) {
				// Ensure the target folder exists for this job (builder side)
				let { data: folder } = await supabase
					.from("job_depot_folders")
					.select("id")
					.eq("job_id", jobId)
					.eq("owner_type", "builder")
					.eq("name", targetFolder)
					.is("parent_folder_id", null)
					.maybeSingle();

				if (!folder) {
					const { data: created, error: createErr } = await supabase
						.from("job_depot_folders")
						.insert({
							job_id: jobId,
							name: targetFolder,
							owner_type: "builder",
							created_by: profile.id,
						})
						.select("id")
						.single();
					if (createErr) throw createErr;
					folder = created;
				}

				// Check if file already exists to avoid duplicates
				const { data: existing } = await supabase
					.from("job_depot_files")
					.select("id")
					.eq("job_id", jobId)
					.eq("url", document.url)
					.eq("owner_type", "builder")
					.maybeSingle();

				if (!existing) {
					const { error: insertErr } = await supabase
						.from("job_depot_files")
						.insert({
							job_id: jobId,
							name: document.name,
							url: document.url,
							folder_id: folder!.id,
							owner_type: "builder",
							uploaded_by: profile.id,
							file_type: document.name.split(".").pop() || "unknown",
						});
					if (insertErr) throw insertErr;
				}
			}

			toast.success(
				`Sent to ${selectedJobIds.size} job depository${selectedJobIds.size !== 1 ? "ies" : ""}`,
			);
			onOpenChange(false);
		} catch (error) {
			logger.error("Error sending to depository:", error);
			toast.error("Failed to send to depository");
		} finally {
			setSaving(false);
		}
	};

	const getStatusColor = (status: string) => {
		switch (status) {
			case "open":
				return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
			case "in_progress":
				return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
			case "completed":
				return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400";
			default:
				return "bg-gray-100 text-gray-800";
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Send to Depository</DialogTitle>
					<DialogDescription>
						Send "{document.name}" to the job depository for selected jobs.
					</DialogDescription>
				</DialogHeader>

				{loading ? (
					<div className="flex items-center justify-center py-8">
						<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
					</div>
				) : jobs.length === 0 ? (
					<div className="py-8 text-center">
						<Briefcase className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
						<p className="text-muted-foreground text-sm">
							No jobs in this project yet
						</p>
					</div>
				) : (
					<div className="space-y-3">
						<Button
							variant="ghost"
							size="sm"
							onClick={selectAll}
							className="text-xs"
						>
							{selectedJobIds.size === jobs.length
								? "Deselect All"
								: "Select All"}
						</Button>
						<div className="max-h-64 space-y-2 overflow-y-auto">
							{jobs.map((job) => (
								<label
									key={job.id}
									className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
								>
									<Checkbox
										checked={selectedJobIds.has(job.id)}
										onCheckedChange={() => toggleJob(job.id)}
									/>
									<div className="min-w-0 flex-1">
										<p className="truncate font-medium text-sm">{job.title}</p>
									</div>
									<Badge
										variant="secondary"
										className={`text-xs ${getStatusColor(job.status)}`}
									>
										{job.status.replace("_", " ")}
									</Badge>
								</label>
							))}
						</div>
					</div>
				)}

				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						Cancel
					</Button>
					<Button
						onClick={handleSend}
						disabled={saving || loading || selectedJobIds.size === 0}
					>
						{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
						Send to Depository
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
