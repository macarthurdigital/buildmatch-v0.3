"use client";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useConversations, useMessages } from "@/hooks/useChat";
import { cn } from "@/lib/utils";
import ConversationList from "./ConversationList";
import MessageInput from "./MessageInput";
import MessageList from "./MessageList";

interface ChatWindowProps {
	initialConversationId?: string;
}

export default function ChatWindow({ initialConversationId }: ChatWindowProps) {
	const { profile } = useAuth();
	const router = useRouter();
	const pathname = usePathname();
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

	const selectedConversation = conversations.find((c) => c.id === selectedId);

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
		router.replace(`${pathname}?conversation=${id}`);
	};

	const handleBack = () => {
		setShowList(true);
		setSelectedId(null);
		router.replace(pathname);
	};

	return (
		<Card className="flex h-[600px] overflow-hidden">
			{/* Conversation List */}
			<div
				className={cn(
					"flex w-full flex-col border-r md:w-80",
					!showList && "hidden md:flex",
				)}
			>
				<div className="border-b p-4">
					<h2 className="flex items-center gap-2 font-semibold">
						<MessageSquare className="h-5 w-5" />
						Messages
					</h2>
				</div>
				<div className="flex-1 overflow-hidden">
					<ConversationList
						conversations={conversations}
						selectedId={selectedId}
						onSelect={handleSelectConversation}
						loading={convoLoading}
					/>
				</div>
			</div>

			{/* Message Area */}
			<div className={cn("flex flex-1 flex-col", showList && "hidden md:flex")}>
				{selectedConversation ? (
					<>
						{/* Header */}
						<div className="flex items-center gap-3 border-b p-4">
							<Button
								variant="ghost"
								size="icon"
								className="md:hidden"
								onClick={handleBack}
							>
								<ArrowLeft className="h-4 w-4" />
							</Button>
							<div>
								<h3 className="font-medium">
									{selectedConversation.other_user?.full_name || "Unknown User"}
								</h3>
								{selectedConversation.other_user?.company_name && (
									<p className="text-muted-foreground text-sm">
										{selectedConversation.other_user.company_name}
									</p>
								)}
								{selectedConversation.job && (
									<p
										className="cursor-pointer text-primary text-xs hover:underline"
										onClick={() => {
											const base =
												profile?.role === "builder"
													? "builder"
													: "subcontractor";
											router.push(
												`/${base}/jobs/${selectedConversation.job!.id}`,
											);
										}}
									>
										Re: {selectedConversation.job.title}
									</p>
								)}
							</div>
						</div>

						{/* Messages */}
						<MessageList
							messages={messages}
							currentUserId={profile?.id || ""}
							loading={msgLoading}
						/>

						{/* Input */}
						<MessageInput onSend={sendMessage} />
					</>
				) : (
					<div className="flex flex-1 items-center justify-center p-4 text-center">
						<div>
							<MessageSquare className="mx-auto mb-3 h-12 w-12 text-muted-foreground/50" />
							<p className="text-muted-foreground">Select a conversation</p>
							<p className="mt-1 text-muted-foreground/70 text-sm">
								Choose a conversation from the list to start messaging
							</p>
						</div>
					</div>
				)}
			</div>
		</Card>
	);
}
