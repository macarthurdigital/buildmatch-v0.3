import { format } from "date-fns";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { JobData } from "@/app/(admin)/admin/types";

interface AdminJobsTabProps {
	jobs: JobData[];
	onUpdateStatus: (
		jobId: string,
		status: "open" | "in_progress" | "completed" | "cancelled",
	) => void;
}

function getStatusVariant(status: string) {
	return status === "open"
		? "default"
		: status === "in_progress"
			? "secondary"
			: status === "completed"
				? "outline"
				: "destructive";
}

export function AdminJobsTab({ jobs, onUpdateStatus }: AdminJobsTabProps) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>All Jobs</CardTitle>
			</CardHeader>
			<CardContent>
				{jobs.length === 0 ? (
					<div className="py-8 text-center text-muted-foreground">
						No jobs found
					</div>
				) : (
					<>
						{/* Accordion view for small screens */}
						<div className="min-w-0 md:hidden">
							<Accordion type="single" collapsible className="w-full rounded-md border">
								{jobs.map((job) => (
									<AccordionItem key={job.id} value={job.id}>
										<AccordionTrigger className="min-w-0 px-4">
											<div className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left">
												<span className="truncate font-medium">{job.title}</span>
												<Badge
													variant={getStatusVariant(job.status)}
													className="shrink-0"
												>
													{job.status.replace("_", " ")}
												</Badge>
											</div>
										</AccordionTrigger>
										<AccordionContent className="px-4 pb-4">
											<div className="space-y-2 text-sm">
												<div>
													<span className="text-muted-foreground">Trade:</span>{" "}
													<span className="capitalize">
														{job.trade_type.replace("_", " ")}
													</span>
												</div>
												<div>
													<span className="text-muted-foreground">Location:</span>{" "}
													<span className="wrap-break-word">{job.location}</span>
												</div>
												<div>
													<span className="text-muted-foreground">Builder:</span>{" "}
													{job.builder_name}
												</div>
												<div>
													<span className="text-muted-foreground">Budget:</span>{" "}
													{job.budget_min && job.budget_max
														? `$${job.budget_min.toLocaleString()} - $${job.budget_max.toLocaleString()}`
														: "—"}
												</div>
												<div>
													<span className="text-muted-foreground">Posted:</span>{" "}
													{format(new Date(job.created_at), "dd MMM yyyy")}
												</div>
												<div className="pt-2">
													<span className="text-muted-foreground text-xs">
														Change status:
													</span>
													<Select
														value={job.status}
														onValueChange={(
															value:
																| "open"
																| "in_progress"
																| "completed"
																| "cancelled",
														) => onUpdateStatus(job.id, value)}
													>
														<SelectTrigger className="mt-1 w-full">
															<SelectValue />
														</SelectTrigger>
														<SelectContent>
															<SelectItem value="open">Open</SelectItem>
															<SelectItem value="in_progress">
																In Progress
															</SelectItem>
															<SelectItem value="completed">Completed</SelectItem>
															<SelectItem value="cancelled">Cancelled</SelectItem>
														</SelectContent>
													</Select>
												</div>
											</div>
										</AccordionContent>
									</AccordionItem>
								))}
							</Accordion>
						</div>

						{/* Table view for medium screens and up */}
						<div className="hidden overflow-x-auto rounded-md border md:block">
							<Table className="min-w-[900px]">
								<TableHeader>
									<TableRow>
										<TableHead className="min-w-[150px]">Job Title</TableHead>
										<TableHead className="min-w-[100px]">Trade</TableHead>
										<TableHead className="min-w-[150px]">Location</TableHead>
										<TableHead className="min-w-[120px]">Builder</TableHead>
										<TableHead className="min-w-[150px]">Budget</TableHead>
										<TableHead className="min-w-[100px]">Status</TableHead>
										<TableHead className="min-w-[120px]">Posted</TableHead>
										<TableHead className="min-w-[140px]">Actions</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{jobs.map((job) => (
										<TableRow key={job.id}>
											<TableCell className="font-medium">
												<div className="truncate">{job.title}</div>
											</TableCell>
											<TableCell className="capitalize">
												{job.trade_type.replace("_", " ")}
											</TableCell>
											<TableCell>
												<div className="truncate">{job.location}</div>
											</TableCell>
											<TableCell>
												<div className="truncate">{job.builder_name}</div>
											</TableCell>
											<TableCell>
												{job.budget_min && job.budget_max
													? `$${job.budget_min.toLocaleString()} - $${job.budget_max.toLocaleString()}`
													: "-"}
											</TableCell>
											<TableCell>
												<Badge variant={getStatusVariant(job.status)}>
													{job.status.replace("_", " ")}
												</Badge>
											</TableCell>
											<TableCell>
												{format(new Date(job.created_at), "dd MMM yyyy")}
											</TableCell>
											<TableCell>
												<Select
													value={job.status}
													onValueChange={(
														value:
															| "open"
															| "in_progress"
															| "completed"
															| "cancelled",
													) => onUpdateStatus(job.id, value)}
												>
													<SelectTrigger className="w-full min-w-[120px]">
														<SelectValue />
													</SelectTrigger>
													<SelectContent>
														<SelectItem value="open">Open</SelectItem>
														<SelectItem value="in_progress">
															In Progress
														</SelectItem>
														<SelectItem value="completed">Completed</SelectItem>
														<SelectItem value="cancelled">Cancelled</SelectItem>
													</SelectContent>
												</Select>
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>
					</>
				)}
			</CardContent>
		</Card>
	);
}
