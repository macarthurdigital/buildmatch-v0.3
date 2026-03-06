import { formatDistanceToNow } from "date-fns";
import { MessageSquare } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import type { Conversation } from "@/hooks/useChat";
import { cn } from "@/lib/utils";
import { BuilderProfileLink } from "@/components/profile/BuilderProfileLink";
import { SubcontractorProfileLink } from "@/components/profile/SubcontractorProfileLink";

interface ConversationListProps {
	conversations: Conversation[];
	selectedId: string | null;
	onSelect: (id: string) => void;
	loading?: boolean;
	userRole?: "builder" | "subcontractor";
}

export default function ConversationList({
	conversations,
	selectedId,
	onSelect,
	loading,
	userRole,
}: ConversationListProps) {
	if (loading) {
		return (
			<div className="space-y-2 p-2">
				{[1, 2, 3].map((i) => (
					<div key={i} className="space-y-2 p-3">
						<Skeleton className="h-4 w-3/4" />
						<Skeleton className="h-3 w-1/2" />
					</div>
				))}
			</div>
		);
	}

	if (conversations.length === 0) {
		return (
			<div className="flex h-48 flex-col items-center justify-center p-4 text-center">
				<MessageSquare className="mb-2 h-10 w-10 text-muted-foreground/50" />
				<p className="text-muted-foreground text-sm">No conversations yet</p>
				<p className="mt-1 text-muted-foreground/70 text-xs">
					Start a conversation from a job or bid
				</p>
			</div>
		);
	}

	return (
		<ScrollArea className="h-full min-w-0">
			<div className="min-w-0 p-2">
				{conversations.length === 0 ? (
					<div className="flex h-48 flex-col items-center justify-center p-4 text-center">
						<MessageSquare className="mb-2 h-10 w-10 text-muted-foreground/50" />
						<p className="text-muted-foreground text-sm">No conversations found</p>
					</div>
				) : (
					<div className="space-y-1">
						{conversations.map((conv) => (
							<button
								key={conv.id}
								onClick={() => onSelect(conv.id)}
								className={cn(
									"flex w-full min-w-0 flex-col rounded-lg p-3 text-left transition-all",
									"hover:bg-accent/50 focus:bg-accent/50 focus:outline-none",
									selectedId === conv.id &&
										"bg-accent shadow-sm ring-2 ring-primary/20",
								)}
							>
								<div className="flex min-w-0 items-start justify-between gap-2">
									<div className="min-w-0 flex-1 overflow-hidden">
										<div className="flex min-w-0 items-center gap-2">
											{conv.other_user?.id && userRole ? (
												userRole === "builder" ? (
													<SubcontractorProfileLink
														profileId={conv.other_user.id}
														displayName={
															conv.other_user.full_name || "Unknown User"
														}
														companyName={conv.other_user.company_name}
														className={cn(
															"block truncate font-medium",
															selectedId === conv.id && "font-semibold",
														)}
													/>
												) : (
													<BuilderProfileLink
														profileId={conv.other_user.id}
														displayName={
															conv.other_user.full_name || "Unknown User"
														}
														companyName={conv.other_user.company_name}
														className={cn(
															"block truncate font-medium",
															selectedId === conv.id && "font-semibold",
														)}
													/>
												)
											) : (
												<span
													className={cn(
														"block truncate font-medium",
														selectedId === conv.id && "font-semibold",
													)}
												>
													{conv.other_user?.full_name || "Unknown User"}
												</span>
											)}
											{(conv.unread_count ?? 0) > 0 && (
												<Badge
													variant="default"
													className="h-5 shrink-0 min-w-5 px-1.5 text-xs font-semibold"
												>
													{conv.unread_count && conv.unread_count > 99 ? "99+" : conv.unread_count}
												</Badge>
											)}
										</div>
										{conv.other_user?.company_name && (
											<p className="truncate text-muted-foreground text-xs">
												{conv.other_user.id && userRole ? (
													userRole === "builder" ? (
														<SubcontractorProfileLink
															profileId={conv.other_user.id}
															displayName={conv.other_user.company_name}
															className="text-muted-foreground hover:text-primary text-xs"
														/>
													) : (
														<BuilderProfileLink
															profileId={conv.other_user.id}
															displayName={conv.other_user.company_name}
															className="text-muted-foreground hover:text-primary text-xs"
														/>
													)
												) : (
													conv.other_user.company_name
												)}
											</p>
										)}
										{conv.job && (
											userRole ? (
												<Link
													href={
														userRole === "builder"
															? `/builder/jobs/${conv.job.id}`
															: `/subcontractor/jobs/${conv.job.id}`
													}
													onClick={(e) => e.stopPropagation()}
													className="mt-0.5 block truncate text-primary text-xs font-medium hover:underline"
												>
													{conv.job.title}
												</Link>
											) : (
												<p className="mt-0.5 truncate text-primary text-xs font-medium">
													{conv.job.title}
												</p>
											)
										)}
									</div>
									{conv.last_message && (
										<span className="shrink-0 whitespace-nowrap text-muted-foreground text-xs">
											{formatDistanceToNow(new Date(conv.last_message.created_at), {
												addSuffix: false,
											})}
										</span>
									)}
								</div>
								{conv.last_message && (
									<p
										className={cn(
											"mt-1.5 min-w-0 truncate text-sm",
											selectedId === conv.id
												? "text-foreground"
												: "text-muted-foreground",
											(conv.unread_count ?? 0) > 0 && "font-medium",
										)}
									>
										{conv.last_message.content}
									</p>
								)}
							</button>
						))}
					</div>
				)}
			</div>
		</ScrollArea>
	);
}
