import { ArrowLeft, MessageSquare, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/hooks/useAuth";
import { type Conversation, useConversations, useMessages } from "@/hooks/useChat";
import { cn } from "@/lib/utils";
import ConversationList from "./ConversationList";
import MessageInput from "./MessageInput";
import MessageList from "./MessageList";

interface ChatWindowProps {
	initialConversationId?: string;
}

export default function ChatWindow({ initialConversationId }: ChatWindowProps) {
	const { profile } = useAuth();
	const { conversations, loading: convoLoading, refetch } = useConversations();
	const [selectedId, setSelectedId] = useState<string | null>(
		initialConversationId || null,
	);
	const {
		messages,
		loading: msgLoading,
		sendMessage,
	} = useMessages(selectedId);
	const [showList, setShowList] = useState(true);
	const [searchQuery, setSearchQuery] = useState("");

	const selectedConversation = conversations.find((c) => c.id === selectedId);

	// Filter conversations by search query
	const filteredConversations = conversations.filter((conv) => {
		if (!searchQuery) return true;
		const query = searchQuery.toLowerCase();
		return (
			conv.other_user?.full_name?.toLowerCase().includes(query) ||
			conv.other_user?.company_name?.toLowerCase().includes(query) ||
			conv.job?.title?.toLowerCase().includes(query) ||
			conv.last_message?.content?.toLowerCase().includes(query)
		);
	});

	useEffect(() => {
		if (initialConversationId) {
			setSelectedId(initialConversationId);
			setShowList(false);
		}
	}, [initialConversationId]);

	// Refetch conversations when messages change
	useEffect(() => {
		if (messages.length > 0) {
			refetch();
		}
	}, [messages.length, refetch]);

	const handleSelectConversation = (id: string) => {
		setSelectedId(id);
		setShowList(false);
	};

	const handleBack = () => {
		setShowList(true);
		setSelectedId(null);
	};

	return (
		<div className="flex h-full w-full min-w-0 overflow-hidden rounded-lg border bg-card shadow-sm">
			{/* Conversation List Sidebar */}
			<div
				className={cn(
					"flex w-full min-w-0 flex-col border-r bg-muted/30 transition-all md:w-80 md:shrink-0",
					!showList && "hidden md:flex",
				)}
			>
				{/* Header */}
				<div className="border-b bg-card p-4">
					<div className="mb-3 flex items-center justify-between">
						<h2 className="flex items-center gap-2 font-semibold text-lg">
							<MessageSquare className="h-5 w-5" />
							Messages
						</h2>
					</div>
					<div className="relative">
						<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
						<Input
							placeholder="Search conversations..."
							value={searchQuery}
							onChange={(e) => setSearchQuery(e.target.value)}
							className="pl-9"
						/>
					</div>
				</div>

				{/* Conversation List */}
				<div className="flex min-w-0 flex-1 flex-col overflow-hidden">
					{filteredConversations.length === 0 && !convoLoading ? (
						<div className="flex h-full flex-col items-center justify-center p-4 text-center">
							<MessageSquare className="mb-2 h-10 w-10 text-muted-foreground/50" />
							<p className="text-muted-foreground text-sm">No conversations found</p>
							{searchQuery && (
								<p className="mt-1 text-muted-foreground/70 text-xs">
									Try a different search term
								</p>
							)}
						</div>
					) : (
						<ConversationList
							conversations={filteredConversations}
							selectedId={selectedId}
							onSelect={handleSelectConversation}
							loading={convoLoading}
							userRole={profile?.role === "builder" ? "builder" : "subcontractor"}
						/>
					)}
				</div>
			</div>

			{/* Message Area */}
			<div
				className={cn(
					"flex flex-1 flex-col bg-background",
					showList && "hidden md:flex",
				)}
			>
				{selectedConversation ? (
					<>
						{/* Chat Header */}
						<div className="flex items-center gap-3 border-b bg-card p-4">
							<Button
								variant="ghost"
								size="icon"
								className="md:hidden"
								onClick={handleBack}
							>
								<ArrowLeft className="h-5 w-5" />
							</Button>
							<div className="min-w-0 flex-1">
								<h3 className="truncate font-semibold">
									{selectedConversation.other_user?.full_name || "Unknown User"}
								</h3>
								<div className="flex items-center gap-2">
									{selectedConversation.other_user?.company_name && (
										<p className="truncate text-muted-foreground text-sm">
											{selectedConversation.other_user.company_name}
										</p>
									)}
									{selectedConversation.job && (
										<>
											{selectedConversation.other_user?.company_name && (
												<span className="text-muted-foreground">•</span>
											)}
											<Link
												href={
													profile?.role === "builder"
														? `/builder/jobs/${selectedConversation.job.id}`
														: `/subcontractor/jobs/${selectedConversation.job.id}`
												}
												className="truncate text-primary text-sm font-medium hover:underline"
											>
												{selectedConversation.job.title}
											</Link>
										</>
									)}
								</div>
							</div>
						</div>

						<Separator />

						{/* Messages */}
						<MessageList
							messages={messages}
							currentUserId={profile?.id || ""}
							loading={msgLoading}
						/>

						<Separator />

						{/* Input */}
						<MessageInput onSend={sendMessage} />
					</>
				) : (
					<div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
						<div className="max-w-sm">
							<div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
								<MessageSquare className="h-8 w-8 text-muted-foreground/50" />
							</div>
							<h3 className="mb-2 font-semibold text-lg">No conversation selected</h3>
							<p className="text-muted-foreground text-sm">
								Choose a conversation from the list to start messaging, or start a
								new conversation from a job or bid.
							</p>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
