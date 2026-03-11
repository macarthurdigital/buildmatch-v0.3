"use client";

import { format, isSameDay, isToday, isYesterday } from "date-fns";
import {
	File,
	Image as ImageIcon,
	Loader2,
	MessageCircleQuestion,
	Minimize2,
	Paperclip,
	Send,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useSupportMessages, useSupportTickets, type SupportMessage } from "@/hooks/useSupportChat";
import { supabase } from "@/integrations/supabase/client";
import { FILE_VALIDATION_CONFIG, validateFile } from "@/lib/fileValidation";

const ALLOWED_MIME_TYPES = FILE_VALIDATION_CONFIG.attachments.allowedTypes;

export function SupportChatWidget() {
	const [isOpen, setIsOpen] = useState(false);
	const [isMinimized, setIsMinimized] = useState(false);

	useEffect(() => {
		const handler = () => {
			setIsOpen(true);
			setIsMinimized(false);
		};
		window.addEventListener("open-support-chat", handler);
		return () => window.removeEventListener("open-support-chat", handler);
	}, []);
	const [newMessage, setNewMessage] = useState("");
	const [newTicketSubject, setNewTicketSubject] = useState("");
	const [showNewTicketForm, setShowNewTicketForm] = useState(false);
	const [pendingAttachments, setPendingAttachments] = useState<string[]>([]);
	const [isUploading, setIsUploading] = useState(false);
	const messagesEndRef = useRef<HTMLDivElement>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const { user, profile } = useAuth();
	const { toast } = useToast();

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

	const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = e.target.files;
		if (!files || files.length === 0 || !user?.id) return;

		setIsUploading(true);
		const uploadedUrls: string[] = [];

		try {
			for (const file of Array.from(files)) {
				const validation = validateFile(file, "attachments");
				if (!validation.valid) {
					toast({
						title: "Invalid file",
						description: validation.error,
						variant: "destructive",
					});
					continue;
				}

				const fileExt = file.name.split(".").pop();
				const fileName = `${user.id}/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;

				const { error: uploadError } = await supabase.storage
					.from("message-attachments")
					.upload(fileName, file);

				if (uploadError) {
					console.error("Upload error:", uploadError);
					toast({
						title: "Upload failed",
						description: `Failed to upload ${file.name}`,
						variant: "destructive",
					});
					continue;
				}

				// Get signed URL for private bucket
				const { data: signedUrlData } = await supabase.storage
					.from("message-attachments")
					.createSignedUrl(fileName, 60 * 60 * 24 * 7); // 7 days

				if (signedUrlData?.signedUrl) {
					uploadedUrls.push(signedUrlData.signedUrl);
				}
			}

			if (uploadedUrls.length > 0) {
				setPendingAttachments((prev) => [...prev, ...uploadedUrls]);
			}
		} catch (error) {
			console.error("Error uploading files:", error);
			toast({
				title: "Error",
				description: "Failed to upload files",
				variant: "destructive",
			});
		} finally {
			setIsUploading(false);
			if (fileInputRef.current) {
				fileInputRef.current.value = "";
			}
		}
	};

	const removeAttachment = (index: number) => {
		setPendingAttachments((prev) => prev.filter((_, i) => i !== index));
	};

	const handleSendMessage = async () => {
		if (!newMessage.trim() && pendingAttachments.length === 0) return;
		await sendMessage(newMessage);
		setNewMessage("");
		setPendingAttachments([]);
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

	const handleKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			if (activeTicket) {
				handleSendMessage();
			} else if (showNewTicketForm) {
				handleCreateTicket();
			}
		}
	};

	const isImageUrl = (url: string) => {
		return url.match(/\.(jpg|jpeg|png|gif|webp)/i) || url.includes("image");
	};

	// Count unread admin messages
	const unreadCount = messages.filter(
		(m) => m.sender_type === "admin" && !m.read_at,
	).length;

	if (!profile) return null;

	return (
		<div className="fixed right-4 bottom-4 z-50">
			{/* Hidden file input */}
			<input
				ref={fileInputRef}
				type="file"
				className="hidden"
				multiple
				accept={ALLOWED_MIME_TYPES.join(",")}
				onChange={handleFileUpload}
			/>

			{/* Chat Window */}
			{isOpen && !isMinimized && (
				<div className="mb-4 w-80 overflow-hidden rounded-lg border bg-background shadow-xl sm:w-96">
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
								className="h-7 w-7 text-primary-foreground hover:bg-primary/80"
								onClick={() => setIsMinimized(true)}
							>
								<Minimize2 className="h-4 w-4" />
							</Button>
							<Button
								variant="ghost"
								size="icon"
								className="h-7 w-7 text-primary-foreground hover:bg-primary/80"
								onClick={() => setIsOpen(false)}
							>
								<X className="h-4 w-4" />
							</Button>
						</div>
					</div>

					{/* Content */}
					<div className="h-80">
						{ticketsLoading ? (
							<div className="flex h-full items-center justify-center">
								<p className="text-muted-foreground">Loading...</p>
							</div>
						) : !activeTicket && !showNewTicketForm ? (
							<div className="flex h-full flex-col items-center justify-center p-4 text-center">
								<MessageCircleQuestion className="mb-4 h-12 w-12 text-muted-foreground" />
								<h3 className="mb-2 font-medium">Need Help?</h3>
								<p className="mb-2 text-muted-foreground text-sm">
									Start a conversation with our support team. We're here to
									help!
								</p>
								<p className="mb-4 text-muted-foreground text-xs">
									Real humans based in Sydney 🇦🇺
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
										onKeyDown={handleKeyDown}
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
											{messages.map((message, index) => {
												const messageDate = new Date(message.created_at);
												const prevMessage =
													index > 0 ? messages[index - 1] : null;
												const prevMessageDate = prevMessage
													? new Date(prevMessage.created_at)
													: null;
												const showDateSeparator =
													!prevMessageDate ||
													!isSameDay(messageDate, prevMessageDate);

												const formatDateSeparator = (date: Date) => {
													if (isToday(date)) return "Today";
													if (isYesterday(date)) return "Yesterday";
													return format(date, "EEEE, d MMMM yyyy");
												};

												return (
													<div key={message.id}>
														{showDateSeparator && (
															<div className="my-3 flex items-center justify-center">
																<div className="rounded-full bg-muted px-3 py-1 text-muted-foreground text-xs">
																	{formatDateSeparator(messageDate)}
																</div>
															</div>
														)}
														<div
															className={`flex ${message.sender_type === "user" ? "justify-end" : "justify-start"}`}
														>
															<div
																className={`max-w-[80%] rounded-lg px-3 py-2 ${
																	message.sender_type === "user"
																		? "bg-primary text-primary-foreground"
																		: "bg-muted"
																}`}
															>
																{message.content && (
																	<p className="whitespace-pre-wrap break-words text-sm">
																		{message.content}
																	</p>
																)}
																{/* Display attachments */}
																{message.attachments &&
																	message.attachments.length > 0 && (
																		<div className="mt-2 space-y-1">
																			{message.attachments.map((url: string, idx: number) => (
																				<a
																					key={idx}
																					href={url}
																					target="_blank"
																					rel="noopener noreferrer"
																					className="flex items-center gap-1 text-xs underline hover:no-underline"
																				>
																					{isImageUrl(url) ? (
																						<ImageIcon className="h-3 w-3" />
																					) : (
																						<File className="h-3 w-3" />
																					)}
																					Attachment {idx + 1}
																				</a>
																			))}
																		</div>
																	)}
																<p
																	className={`mt-1 text-xs ${
																		message.sender_type === "user"
																			? "text-primary-foreground/70"
																			: "text-muted-foreground"
																	}`}
																>
																	{format(messageDate, "HH:mm")}
																</p>
															</div>
														</div>
													</div>
												);
											})}
											<div ref={messagesEndRef} />
										</div>
									)}
								</ScrollArea>

								{/* Input */}
								{activeTicket &&
									activeTicket.status !== "closed" &&
									activeTicket.status !== "resolved" && (
										<div className="space-y-2 border-t p-2">
											{/* Pending attachments preview */}
											{pendingAttachments.length > 0 && (
												<div className="flex flex-wrap gap-1">
													{pendingAttachments.map((url, idx) => (
														<div
															key={idx}
															className="flex items-center gap-1 rounded bg-muted px-2 py-1 text-xs"
														>
															<Paperclip className="h-3 w-3" />
															<span>File {idx + 1}</span>
															<button
																onClick={() => removeAttachment(idx)}
																className="text-muted-foreground hover:text-foreground"
															>
																<X className="h-3 w-3" />
															</button>
														</div>
													))}
												</div>
											)}
											<div className="flex gap-2">
												<Button
													variant="ghost"
													size="icon"
													className="shrink-0"
													onClick={() => fileInputRef.current?.click()}
													disabled={isUploading}
												>
													{isUploading ? (
														<Loader2 className="h-4 w-4 animate-spin" />
													) : (
														<Paperclip className="h-4 w-4" />
													)}
												</Button>
												<Input
													placeholder="Type a message..."
													value={newMessage}
													onChange={(e) => setNewMessage(e.target.value)}
													onKeyDown={handleKeyDown}
													className="flex-1"
												/>
												<Button
													size="icon"
													onClick={handleSendMessage}
													disabled={
														!newMessage.trim() &&
														pendingAttachments.length === 0
													}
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
				className="relative h-14 w-14 rounded-full shadow-lg"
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
