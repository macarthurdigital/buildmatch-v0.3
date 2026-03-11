"use client";
import { Briefcase, FolderOpen, Plus, Share2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import CalendarView from "@/components/calendar/CalendarView";
import ShareSiteDiaryDialog from "@/components/calendar/ShareSiteDiaryDialog";
import SiteDiaryDialog from "@/components/calendar/SiteDiaryDialog";
import FeatureGate from "@/components/portal/FeatureGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface ProjectOption {
	id: string;
	name: string;
	address: string;
}

export default function BuilderCalendarPage() {
	const { profile } = useAuth();
	const [showSiteDiary, setShowSiteDiary] = useState(false);
	const [siteDiaryDate, setSiteDiaryDate] = useState<Date>(new Date());
	const [calendarKey, setCalendarKey] = useState(0);
	const [showShareDialog, setShowShareDialog] = useState(false);

	const [projects, setProjects] = useState<ProjectOption[]>([]);
	const [selectedProjectId, setSelectedProjectId] = useState<string>("all");

	useEffect(() => {
		if (!profile?.id) return;
		supabase
			.from("builder_projects")
			.select("id, name, address")
			.eq("builder_id", profile.id)
			.eq("status", "active")
			.order("name")
			.then(({ data }) => setProjects(data || []));
	}, [profile?.id]);

	const handleOpenSiteDiary = (date: Date) => {
		setSiteDiaryDate(date);
		setShowSiteDiary(true);
	};

	const handleSiteDiarySaved = useCallback(() => {
		setCalendarKey((prev) => prev + 1);
	}, []);

	const selectedProject = projects.find((p) => p.id === selectedProjectId);

	return (
		<FeatureGate feature="calendar">
			<div className="space-y-6">
				<div className="flex items-center justify-between">
					<div>
						<h1 className="font-bold text-2xl">Calendar</h1>
						<p className="text-muted-foreground">
							View site visits, job schedules, and manage your calendar
						</p>
					</div>
					<div className="flex gap-2">
						<Button onClick={() => handleOpenSiteDiary(new Date())}>
							<Plus className="mr-2 h-4 w-4" />
							Site Diary
						</Button>
						<Button onClick={() => setShowShareDialog(true)} variant="outline">
							<Share2 className="mr-2 h-4 w-4" />
							Share Site Diary
						</Button>
					</div>
				</div>

				{projects.length > 0 && (
					<div className="rounded-lg border bg-muted/40 p-1">
						<ScrollArea className="w-full" type="scroll">
							<div className="flex min-w-0 gap-1">
								<button
									type="button"
									onClick={() => setSelectedProjectId("all")}
									className={cn(
										"flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 font-medium text-sm transition-colors",
										selectedProjectId === "all"
											? "bg-background text-foreground shadow-sm"
											: "text-muted-foreground hover:bg-background/50 hover:text-foreground",
									)}
								>
									<Briefcase className="h-4 w-4" />
									All Projects
								</button>
								{projects.map((project) => (
									<button
										key={project.id}
										type="button"
										onClick={() => setSelectedProjectId(project.id)}
										className={cn(
											"flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 font-medium text-sm transition-colors",
											selectedProjectId === project.id
												? "bg-background text-foreground shadow-sm"
												: "text-muted-foreground hover:bg-background/50 hover:text-foreground",
										)}
									>
										<FolderOpen className="h-4 w-4" />
										{project.name}
									</button>
								))}
							</div>
						</ScrollArea>
					</div>
				)}

				{selectedProject && (
					<div className="flex items-center gap-2 text-muted-foreground text-sm">
						<Badge variant="secondary" className="gap-1">
							<FolderOpen className="h-3 w-3" />
							{selectedProject.name}
						</Badge>
						<span>
							— site diary entries and downloads will be filtered to this
							project
						</span>
					</div>
				)}

				<CalendarView
					key={calendarKey}
					userRole="builder"
					onOpenSiteDiary={handleOpenSiteDiary}
					selectedProjectId={selectedProjectId}
				/>

				<SiteDiaryDialog
					open={showSiteDiary}
					onOpenChange={setShowSiteDiary}
					date={siteDiaryDate}
					onSaved={handleSiteDiarySaved}
					defaultProjectId={
						selectedProjectId !== "all" ? selectedProjectId : undefined
					}
				/>

				<ShareSiteDiaryDialog
					open={showShareDialog}
					onOpenChange={setShowShareDialog}
					defaultProjectId={
						selectedProjectId !== "all" ? selectedProjectId : undefined
					}
				/>
			</div>
		</FeatureGate>
	);
}
