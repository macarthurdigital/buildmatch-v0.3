import { format, formatDistanceToNow } from "date-fns";
import {
	Activity,
	AlertTriangle,
	CheckCircle,
	Clock,
	ExternalLink,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

interface ActivityLog {
	id: string;
	event_type: string;
	title: string;
	description: string | null;
	job_id: string | null;
	issue_id: string | null;
	profile_id: string | null;
	metadata: Json;
	created_at: string;
}

// Helper to safely access metadata properties
function getMetadata(metadata: Json): Record<string, any> {
	if (
		typeof metadata === "object" &&
		metadata !== null &&
		!Array.isArray(metadata)
	) {
		return metadata as Record<string, any>;
	}
	return {};
}

const eventTypeConfig: Record<
	string,
	{
		label: string;
		icon: React.ReactNode;
		variant: "default" | "secondary" | "destructive" | "outline";
	}
> = {
	no_show_accepted: {
		label: "No-Show Accepted",
		icon: <AlertTriangle className="h-4 w-4" />,
		variant: "secondary",
	},
	dispute_resolved: {
		label: "Dispute Resolved",
		icon: <CheckCircle className="h-4 w-4" />,
		variant: "outline",
	},
};

export default function ActivityLogsTab() {
	const [logs, setLogs] = useState<ActivityLog[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		fetchLogs();
	}, []);

	const fetchLogs = async () => {
		try {
			const { data, error } = await supabase
				.from("admin_activity_logs")
				.select("*")
				.order("created_at", { ascending: false })
				.limit(100);

			if (error) throw error;
			setLogs(data || []);
		} catch (error) {
			console.error("Error fetching activity logs:", error);
		} finally {
			setLoading(false);
		}
	};

	const getEventConfig = (eventType: string) => {
		return (
			eventTypeConfig[eventType] || {
				label: eventType
					.replace(/_/g, " ")
					.replace(/\b\w/g, (l) => l.toUpperCase()),
				icon: <Activity className="h-4 w-4" />,
				variant: "default" as const,
			}
		);
	};

	if (loading) {
		return <div className="p-4">Loading activity logs...</div>;
	}

	const noShowLogs = logs.filter((l) => l.event_type === "no_show_accepted");

	return (
		<div className="space-y-6">
			{/* Summary Cards */}
			<div className="grid grid-cols-3 gap-4">
				<Card>
					<CardContent className="p-4 text-center">
						<p className="font-bold text-2xl">{logs.length}</p>
						<p className="text-muted-foreground text-sm">Total Events</p>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="p-4 text-center">
						<p className="font-bold text-2xl text-amber-600">
							{noShowLogs.length}
						</p>
						<p className="text-muted-foreground text-sm">No-Shows Accepted</p>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="p-4 text-center">
						<p className="font-bold text-2xl text-muted-foreground">
							{
								logs.filter((l) => {
									const date = new Date(l.created_at);
									const now = new Date();
									return date.toDateString() === now.toDateString();
								}).length
							}
						</p>
						<p className="text-muted-foreground text-sm">Today</p>
					</CardContent>
				</Card>
			</div>

			{/* Activity Log */}
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Activity className="h-5 w-5 text-primary" />
						Platform Activity Log
					</CardTitle>
					<CardDescription>
						Important platform events including accepted no-shows and dispute
						resolutions
					</CardDescription>
				</CardHeader>
				<CardContent>
					{logs.length === 0 ? (
						<div className="py-8 text-center text-muted-foreground">
							<Activity className="mx-auto mb-3 h-12 w-12 opacity-30" />
							<p>No activity logs yet</p>
							<p className="text-sm">
								Events will appear here when subcontractors accept no-show
								reports
							</p>
						</div>
					) : (
						<ScrollArea className="h-[500px]">
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>Event</TableHead>
										<TableHead>Details</TableHead>
										<TableHead>Time</TableHead>
										<TableHead>Actions</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{logs.map((log) => {
										const config = getEventConfig(log.event_type);
										return (
											<TableRow key={log.id}>
												<TableCell>
													<Badge
														variant={config.variant}
														className="flex w-fit items-center gap-1"
													>
														{config.icon}
														{config.label}
													</Badge>
												</TableCell>
												<TableCell>
													<div className="max-w-md">
														<p className="font-medium text-sm">{log.title}</p>
														{log.description && (
															<p className="mt-0.5 line-clamp-2 text-muted-foreground text-xs">
																{log.description}
															</p>
														)}
														{getMetadata(log.metadata).subcontractorName && (
															<p className="mt-1 text-muted-foreground text-xs">
																Subcontractor:{" "}
																{getMetadata(log.metadata).subcontractorName}
															</p>
														)}
													</div>
												</TableCell>
												<TableCell>
													<div className="flex items-center gap-1 text-muted-foreground text-xs">
														<Clock className="h-3 w-3" />
														<span
															title={format(new Date(log.created_at), "PPpp")}
														>
															{formatDistanceToNow(new Date(log.created_at), {
																addSuffix: true,
															})}
														</span>
													</div>
												</TableCell>
												<TableCell>
													{log.job_id && (
														<Button variant="ghost" size="sm" asChild>
															<Link to={`/builder/jobs/${log.job_id}`}>
																<ExternalLink className="mr-1 h-3 w-3" />
																View Job
															</Link>
														</Button>
													)}
												</TableCell>
											</TableRow>
										);
									})}
								</TableBody>
							</Table>
						</ScrollArea>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
