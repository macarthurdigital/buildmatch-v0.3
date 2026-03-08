"use client";
import { format } from "date-fns";
import { Bell, Briefcase, Calendar, MapPin, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useJobNotificationCounts } from "@/hooks/useJobNotificationCounts";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { type Job, type JobStatus, TRADE_TYPE_LABELS } from "@/lib/types";

export default function BuilderJobs() {
	const { profile } = useAuth();
	const notificationCounts = useJobNotificationCounts();
	const [jobs, setJobs] = useState<Job[]>([]);
	const [loading, setLoading] = useState(true);
	const [searchTerm, setSearchTerm] = useState("");
	const [statusFilter, setStatusFilter] = useState<string>("all");

	useEffect(() => {
		if (profile) {
			fetchJobs();
		}
	}, [profile]);

	const fetchJobs = async () => {
		if (!profile) return;

		try {
			const { data, error } = await supabase
				.from("jobs")
				.select("*")
				.eq("builder_id", profile.id)
				.order("created_at", { ascending: false });

			if (error) throw error;
			setJobs(data as unknown as Job[]);
		} catch (error) {
			logger.error("Error fetching jobs:", error);
		} finally {
			setLoading(false);
		}
	};

	const filteredJobs = jobs.filter((job) => {
		const matchesSearch =
			job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
			job.location.toLowerCase().includes(searchTerm.toLowerCase());
		const matchesStatus = statusFilter === "all" || job.status === statusFilter;
		return matchesSearch && matchesStatus;
	});

	const getStatusBadgeClasses = (status: JobStatus) => {
		switch (status) {
			case "open":
				return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
			case "in_progress":
				return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
			case "completed":
				return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400";
			case "cancelled":
				return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
			default:
				return "bg-gray-100 text-gray-800";
		}
	};

	return (
		<div className="space-y-6">
				<PageHeader
					title="My Jobs"
					description="Manage and track all your posted jobs"
					actions={
						<Button asChild>
							<Link href="/builder/post-job">
								<Plus className="mr-2 h-4 w-4" />
								Post a Job
							</Link>
						</Button>
					}
				/>

				{/* Filters */}
				<div className="flex flex-col gap-4 sm:flex-row">
					<div className="relative flex-1">
						<Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
						<Input
							placeholder="Search jobs..."
							value={searchTerm}
							onChange={(e) => setSearchTerm(e.target.value)}
							className="pl-9"
						/>
					</div>
					<Select value={statusFilter} onValueChange={setStatusFilter}>
						<SelectTrigger className="w-full sm:w-[180px]">
							<SelectValue placeholder="Filter by status" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="all">All Status</SelectItem>
							<SelectItem value="open">Open</SelectItem>
							<SelectItem value="in_progress">In Progress</SelectItem>
							<SelectItem value="completed">Completed</SelectItem>
							<SelectItem value="cancelled">Cancelled</SelectItem>
						</SelectContent>
					</Select>
				</div>

				{/* Jobs List */}
				{loading ? (
					<div className="space-y-4">
						{[1, 2, 3].map((i) => (
							<Skeleton key={i} className="h-32" />
						))}
					</div>
				) : filteredJobs.length === 0 ? (
					<Card>
						<CardContent className="py-12 text-center">
							<Briefcase className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
							<p className="mb-4 text-muted-foreground">
								{jobs.length === 0
									? "You haven't posted any jobs yet"
									: "No jobs match your filters"}
							</p>
							{jobs.length === 0 && (
								<Button asChild>
									<Link href="/builder/post-job">Post Your First Job</Link>
								</Button>
							)}
						</CardContent>
					</Card>
				) : (
					<div className="flex flex-col gap-4">
						{filteredJobs.map((job) => (
							<Link key={job.id} href={`/builder/jobs/${job.id}`}>
								<Card className="cursor-pointer transition-shadow hover:shadow-md">
									<CardContent className="p-6">
										<div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
											<div className="space-y-2">
												<div className="flex items-center gap-3">
													<h3 className="font-semibold text-foreground text-lg">
														{job.title}
													</h3>
													<span
														className={`rounded-full px-2 py-1 font-medium text-xs ${getStatusBadgeClasses(job.status)}`}
													>
														{job.status.replace("_", " ")}
													</span>
													{notificationCounts[job.id] > 0 && (
														<Badge variant="destructive" className="flex items-center gap-1 px-2 py-0.5 text-xs">
															<Bell className="h-3 w-3" />
															{notificationCounts[job.id]}
														</Badge>
													)}
												</div>
												<div className="flex flex-wrap items-center gap-4 text-muted-foreground text-sm">
													<span className="inline-flex items-center gap-1">
														<span className="font-medium">
															{TRADE_TYPE_LABELS[job.trade_type]}
														</span>
													</span>
													<span className="inline-flex items-center gap-1">
														<MapPin className="h-3 w-3" />
														{job.suburb || job.location}
														{job.state ? `, ${job.state}` : ""}
													</span>
													{job.start_date && (
														<span className="inline-flex items-center gap-1">
															<Calendar className="h-3 w-3" />
															{format(new Date(job.start_date), "MMM d, yyyy")}
														</span>
													)}
												</div>
												<p className="line-clamp-2 text-muted-foreground text-sm">
													{job.description}
												</p>
											</div>
											<div className="flex items-center gap-2">
												<Button variant="outline" size="sm">
													View Details
												</Button>
											</div>
										</div>
									</CardContent>
								</Card>
							</Link>
						))}
					</div>
				)}
			</div>
	);
}
