import { format } from "date-fns";
import { MessageCircleQuestion, Minimize2, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useSupportMessages, useSupportTickets } from "@/hooks/useSupportChat";

export function SupportChatWidget() {
	const [isOpen, setIsOpen] = useState(false);
	const [isMinimized, setIsMinimized] = useState(false);
	const [newMessage, setNewMessage] = useState("");
	const [newTicketSubject, setNewTicketSubject] = useState("");
	const [showNewTicketForm, setShowNewTicketForm] = useState(false);
	const messagesEndRef = useRef<HTMLDivElement>(null);
	const { profile } = useAuth();

	const {
		tickets,
		loading: ticketsLoading,
		createTicket,
		getActiveTicket,
	} = useSupportTickets();
	const activeTicket = getActiveTicket();
	const {
		messages,
		loading: messagesLoading,
		sendMessage,
	} = useSupportMessages(activeTicket?.id || null);

	const scrollToBottom = () => {
		messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
	};

	useEffect(() => {
		if (isOpen && !isMinimized) {
			scrollToBottom();
		}
	}, [messages, isOpen, isMinimized]);

	// Open widget when "Contact Support" is triggered from elsewhere (e.g. EscalationBanner on job pages)
	useEffect(() => {
		const openChat = () => {
			setIsOpen(true);
			setIsMinimized(false);
		};
		window.addEventListener("open-support-chat", openChat);
		return () => window.removeEventListener("open-support-chat", openChat);
	}, []);

	const handleSendMessage = async () => {
		if (!newMessage.trim()) return;
		await sendMessage(newMessage);
		setNewMessage("");
	};

	const handleCreateTicket = async () => {
		if (!newTicketSubject.trim() || !newMessage.trim()) return;
		const ticketId = await createTicket(newTicketSubject, newMessage);
		if (ticketId) {
			setNewTicketSubject("");
			setNewMessage("");
			setShowNewTicketForm(false);
		}
	};

	const handleKeyPress = (e: React.KeyboardEvent) => {
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			if (activeTicket) {
				handleSendMessage();
			} else if (showNewTicketForm) {
				handleCreateTicket();
			}
		}
	};

	// Count unread admin messages
	const unreadCount = messages.filter(
		(m) => m.sender_type === "admin" && !m.read_at,
	).length;

	if (!profile) return null;

	return (
		<div className="fixed right-3 bottom-3 z-50 sm:right-4 sm:bottom-4" style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px) + 0.75rem)' }}>
			{/* Chat Window */}
			{isOpen && !isMinimized && (
				<div className="mb-4 h-[85vh] max-h-[600px] w-[calc(100vw-1.5rem)] overflow-hidden rounded-lg border bg-background shadow-xl sm:mb-4 sm:h-auto sm:max-h-none sm:w-96">
					{/* Header */}
					<div className="flex items-center justify-between bg-primary p-3 text-primary-foreground">
						<div className="flex items-center gap-2">
							<MessageCircleQuestion className="h-5 w-5" />
							<span className="font-medium">Support Chat</span>
						</div>
						<div className="flex items-center gap-1">
							<Button
								variant="ghost"
								size="icon"
								className="h-8 w-8 min-h-[44px] min-w-[44px] text-primary-foreground hover:bg-primary/80 sm:h-7 sm:w-7 sm:min-h-0 sm:min-w-0"
								onClick={() => setIsMinimized(true)}
							>
								<Minimize2 className="h-4 w-4" />
							</Button>
							<Button
								variant="ghost"
								size="icon"
								className="h-8 w-8 min-h-[44px] min-w-[44px] text-primary-foreground hover:bg-primary/80 sm:h-7 sm:w-7 sm:min-h-0 sm:min-w-0"
								onClick={() => setIsOpen(false)}
							>
								<X className="h-4 w-4" />
							</Button>
						</div>
					</div>

					{/* Content */}
					<div className="h-[calc(85vh-4rem)] sm:h-80">
						{ticketsLoading ? (
							<div className="flex h-full items-center justify-center">
								<p className="text-muted-foreground">Loading...</p>
							</div>
						) : !activeTicket && !showNewTicketForm ? (
							<div className="flex h-full flex-col items-center justify-center p-4 text-center">
								<MessageCircleQuestion className="mb-4 h-12 w-12 text-muted-foreground" />
								<h3 className="mb-2 font-medium">Need Help?</h3>
								<p className="mb-4 text-muted-foreground text-sm">
									Start a conversation with our support team. We're here to
									help!
								</p>
								<Button onClick={() => setShowNewTicketForm(true)}>
									Start Conversation
								</Button>

								{tickets.length > 0 && (
									<div className="mt-4 w-full">
										<p className="mb-2 text-muted-foreground text-xs">
											Previous conversations:
										</p>
										<div className="max-h-24 space-y-1 overflow-y-auto">
											{tickets.slice(0, 3).map((ticket) => (
												<div
													key={ticket.id}
													className="flex items-center justify-between rounded bg-muted p-2 text-xs"
												>
													<span className="flex-1 truncate">
														{ticket.subject}
													</span>
													<Badge
														variant={
															ticket.status === "resolved"
																? "secondary"
																: "outline"
														}
														className="ml-2 text-xs"
													>
														{ticket.status}
													</Badge>
												</div>
											))}
										</div>
									</div>
								)}
							</div>
						) : showNewTicketForm && !activeTicket ? (
							<div className="space-y-3 p-4">
								<div>
									<label className="mb-1 block font-medium text-sm">
										Subject
									</label>
									<Input
										placeholder="What do you need help with?"
										value={newTicketSubject}
										onChange={(e) => setNewTicketSubject(e.target.value)}
									/>
								</div>
								<div>
									<label className="mb-1 block font-medium text-sm">
										Message
									</label>
									<Textarea
										placeholder="Describe your issue..."
										value={newMessage}
										onChange={(e) => setNewMessage(e.target.value)}
										onKeyPress={handleKeyPress}
										rows={4}
									/>
								</div>
								<div className="flex gap-2">
									<Button
										variant="outline"
										onClick={() => setShowNewTicketForm(false)}
										className="flex-1"
									>
										Cancel
									</Button>
									<Button
										onClick={handleCreateTicket}
										className="flex-1"
										disabled={!newTicketSubject.trim() || !newMessage.trim()}
									>
										Send
									</Button>
								</div>
							</div>
						) : (
							<>
								{/* Ticket header */}
								{activeTicket && (
									<div className="border-b bg-muted p-2">
										<p className="truncate font-medium text-sm">
											{activeTicket.subject}
										</p>
										<Badge variant="outline" className="mt-1 text-xs">
											{activeTicket.status}
										</Badge>
									</div>
								)}

								{/* Messages */}
								<ScrollArea className="h-52 p-3">
									{messagesLoading ? (
										<div className="flex h-full items-center justify-center">
											<p className="text-muted-foreground text-sm">
												Loading messages...
											</p>
										</div>
									) : messages.length === 0 ? (
										<p className="text-center text-muted-foreground text-sm">
											No messages yet
										</p>
									) : (
										<div className="space-y-3">
											{messages.map((message) => (
												<div
													key={message.id}
													className={`flex ${message.sender_type === "user" ? "justify-end" : "justify-start"}`}
												>
													<div
														className={`max-w-[80%] rounded-lg px-3 py-2 ${
															message.sender_type === "user"
																? "bg-primary text-primary-foreground"
																: "bg-muted"
														}`}
													>
														<p className="whitespace-pre-wrap break-words text-sm">
															{message.content}
														</p>
														<p
															className={`mt-1 text-xs ${
																message.sender_type === "user"
																	? "text-primary-foreground/70"
																	: "text-muted-foreground"
															}`}
														>
															{format(new Date(message.created_at), "HH:mm")}
														</p>
													</div>
												</div>
											))}
											<div ref={messagesEndRef} />
										</div>
									)}
								</ScrollArea>

								{/* Input */}
								{activeTicket &&
									activeTicket.status !== "closed" &&
									activeTicket.status !== "resolved" && (
										<div className="border-t p-2">
											<div className="flex gap-2">
												<Input
													placeholder="Type a message..."
													value={newMessage}
													onChange={(e) => setNewMessage(e.target.value)}
													onKeyPress={handleKeyPress}
													className="flex-1"
												/>
												<Button
													size="icon"
													onClick={handleSendMessage}
													disabled={!newMessage.trim()}
												>
													<Send className="h-4 w-4" />
												</Button>
											</div>
										</div>
									)}

								{activeTicket &&
									(activeTicket.status === "closed" ||
										activeTicket.status === "resolved") && (
										<div className="border-t bg-muted p-3 text-center">
											<p className="mb-2 text-muted-foreground text-sm">
												This conversation is {activeTicket.status}.
											</p>
											<Button
												size="sm"
												variant="outline"
												onClick={() => setShowNewTicketForm(true)}
											>
												Start New Conversation
											</Button>
										</div>
									)}
							</>
						)}
					</div>
				</div>
			)}

			{/* Minimized state */}
			{isOpen && isMinimized && (
				<div
					className="mb-4 w-64 cursor-pointer rounded-lg border bg-background p-3 shadow-lg transition-colors hover:bg-muted/50"
					onClick={() => setIsMinimized(false)}
				>
					<div className="flex items-center justify-between">
						<div className="flex items-center gap-2">
							<MessageCircleQuestion className="h-5 w-5 text-primary" />
							<span className="font-medium text-sm">Support Chat</span>
							{unreadCount > 0 && (
								<Badge
									variant="destructive"
									className="flex h-5 w-5 items-center justify-center rounded-full p-0 text-xs"
								>
									{unreadCount}
								</Badge>
							)}
						</div>
						<Button
							variant="ghost"
							size="icon"
							className="h-6 w-6"
							onClick={(e) => {
								e.stopPropagation();
								setIsOpen(false);
							}}
						>
							<X className="h-4 w-4" />
						</Button>
					</div>
				</div>
			)}

			{/* Toggle Button */}
			<Button
				size="lg"
				className="relative h-14 w-14 min-h-[56px] min-w-[56px] rounded-full shadow-lg"
				onClick={() => {
					setIsOpen(!isOpen);
					setIsMinimized(false);
				}}
			>
				{isOpen ? (
					<X className="h-6 w-6" />
				) : (
					<>
						<MessageCircleQuestion className="h-6 w-6" />
						{unreadCount > 0 && (
							<span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground text-xs">
								{unreadCount}
							</span>
						)}
					</>
				)}
			</Button>
		</div>
	);
}
