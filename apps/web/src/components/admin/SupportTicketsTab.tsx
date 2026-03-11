"use client";

import { format } from "date-fns";
import {
	AlertCircle,
	CheckCircle,
	Clock,
	MessageSquare,
	Send,
	XCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	type SupportTicket,
	useAdminSupportMessages,
	useAdminSupportTickets,
} from "@/hooks/useSupportChat";

export function SupportTicketsTab() {
	const { tickets, loading, updateTicketStatus, refetch } =
		useAdminSupportTickets();
	const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
	const [newMessage, setNewMessage] = useState("");
	const [statusFilter, setStatusFilter] = useState<string>("all");
	const messagesEndRef = useRef<HTMLDivElement>(null);

	const selectedTicket = tickets.find((t) => t.id === selectedTicketId);
	const {
		messages,
		loading: messagesLoading,
		sendMessage,
	} = useAdminSupportMessages(selectedTicketId);

	const filteredTickets =
		statusFilter === "all"
			? tickets
			: tickets.filter((t) => t.status === statusFilter);

	const scrollToBottom = () => {
		messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
	};

	useEffect(() => {
		scrollToBottom();
	}, [messages]);

	const handleSendMessage = async () => {
		if (!newMessage.trim()) return;
		await sendMessage(newMessage);
		setNewMessage("");
		refetch();
	};

	const handleKeyPress = (e: React.KeyboardEvent) => {
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			handleSendMessage();
		}
	};

	const getStatusIcon = (status: SupportTicket["status"]) => {
		switch (status) {
			case "open":
				return <AlertCircle className="h-4 w-4 text-yellow-500" />;
			case "in_progress":
				return <Clock className="h-4 w-4 text-blue-500" />;
			case "resolved":
				return <CheckCircle className="h-4 w-4 text-green-500" />;
			case "closed":
				return <XCircle className="h-4 w-4 text-gray-500" />;
		}
	};

	const getStatusBadgeVariant = (
		status: SupportTicket["status"],
	): "default" | "destructive" | "outline" | "secondary" => {
		switch (status) {
			case "open":
				return "destructive";
			case "in_progress":
				return "default";
			case "resolved":
				return "secondary";
			case "closed":
				return "outline";
			default:
				return "outline";
		}
	};

	const openTicketsCount = tickets.filter((t) => t.status === "open").length;
	const inProgressCount = tickets.filter(
		(t) => t.status === "in_progress",
	).length;

	if (loading) {
		return (
			<Card>
				<CardContent className="p-8">
					<p className="text-center text-muted-foreground">
						Loading support tickets...
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-4">
			{/* Stats */}
			<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
				<Card>
					<CardContent className="p-4">
						<div className="font-bold text-2xl">{tickets.length}</div>
						<p className="text-muted-foreground text-sm">Total Tickets</p>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="p-4">
						<div className="font-bold text-2xl text-yellow-600">
							{openTicketsCount}
						</div>
						<p className="text-muted-foreground text-sm">Open</p>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="p-4">
						<div className="font-bold text-2xl text-blue-600">
							{inProgressCount}
						</div>
						<p className="text-muted-foreground text-sm">In Progress</p>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="p-4">
						<div className="font-bold text-2xl text-green-600">
							{tickets.filter((t) => t.status === "resolved").length}
						</div>
						<p className="text-muted-foreground text-sm">Resolved</p>
					</CardContent>
				</Card>
			</div>

			<div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
				{/* Ticket List */}
				<Card className="lg:col-span-1">
					<CardHeader className="pb-3">
						<div className="flex items-center justify-between">
							<CardTitle className="text-lg">Tickets</CardTitle>
							<Select value={statusFilter} onValueChange={setStatusFilter}>
								<SelectTrigger className="w-32">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="all">All</SelectItem>
									<SelectItem value="open">Open</SelectItem>
									<SelectItem value="in_progress">In Progress</SelectItem>
									<SelectItem value="resolved">Resolved</SelectItem>
									<SelectItem value="closed">Closed</SelectItem>
								</SelectContent>
							</Select>
						</div>
					</CardHeader>
					<CardContent className="p-0">
						<ScrollArea className="h-[500px]">
							{filteredTickets.length === 0 ? (
								<div className="p-4 text-center text-muted-foreground">
									<MessageSquare className="mx-auto mb-2 h-8 w-8 opacity-50" />
									<p>No tickets found</p>
								</div>
							) : (
								<div className="divide-y">
									{filteredTickets.map((ticket) => (
										<div
											key={ticket.id}
											className={`cursor-pointer p-3 transition-colors hover:bg-muted/50 ${
												selectedTicketId === ticket.id ? "bg-muted" : ""
											}`}
											onClick={() => setSelectedTicketId(ticket.id)}
										>
											<div className="flex items-start justify-between gap-2">
												<div className="min-w-0 flex-1">
													<p className="truncate font-medium">
														{ticket.subject}
													</p>
													<p className="truncate text-muted-foreground text-sm">
														{ticket.user_name || "Unknown User"}
													</p>
													<p className="text-muted-foreground text-xs">
														{format(
															new Date(ticket.updated_at),
															"MMM d, yyyy HH:mm",
														)}
													</p>
												</div>
												<div className="flex flex-col items-end gap-1">
													<Badge
														variant={getStatusBadgeVariant(ticket.status)}
														className="text-xs"
													>
														{ticket.status.replace("_", " ")}
													</Badge>
													{(ticket.unread_count ?? 0) > 0 && (
														<Badge variant="destructive" className="text-xs">
															{ticket.unread_count} new
														</Badge>
													)}
												</div>
											</div>
										</div>
									))}
								</div>
							)}
						</ScrollArea>
					</CardContent>
				</Card>

				{/* Chat Area */}
				<Card className="lg:col-span-2">
					{!selectedTicket ? (
						<CardContent className="flex h-[560px] items-center justify-center">
							<div className="text-center text-muted-foreground">
								<MessageSquare className="mx-auto mb-4 h-12 w-12 opacity-50" />
								<p>Select a ticket to view conversation</p>
							</div>
						</CardContent>
					) : (
						<>
							<CardHeader className="border-b pb-3">
								<div className="flex items-start justify-between gap-4">
									<div className="min-w-0 flex-1">
										<CardTitle className="truncate text-lg">
											{selectedTicket.subject}
										</CardTitle>
										<div className="mt-1 flex items-center gap-2">
											<p className="text-muted-foreground text-sm">
												{selectedTicket.user_name} ({selectedTicket.user_email})
											</p>
										</div>
									</div>
									<div className="flex items-center gap-2">
										{getStatusIcon(selectedTicket.status)}
										<Select
											value={selectedTicket.status}
											onValueChange={(value) =>
												updateTicketStatus(
													selectedTicket.id,
													value as SupportTicket["status"],
												)
											}
										>
											<SelectTrigger className="w-32">
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="open">Open</SelectItem>
												<SelectItem value="in_progress">In Progress</SelectItem>
												<SelectItem value="resolved">Resolved</SelectItem>
												<SelectItem value="closed">Closed</SelectItem>
											</SelectContent>
										</Select>
									</div>
								</div>
							</CardHeader>
							<CardContent className="p-0">
								<ScrollArea className="h-[400px] p-4">
									{messagesLoading ? (
										<div className="flex h-full items-center justify-center">
											<p className="text-muted-foreground">
												Loading messages...
											</p>
										</div>
									) : messages.length === 0 ? (
										<p className="text-center text-muted-foreground">
											No messages
										</p>
									) : (
										<div className="space-y-4">
											{messages.map((message) => (
												<div
													key={message.id}
													className={`flex ${message.sender_type === "admin" ? "justify-end" : "justify-start"}`}
												>
													<div
														className={`max-w-[70%] rounded-lg px-4 py-2 ${
															message.sender_type === "admin"
																? "bg-primary text-primary-foreground"
																: "bg-muted"
														}`}
													>
														<div className="mb-1 flex items-center gap-2">
															<span
																className={`font-medium text-xs ${
																	message.sender_type === "admin"
																		? "text-primary-foreground/70"
																		: "text-muted-foreground"
																}`}
															>
																{message.sender_type === "admin"
																	? "Support"
																	: selectedTicket.user_name || "User"}
															</span>
														</div>
														<p className="whitespace-pre-wrap break-words">
															{message.content}
														</p>
														<p
															className={`mt-1 text-xs ${
																message.sender_type === "admin"
																	? "text-primary-foreground/70"
																	: "text-muted-foreground"
															}`}
														>
															{format(
																new Date(message.created_at),
																"MMM d, HH:mm",
															)}
														</p>
													</div>
												</div>
											))}
											<div ref={messagesEndRef} />
										</div>
									)}
								</ScrollArea>

								{/* Reply input */}
								{selectedTicket.status !== "closed" && (
									<div className="border-t p-4">
										<div className="flex gap-2">
											<Input
												placeholder="Type your reply..."
												value={newMessage}
												onChange={(e) => setNewMessage(e.target.value)}
												onKeyPress={handleKeyPress}
												className="flex-1"
											/>
											<Button
												onClick={handleSendMessage}
												disabled={!newMessage.trim()}
											>
												<Send className="mr-2 h-4 w-4" />
												Send
											</Button>
										</div>
									</div>
								)}
							</CardContent>
						</>
					)}
				</Card>
			</div>
		</div>
	);
}
