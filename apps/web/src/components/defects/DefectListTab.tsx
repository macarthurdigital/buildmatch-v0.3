"use client";

import { format } from "date-fns";
import { AlertTriangle, Crosshair, Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import type { ProjectDocument } from "@/lib/projectTypes";
import DefectCreateDialog from "./DefectCreateDialog";
import DefectDetailSheet from "./DefectDetailSheet";
import DefectPinDropper from "./DefectPinDropper";
import type { Defect } from "./types";

// Lazy-load PDF viewer so a pdfjs-dist bundle error can't crash the whole tab
const PdfPlanViewer = dynamic(
	() => import("./PdfPlanViewer").then((m) => m.default),
	{
		ssr: false,
		loading: () => (
			<div className="flex h-48 items-center justify-center rounded-lg border border-border">
				<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
			</div>
		),
	},
);

interface DefectListTabProps {
	projectId: string;
	plans: ProjectDocument[];
	jobs: { id: string; title: string }[];
}

interface Subcontractor {
	id: string;
	full_name: string;
	company_name: string | null;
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

const isPdfUrl = (url: string) =>
	/\.pdf([?#].*)?$/i.test(url) || url.includes(".pdf");
const isImageUrl = (url: string) =>
	/\.(jpg|jpeg|png|webp|gif|bmp|svg)([?#].*)?$/i.test(url);

export default function DefectListTab({
	projectId,
	plans,
	jobs,
}: DefectListTabProps) {
	const { profile } = useAuth();
	const [defects, setDefects] = useState<Defect[]>([]);
	const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
	const [profileMap, setProfileMap] = useState<Record<string, string>>({});
	const [loading, setLoading] = useState(true);

	// Plan selection & pin mode
	const [selectedPlanUrl, setSelectedPlanUrl] = useState<string>(
		plans[0]?.url || "",
	);
	const [currentPdfPage, setCurrentPdfPage] = useState(1);
	const [isDropMode, setIsDropMode] = useState(false);
	const [pendingPin, setPendingPin] = useState<{
		x: number;
		y: number;
		page?: number;
	} | null>(null);

	// Detail sheet
	const [selectedDefect, setSelectedDefect] = useState<Defect | null>(null);
	const [detailOpen, setDetailOpen] = useState(false);

	// Filter
	const [statusFilter, setStatusFilter] = useState<string>("active");

	const fetchDefects = useCallback(async () => {
		try {
			const { data, error } = await supabase
				.from("project_defects")
				.select("*")
				.eq("project_id", projectId)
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
			logger.error("Error fetching defects:", err);
		} finally {
			setLoading(false);
		}
	}, [projectId]);

	const fetchSubcontractors = useCallback(async () => {
		try {
			const { data: jobIds } = await supabase
				.from("jobs")
				.select("id")
				.eq("project_id", projectId);
			if (!jobIds?.length) return;

			const { data: bids } = await supabase
				.from("bids")
				.select("subcontractor_id")
				.in(
					"job_id",
					jobIds.map((j: any) => j.id),
				)
				.eq("status", "accepted");
			if (!bids?.length) return;

			const subIds = [...new Set(bids.map((b: any) => b.subcontractor_id))];
			const { data: profiles } = await supabase
				.from("profiles")
				.select("id, full_name, company_name")
				.in("id", subIds);
			setSubcontractors((profiles || []) as Subcontractor[]);
		} catch (err) {
			logger.error("Error fetching subcontractors:", err);
		}
	}, [projectId]);

	useEffect(() => {
		fetchDefects();
		fetchSubcontractors();
	}, [fetchDefects, fetchSubcontractors]);

	const filteredDefects = defects.filter((d) => {
		if (statusFilter === "active")
			return d.status === "open" || d.status === "in_progress";
		if (statusFilter === "resolved")
			return d.status === "resolved" || d.status === "closed";
		return true;
	});

	const selectedPlanIsPdf = isPdfUrl(selectedPlanUrl);

	// For image plans: filter by URL match
	// For PDF plans: filter by URL + page match
	const pinsForCurrentView = filteredDefects
		.filter((d) => d.plan_image_url === selectedPlanUrl)
		.map((d) => ({
			id: d.id,
			pin_x: d.pin_x,
			pin_y: d.pin_y,
			title: d.title,
			status: d.status as any,
			priority: d.priority as any,
			page: d.pin_page ?? 1,
		}));

	if (plans.length === 0) {
		return (
			<Card>
				<CardContent className="py-12 text-center">
					<AlertTriangle className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
					<p className="mb-2 text-muted-foreground">
						Upload project plans first
					</p>
					<p className="text-muted-foreground text-sm">
						Go to the Documents tab and upload plans to start logging defects.
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-4">
			{/* Toolbar */}
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
				<Select
					value={selectedPlanUrl}
					onValueChange={(v) => {
						setSelectedPlanUrl(v);
						setCurrentPdfPage(1);
						setIsDropMode(false);
					}}
				>
					<SelectTrigger className="w-[240px]">
						<SelectValue placeholder="Select plan" />
					</SelectTrigger>
					<SelectContent>
						{plans.map((p) => (
							<SelectItem key={p.id} value={p.url}>
								{p.name}
								{isPdfUrl(p.url) && (
									<span className="ml-1 text-muted-foreground text-xs">
										(PDF)
									</span>
								)}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				<Select value={statusFilter} onValueChange={setStatusFilter}>
					<SelectTrigger className="w-[150px]">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="active">Active</SelectItem>
						<SelectItem value="resolved">Resolved</SelectItem>
						<SelectItem value="all">All</SelectItem>
					</SelectContent>
				</Select>

				<div className="flex-1" />

				<Button
					variant={isDropMode ? "default" : "outline"}
					onClick={() => setIsDropMode(!isDropMode)}
				>
					<Crosshair className="mr-2 h-4 w-4" />
					{isDropMode ? "Cancel Pin Mode" : "Drop Pin"}
				</Button>
			</div>

			{/* Plan viewer */}
			{selectedPlanUrl &&
				(selectedPlanIsPdf ? (
					<PdfPlanViewer
						pdfUrl={selectedPlanUrl}
						pins={pinsForCurrentView}
						isDropMode={isDropMode}
						selectedPage={currentPdfPage}
						onPageChange={setCurrentPdfPage}
						onPinDrop={(x, y, page) => {
							setPendingPin({ x, y, page });
							setIsDropMode(false);
						}}
						onPinClick={(pin) => {
							const defect = defects.find((d) => d.id === pin.id);
							if (defect) {
								setSelectedDefect(defect);
								setDetailOpen(true);
							}
						}}
					/>
				) : isImageUrl(selectedPlanUrl) ? (
					<DefectPinDropper
						imageUrl={selectedPlanUrl}
						pins={pinsForCurrentView}
						isDropMode={isDropMode}
						onPinDrop={(x, y) => {
							setPendingPin({ x, y });
							setIsDropMode(false);
						}}
						onPinClick={(pin) => {
							const defect = defects.find((d) => d.id === pin.id);
							if (defect) {
								setSelectedDefect(defect);
								setDetailOpen(true);
							}
						}}
					/>
				) : (
					<Card>
						<CardContent className="py-8 text-center text-muted-foreground text-sm">
							This file format cannot be displayed for pin-dropping. Upload JPG,
							PNG, or PDF plans.
						</CardContent>
					</Card>
				))}

			{/* Defect list */}
			<div className="space-y-2">
				<h3 className="font-medium text-muted-foreground text-sm">
					{filteredDefects.length} defect
					{filteredDefects.length !== 1 ? "s" : ""}
				</h3>
				{filteredDefects.map((d) => (
					<Card
						key={d.id}
						className="cursor-pointer transition-shadow hover:shadow-md"
						onClick={() => {
							setSelectedDefect(d);
							setDetailOpen(true);
						}}
					>
						<CardContent className="flex items-center gap-3 p-3">
							<AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
							<div className="min-w-0 flex-1">
								<p className="truncate font-medium text-sm">{d.title}</p>
								<div className="mt-0.5 flex items-center gap-2 text-muted-foreground text-xs">
									<span>{format(new Date(d.created_at), "MMM d")}</span>
									{d.pin_page && d.pin_page > 1 && (
										<span>Page {d.pin_page}</span>
									)}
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
						</CardContent>
					</Card>
				))}
			</div>

			{/* Create dialog */}
			{pendingPin && profile && (
				<DefectCreateDialog
					open={!!pendingPin}
					onOpenChange={(open) => {
						if (!open) setPendingPin(null);
					}}
					projectId={projectId}
					planImageUrl={selectedPlanUrl}
					pinX={pendingPin.x}
					pinY={pendingPin.y}
					pinPage={pendingPin.page}
					subcontractors={subcontractors}
					jobs={jobs}
					createdBy={profile.id}
					onCreated={fetchDefects}
				/>
			)}

			{/* Detail sheet */}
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
				jobs={jobs}
			/>
		</div>
	);
}
