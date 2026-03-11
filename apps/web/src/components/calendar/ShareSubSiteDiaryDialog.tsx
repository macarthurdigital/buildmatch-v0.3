"use client";
import { addDays, endOfWeek, format, startOfWeek } from "date-fns";
import {
	Calendar as CalendarIcon,
	Check,
	Copy,
	Download,
	Link,
	Loader2,
	Mail,
	Share2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface ShareSubSiteDiaryDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

interface JobOption {
	id: string;
	title: string;
}

export default function ShareSubSiteDiaryDialog({
	open,
	onOpenChange,
}: ShareSubSiteDiaryDialogProps) {
	const { profile } = useAuth();
	const { toast } = useToast();

	const [jobs, setJobs] = useState<JobOption[]>([]);
	const [selectedJobId, setSelectedJobId] = useState("");
	const [startDate, setStartDate] = useState<Date | undefined>(
		startOfWeek(new Date(), { weekStartsOn: 1 }),
	);
	const [endDate, setEndDate] = useState<Date | undefined>(
		endOfWeek(new Date(), { weekStartsOn: 1 }),
	);
	const [clientName, setClientName] = useState("");
	const [clientEmail, setClientEmail] = useState("");
	const [shareLink, setShareLink] = useState("");
	const [loading, setLoading] = useState(false);
	const [copied, setCopied] = useState(false);

	// Fetch subcontractor's accepted jobs
	useEffect(() => {
		if (!profile?.id || !open) return;

		const fetchJobs = async () => {
			const { data: bids } = await supabase
				.from("bids")
				.select("job:jobs(id, title)")
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted");

			const assignedJobs = (bids || [])
				.filter((b) => b.job)
				.map((b) => ({ id: b.job!.id, title: b.job!.title }));
			setJobs(assignedJobs);
			if (assignedJobs.length === 1) setSelectedJobId(assignedJobs[0].id);
		};

		fetchJobs();
	}, [profile?.id, open]);

	useEffect(() => {
		if (open) {
			setShareLink("");
			setCopied(false);
			setClientName("");
			setClientEmail("");
		}
	}, [open]);

	useEffect(() => {
		setShareLink("");
		setCopied(false);
	}, [startDate, endDate, selectedJobId]);

	const handleQuickSelect = (option: string) => {
		const today = new Date();
		switch (option) {
			case "this-week":
				setStartDate(startOfWeek(today, { weekStartsOn: 1 }));
				setEndDate(endOfWeek(today, { weekStartsOn: 1 }));
				break;
			case "last-week": {
				const lastWeekStart = addDays(
					startOfWeek(today, { weekStartsOn: 1 }),
					-7,
				);
				setStartDate(lastWeekStart);
				setEndDate(addDays(lastWeekStart, 6));
				break;
			}
			case "last-7-days":
				setStartDate(addDays(today, -6));
				setEndDate(today);
				break;
			case "last-14-days":
				setStartDate(addDays(today, -13));
				setEndDate(today);
				break;
			case "last-30-days":
				setStartDate(addDays(today, -29));
				setEndDate(today);
				break;
		}
	};

	const handleGenerateLink = async () => {
		if (!selectedJobId || !startDate || !endDate || !profile?.id) {
			toast({
				title: "Missing information",
				description: "Please select a job and date range",
				variant: "destructive",
			});
			return;
		}

		setLoading(true);
		try {
			const { data, error } = await supabase
				.from("sub_site_diary_shares")
				.insert({
					job_id: selectedJobId,
					subcontractor_id: profile.id,
					start_date: format(startDate, "yyyy-MM-dd"),
					end_date: format(endDate, "yyyy-MM-dd"),
					client_name: clientName || null,
					client_email: clientEmail || null,
				})
				.select("share_token")
				.single();

			if (error) throw error;

			const shareUrl = `${window.location.origin}/site-diary/sub/${data.share_token}`;
			setShareLink(shareUrl);
			toast({ title: "Share link generated!" });
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	const handleCopyLink = async () => {
		try {
			await navigator.clipboard.writeText(shareLink);
			setCopied(true);
			toast({ title: "Link copied to clipboard!" });
			setTimeout(() => setCopied(false), 2000);
		} catch {
			toast({ title: "Failed to copy", variant: "destructive" });
		}
	};

	const handleSendEmail = async () => {
		if (!clientEmail) {
			toast({ title: "Email required", variant: "destructive" });
			return;
		}

		setLoading(true);
		try {
			const jobName = jobs.find((j) => j.id === selectedJobId)?.title || "Job";
			const dateRange = `${format(startDate!, "MMM d")} - ${format(endDate!, "MMM d, yyyy")}`;

			const { error } = await supabase.functions.invoke("send-email", {
				body: {
					to: clientEmail,
					subject: `Site Diary Report: ${jobName} (${dateRange})`,
					html: `
            <h1>Site Diary Report</h1>
            <p>Hi${clientName ? ` ${clientName}` : ""},</p>
            <p>Please find the site diary report for <strong>${jobName}</strong> for the period ${dateRange}.</p>
            <p><a href="${shareLink}" style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 6px;">View Site Diary</a></p>
            <p>Or copy this link: ${shareLink}</p>
            <p>Best regards,<br/>${profile?.full_name || "Subcontractor"}</p>
          `,
				},
			});

			if (error) throw error;
			toast({ title: "Email sent successfully!" });
		} catch (error: any) {
			toast({
				title: "Email failed",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[500px]">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<Share2 className="h-5 w-5" />
						Share Site Diary
					</DialogTitle>
					<DialogDescription>
						Share site diary entries for a specific date range.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4 py-4">
					{/* Job Selection */}
					<div className="space-y-2">
						<Label>Job</Label>
						<Select value={selectedJobId} onValueChange={setSelectedJobId}>
							<SelectTrigger>
								<SelectValue placeholder="Select a job" />
							</SelectTrigger>
							<SelectContent>
								{jobs.map((job) => (
									<SelectItem key={job.id} value={job.id}>
										{job.title}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					{/* Quick Date Select */}
					<div className="space-y-2">
						<Label>Quick Select</Label>
						<div className="flex flex-wrap gap-2">
							{[
								{ value: "this-week", label: "This Week" },
								{ value: "last-week", label: "Last Week" },
								{ value: "last-7-days", label: "Last 7 Days" },
								{ value: "last-14-days", label: "Last 14 Days" },
								{ value: "last-30-days", label: "Last 30 Days" },
							].map((option) => (
								<Button
									key={option.value}
									type="button"
									variant="outline"
									size="sm"
									onClick={() => handleQuickSelect(option.value)}
								>
									{option.label}
								</Button>
							))}
						</div>
					</div>

					{/* Date Range */}
					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label>Start Date</Label>
							<Popover>
								<PopoverTrigger asChild>
									<Button
										variant="outline"
										className={cn(
											"w-full justify-start text-left font-normal",
											!startDate && "text-muted-foreground",
										)}
									>
										<CalendarIcon className="mr-2 h-4 w-4" />
										{startDate ? format(startDate, "PPP") : "Select date"}
									</Button>
								</PopoverTrigger>
								<PopoverContent className="w-auto p-0" align="start">
									<Calendar
										mode="single"
										selected={startDate}
										onSelect={setStartDate}
										initialFocus
										className="pointer-events-auto p-3"
									/>
								</PopoverContent>
							</Popover>
						</div>
						<div className="space-y-2">
							<Label>End Date</Label>
							<Popover>
								<PopoverTrigger asChild>
									<Button
										variant="outline"
										className={cn(
											"w-full justify-start text-left font-normal",
											!endDate && "text-muted-foreground",
										)}
									>
										<CalendarIcon className="mr-2 h-4 w-4" />
										{endDate ? format(endDate, "PPP") : "Select date"}
									</Button>
								</PopoverTrigger>
								<PopoverContent className="w-auto p-0" align="start">
									<Calendar
										mode="single"
										selected={endDate}
										onSelect={setEndDate}
										disabled={(d) => (startDate ? d < startDate : false)}
										initialFocus
										className="pointer-events-auto p-3"
									/>
								</PopoverContent>
							</Popover>
						</div>
					</div>

					{/* Client Details */}
					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label>Name (optional)</Label>
							<Input
								value={clientName}
								onChange={(e) => setClientName(e.target.value)}
								placeholder="Recipient name"
							/>
						</div>
						<div className="space-y-2">
							<Label>Email (for sending)</Label>
							<Input
								type="email"
								value={clientEmail}
								onChange={(e) => setClientEmail(e.target.value)}
								placeholder="recipient@example.com"
							/>
						</div>
					</div>

					{/* Generate Link */}
					{!shareLink && (
						<Button
							onClick={handleGenerateLink}
							disabled={!selectedJobId || !startDate || !endDate || loading}
							className="w-full"
						>
							{loading ? (
								<>
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
									Generating...
								</>
							) : (
								<>
									<Link className="mr-2 h-4 w-4" />
									Generate Share Link
								</>
							)}
						</Button>
					)}

					{/* Share Options */}
					{shareLink && (
						<div className="space-y-4 rounded-lg bg-muted/50 p-4">
							<div className="space-y-2">
								<Label>Share Link</Label>
								<div className="flex gap-2">
									<Input value={shareLink} readOnly className="text-sm" />
									<Button
										variant="outline"
										size="icon"
										onClick={handleCopyLink}
									>
										{copied ? (
											<Check className="h-4 w-4 text-green-500" />
										) : (
											<Copy className="h-4 w-4" />
										)}
									</Button>
								</div>
							</div>

							<div className="flex gap-2">
								<Button
									className="flex-1"
									onClick={handleSendEmail}
									disabled={!clientEmail || loading}
								>
									{loading ? (
										<Loader2 className="mr-2 h-4 w-4 animate-spin" />
									) : (
										<Mail className="mr-2 h-4 w-4" />
									)}
									Send Email
								</Button>
							</div>
						</div>
					)}
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						Close
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
