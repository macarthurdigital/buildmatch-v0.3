"use client";
import {
	Briefcase,
	CalendarDays,
	ClipboardList,
	DollarSign,
	Edit,
	Eye,
	FileText,
	MessageSquare,
	Settings,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface ForemanPermissionsDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	membership: {
		id: string;
		profile_id: string;
		role: string;
		permissions?: Record<string, boolean>;
		profile?: { full_name: string; email: string } | null;
	} | null;
	companyId: string;
	onSaved: () => void;
}

interface JobItem {
	id: string;
	title: string;
	location: string;
}

interface ExternalJobItem {
	id: string;
	title: string;
	client_name: string;
}

interface JobAssignment {
	id: string;
	job_id: string;
}

interface ExternalJobAssignment {
	id: string;
	external_job_id: string;
}

const DEFAULT_PERMISSIONS: Record<string, boolean> = {
	view_jobs: true,
	view_available_jobs: true,
	view_bids: true,
	view_tenders: true,
	view_projects: true,
	view_messages: true,
	view_calendar: true,
	view_site_diary: true,
	view_documents: true,
	view_invoices: true,
	view_capacity: true,
	view_reviews: true,
	view_referrals: true,
	view_profile: true,
	view_external_jobs: true,
	edit_personal_info: true,
	edit_gst: false,
	edit_pro_details: true,
	edit_trades: false,
	edit_service_area: false,
	edit_insurance: false,
	edit_portfolio: true,
	edit_site_diary: true,
	upload_documents: true,
	upload_photos: true,
	manage_invoices: false,
};

const PERMISSION_CONFIG = [
	{ key: "view_jobs", label: "My Jobs", icon: Briefcase, category: "tab" },
	{
		key: "view_available_jobs",
		label: "Available Jobs",
		icon: FileText,
		category: "tab",
	},
	{ key: "view_bids", label: "My Bids", icon: FileText, category: "tab" },
	{ key: "view_tenders", label: "Tenders", icon: Briefcase, category: "tab" },
	{ key: "view_projects", label: "Projects", icon: FileText, category: "tab" },
	{
		key: "view_messages",
		label: "Messages",
		icon: MessageSquare,
		category: "tab",
	},
	{
		key: "view_calendar",
		label: "Calendar",
		icon: CalendarDays,
		category: "tab",
	},
	{
		key: "view_capacity",
		label: "Capacity",
		icon: ClipboardList,
		category: "tab",
	},
	{
		key: "view_documents",
		label: "Documents",
		icon: FileText,
		category: "tab",
	},
	{ key: "view_reviews", label: "My Reviews", icon: FileText, category: "tab" },
	{
		key: "view_referrals",
		label: "Nominate a Connection",
		icon: FileText,
		category: "tab",
	},
	{ key: "view_profile", label: "Profile", icon: FileText, category: "tab" },
	{
		key: "view_external_jobs",
		label: "External Jobs",
		icon: Briefcase,
		category: "tab",
	},
	{
		key: "edit_personal_info",
		label: "Edit Personal Info",
		icon: Edit,
		category: "profile",
	},
	{
		key: "edit_gst",
		label: "Edit GST Registration",
		icon: Edit,
		category: "profile",
	},
	{
		key: "edit_pro_details",
		label: "Edit Professional Details",
		icon: Edit,
		category: "profile",
	},
	{ key: "edit_trades", label: "Edit Trades", icon: Edit, category: "profile" },
	{
		key: "edit_service_area",
		label: "Edit Service Areas",
		icon: Edit,
		category: "profile",
	},
	{
		key: "edit_insurance",
		label: "Edit Insurance",
		icon: Edit,
		category: "profile",
	},
	{
		key: "edit_portfolio",
		label: "Edit Portfolio",
		icon: Edit,
		category: "profile",
	},
	{
		key: "view_site_diary",
		label: "View Site Diary",
		icon: ClipboardList,
		category: "view",
	},
	{
		key: "view_invoices",
		label: "View Invoices",
		icon: FileText,
		category: "view",
	},
	{
		key: "edit_site_diary",
		label: "Add Site Diary Entries",
		icon: Edit,
		category: "edit",
	},
	{
		key: "upload_documents",
		label: "Upload Documents & Plans",
		icon: Edit,
		category: "edit",
	},
	{
		key: "upload_photos",
		label: "Upload Photos",
		icon: Edit,
		category: "edit",
	},
	{
		key: "manage_invoices",
		label: "Create & Manage Invoices",
		icon: DollarSign,
		category: "finance",
	},
];

export function ForemanPermissionsDialog({
	open,
	onOpenChange,
	membership,
	companyId,
	onSaved,
}: ForemanPermissionsDialogProps) {
	const [loading, setLoading] = useState(false);
	const [saving, setSaving] = useState(false);
	const [permissions, setPermissions] =
		useState<Record<string, boolean>>(DEFAULT_PERMISSIONS);
	const [jobs, setJobs] = useState<JobItem[]>([]);
	const [assignedJobIds, setAssignedJobIds] = useState<Set<string>>(new Set());
	const [existingAssignments, setExistingAssignments] = useState<
		JobAssignment[]
	>([]);
	const [externalJobs, setExternalJobs] = useState<ExternalJobItem[]>([]);
	const [assignedExternalJobIds, setAssignedExternalJobIds] = useState<
		Set<string>
	>(new Set());
	const [existingExternalAssignments, setExistingExternalAssignments] =
		useState<ExternalJobAssignment[]>([]);

	useEffect(() => {
		if (open && membership) loadData();
	}, [open, membership?.id]);

	const loadData = async () => {
		if (!membership) return;
		setLoading(true);
		try {
			const currentPerms = membership.permissions || DEFAULT_PERMISSIONS;
			setPermissions({ ...DEFAULT_PERMISSIONS, ...currentPerms });

			// Load accepted jobs for the company owner
			const { data: companyData } = await supabase
				.from("sub_companies")
				.select("owner_profile_id")
				.eq("id", companyId)
				.single();

			if (companyData) {
				const [{ data: bidsData }, { data: extJobsData }] = await Promise.all([
					supabase
						.from("bids")
						.select("job_id, jobs(id, title, location)")
						.eq("subcontractor_id", companyData.owner_profile_id)
						.eq("status", "accepted"),
					supabase
						.from("external_jobs")
						.select("id, title, client_name")
						.eq("subcontractor_id", companyData.owner_profile_id)
						.in("status", ["active", "in_progress"]),
				]);

				const jobsList: JobItem[] = (bidsData || [])
					.filter((b: any) => b.jobs)
					.map((b: any) => ({
						id: b.jobs.id,
						title: b.jobs.title,
						location: b.jobs.location,
					}));
				setJobs(jobsList);
				setExternalJobs(extJobsData || []);
			}

			// Load current job assignments and external job assignments
			const [{ data: assignmentsData }, { data: extAssignmentsData }] =
				await Promise.all([
					supabase
						.from("sub_company_job_assignments")
						.select("id, job_id")
						.eq("membership_id", membership.id),
					supabase
						.from("sub_company_external_job_assignments")
						.select("id, external_job_id")
						.eq("membership_id", membership.id),
				]);

			const assignments = assignmentsData || [];
			setExistingAssignments(assignments as JobAssignment[]);
			setAssignedJobIds(new Set(assignments.map((a: any) => a.job_id)));

			const extAssignments = extAssignmentsData || [];
			setExistingExternalAssignments(extAssignments as ExternalJobAssignment[]);
			setAssignedExternalJobIds(
				new Set(extAssignments.map((a: any) => a.external_job_id)),
			);
		} catch (e: any) {
			toast({
				title: "Error loading data",
				description: e.message,
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	const togglePermission = (key: string) => {
		setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
	};

	const toggleJob = (jobId: string) => {
		setAssignedJobIds((prev) => {
			const next = new Set(prev);
			if (next.has(jobId)) next.delete(jobId);
			else next.add(jobId);
			return next;
		});
	};

	const toggleExternalJob = (extJobId: string) => {
		setAssignedExternalJobIds((prev) => {
			const next = new Set(prev);
			if (next.has(extJobId)) next.delete(extJobId);
			else next.add(extJobId);
			return next;
		});
	};

	const handleSave = async () => {
		if (!membership) return;
		setSaving(true);
		try {
			const { error: permError } = await supabase
				.from("sub_company_memberships")
				.update({ permissions })
				.eq("id", membership.id);

			if (permError) throw permError;

			const currentIds = new Set(existingAssignments.map((a) => a.job_id));
			const toAdd = [...assignedJobIds].filter((id) => !currentIds.has(id));
			const toRemove = existingAssignments.filter(
				(a) => !assignedJobIds.has(a.job_id),
			);

			if (toRemove.length > 0) {
				const { error } = await supabase
					.from("sub_company_job_assignments")
					.delete()
					.in(
						"id",
						toRemove.map((a) => a.id),
					);
				if (error) throw error;
			}

			if (toAdd.length > 0) {
				const { error } = await supabase
					.from("sub_company_job_assignments")
					.insert(
						toAdd.map((jobId) => ({
							membership_id: membership.id,
							job_id: jobId,
						})),
					);
				if (error) throw error;
			}

			// External job assignments
			const currentExtIds = new Set(
				existingExternalAssignments.map((a) => a.external_job_id),
			);
			const extToAdd = [...assignedExternalJobIds].filter(
				(id) => !currentExtIds.has(id),
			);
			const extToRemove = existingExternalAssignments.filter(
				(a) => !assignedExternalJobIds.has(a.external_job_id),
			);

			if (extToRemove.length > 0) {
				const { error } = await supabase
					.from("sub_company_external_job_assignments")
					.delete()
					.in(
						"id",
						extToRemove.map((a) => a.id),
					);
				if (error) throw error;
			}

			if (extToAdd.length > 0) {
				const { error } = await supabase
					.from("sub_company_external_job_assignments")
					.insert(
						extToAdd.map((extJobId) => ({
							membership_id: membership.id,
							external_job_id: extJobId,
						})),
					);
				if (error) throw error;
			}

			toast({ title: "Saved", description: "Foreman access updated." });
			onSaved();
			onOpenChange(false);
		} catch (e: any) {
			toast({
				title: "Error saving",
				description: e.message,
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};

	const tabPerms = PERMISSION_CONFIG.filter((p) => p.category === "tab");
	const profilePerms = PERMISSION_CONFIG.filter(
		(p) => p.category === "profile",
	);
	const viewPerms = PERMISSION_CONFIG.filter((p) => p.category === "view");
	const editPerms = PERMISSION_CONFIG.filter((p) => p.category === "edit");
	const financePerms = PERMISSION_CONFIG.filter(
		(p) => p.category === "finance",
	);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-w-lg">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<Settings className="h-5 w-5" />
						Manage Access
					</DialogTitle>
					<DialogDescription>
						Configure what{" "}
						<span className="font-medium text-foreground">
							{membership?.profile?.full_name || "this foreman"}
						</span>{" "}
						can see and do.
					</DialogDescription>
				</DialogHeader>

				{loading ? (
					<div className="py-8 text-center text-muted-foreground text-sm">
						Loading...
					</div>
				) : (
					<ScrollArea className="max-h-[60vh] pr-4">
						<div className="space-y-6">
							{/* Job Assignments */}
							<div className="space-y-3">
								<div className="flex items-center gap-2">
									<Briefcase className="h-4 w-4 text-muted-foreground" />
									<h3 className="font-semibold">Assigned Jobs</h3>
								</div>
								<p className="text-muted-foreground text-sm">
									Select which jobs this foreman can access.
								</p>
								{jobs.length === 0 ? (
									<p className="text-muted-foreground text-sm italic">
										No active jobs found.
									</p>
								) : (
									<div className="grid gap-2">
										{jobs.map((job) => (
											<label
												key={job.id}
												className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/50"
											>
												<Checkbox
													checked={assignedJobIds.has(job.id)}
													onCheckedChange={() => toggleJob(job.id)}
												/>
												<div className="min-w-0 flex-1">
													<div className="truncate font-medium">
														{job.title}
													</div>
													<div className="text-muted-foreground text-xs">
														{job.location}
													</div>
												</div>
											</label>
										))}
									</div>
								)}
							</div>

							{/* External Job Assignments */}
							<div className="space-y-3">
								<div className="flex items-center gap-2">
									<Briefcase className="h-4 w-4 text-muted-foreground" />
									<h3 className="font-semibold">Assigned External Jobs</h3>
								</div>
								<p className="text-muted-foreground text-sm">
									Select which external (off-platform) jobs this foreman can
									access.
								</p>
								{externalJobs.length === 0 ? (
									<p className="text-muted-foreground text-sm italic">
										No active external jobs found.
									</p>
								) : (
									<div className="grid gap-2">
										{externalJobs.map((job) => (
											<label
												key={job.id}
												className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/50"
											>
												<Checkbox
													checked={assignedExternalJobIds.has(job.id)}
													onCheckedChange={() => toggleExternalJob(job.id)}
												/>
												<div className="min-w-0 flex-1">
													<div className="truncate font-medium">
														{job.title}
													</div>
													<div className="text-muted-foreground text-xs">
														{job.client_name}
													</div>
												</div>
												<Badge variant="outline" className="shrink-0 text-xs">
													External
												</Badge>
											</label>
										))}
									</div>
								)}
							</div>

							{/* Tab Visibility */}
							<div className="space-y-3">
								<div className="flex items-center gap-2">
									<Eye className="h-4 w-4 text-muted-foreground" />
									<h3 className="font-semibold">Tab Visibility</h3>
								</div>
								<p className="text-muted-foreground text-sm">
									Choose which portal tabs this foreman can see.
								</p>
								<div className="grid gap-2">
									{tabPerms.map((perm) => {
										const Icon = perm.icon;
										return (
											<div
												key={perm.key}
												className="flex items-center justify-between rounded-lg border border-border p-3"
											>
												<div className="flex items-center gap-3">
													<Icon className="h-4 w-4 text-muted-foreground" />
													<Label htmlFor={perm.key} className="cursor-pointer">
														{perm.label}
													</Label>
												</div>
												<Switch
													id={perm.key}
													checked={permissions[perm.key] ?? false}
													onCheckedChange={() => togglePermission(perm.key)}
												/>
											</div>
										);
									})}
								</div>
							</div>

							{/* Profile Section Permissions */}
							<div className="space-y-3">
								<div className="flex items-center gap-2">
									<Settings className="h-4 w-4 text-muted-foreground" />
									<h3 className="font-semibold">Profile Sections</h3>
								</div>
								<p className="text-muted-foreground text-sm">
									Control which profile sections this foreman can edit.
								</p>
								<div className="grid gap-2">
									{profilePerms.map((perm) => {
										const Icon = perm.icon;
										return (
											<div
												key={perm.key}
												className="flex items-center justify-between rounded-lg border border-border p-3"
											>
												<div className="flex items-center gap-3">
													<Icon className="h-4 w-4 text-muted-foreground" />
													<Label htmlFor={perm.key} className="cursor-pointer">
														{perm.label}
													</Label>
												</div>
												<Switch
													id={perm.key}
													checked={permissions[perm.key] ?? false}
													onCheckedChange={() => togglePermission(perm.key)}
												/>
											</div>
										);
									})}
								</div>
							</div>

							{/* View Permissions */}
							<div className="space-y-3">
								<div className="flex items-center gap-2">
									<Eye className="h-4 w-4 text-muted-foreground" />
									<h3 className="font-semibold">View Permissions</h3>
								</div>
								<div className="grid gap-2">
									{viewPerms.map((perm) => {
										const Icon = perm.icon;
										return (
											<div
												key={perm.key}
												className="flex items-center justify-between rounded-lg border border-border p-3"
											>
												<div className="flex items-center gap-3">
													<Icon className="h-4 w-4 text-muted-foreground" />
													<Label htmlFor={perm.key} className="cursor-pointer">
														{perm.label}
													</Label>
												</div>
												<Switch
													id={perm.key}
													checked={permissions[perm.key] ?? false}
													onCheckedChange={() => togglePermission(perm.key)}
												/>
											</div>
										);
									})}
								</div>
							</div>

							{/* Edit Permissions */}
							<div className="space-y-3">
								<div className="flex items-center gap-2">
									<Edit className="h-4 w-4 text-muted-foreground" />
									<h3 className="font-semibold">Edit Permissions</h3>
								</div>
								<div className="grid gap-2">
									{editPerms.map((perm) => {
										const Icon = perm.icon;
										return (
											<div
												key={perm.key}
												className="flex items-center justify-between rounded-lg border border-border p-3"
											>
												<div className="flex items-center gap-3">
													<Icon className="h-4 w-4 text-muted-foreground" />
													<Label htmlFor={perm.key} className="cursor-pointer">
														{perm.label}
													</Label>
												</div>
												<Switch
													id={perm.key}
													checked={permissions[perm.key] ?? false}
													onCheckedChange={() => togglePermission(perm.key)}
												/>
											</div>
										);
									})}
								</div>
							</div>

							{/* Finance */}
							<div className="space-y-3">
								<div className="flex items-center gap-2">
									<DollarSign className="h-4 w-4 text-warning" />
									<h3 className="font-semibold">Finance</h3>
									<Badge
										variant="outline"
										className="border-warning/30 text-warning"
									>
										Caution
									</Badge>
								</div>
								<div className="grid gap-2">
									{financePerms.map((perm) => {
										const Icon = perm.icon;
										return (
											<div
												key={perm.key}
												className="flex items-center justify-between rounded-lg border border-warning/30 bg-warning/5 p-3"
											>
												<div className="flex items-center gap-3">
													<Icon className="h-4 w-4 text-warning" />
													<Label htmlFor={perm.key} className="cursor-pointer">
														{perm.label}
													</Label>
												</div>
												<Switch
													id={perm.key}
													checked={permissions[perm.key] ?? false}
													onCheckedChange={() => togglePermission(perm.key)}
												/>
											</div>
										);
									})}
								</div>
							</div>
						</div>
					</ScrollArea>
				)}

				<div className="flex justify-end gap-2 border-t pt-4">
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={saving}
					>
						Cancel
					</Button>
					<Button onClick={handleSave} disabled={saving || loading}>
						{saving ? "Saving..." : "Save Changes"}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}
