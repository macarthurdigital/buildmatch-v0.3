"use client";
import { format } from "date-fns";
import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface Notification {
	id: string;
	title: string;
	message: string;
	type: string;
	read: boolean;
	link: string | null;
	created_at: string;
}

export default function NotificationBell() {
	const { user } = useAuth();
	const router = useRouter();
	const [notifications, setNotifications] = useState<Notification[]>([]);
	const [open, setOpen] = useState(false);

	const unreadCount = notifications.filter((n) => !n.read).length;

	useEffect(() => {
		if (!user) return;

		fetchNotifications();

		// Subscribe to realtime updates
		const channel = supabase
			.channel("notifications-channel")
			.on(
				"postgres_changes",
				{
					event: "INSERT",
					schema: "public",
					table: "notifications",
					filter: `user_id=eq.${user.id}`,
				},
				(payload) => {
					setNotifications((prev) => [payload.new as Notification, ...prev]);
				},
			)
			.subscribe();

		return () => {
			supabase.removeChannel(channel);
		};
	}, [user]);

	const fetchNotifications = async () => {
		if (!user) return;

		const { data } = await supabase
			.from("notifications")
			.select("*")
			.eq("user_id", user.id)
			.order("created_at", { ascending: false })
			.limit(20);

		if (data) {
			setNotifications(data);
		}
	};

	const markAsRead = async (id: string) => {
		await supabase.from("notifications").update({ read: true }).eq("id", id);

		setNotifications((prev) =>
			prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
		);
	};

	const normalizeNotificationLink = (link: string): string => {
		// Rewrite legacy /subcontractor/projects/{id} links to /subcontractor/jobs/{id}
		// so old notifications stored before the link standardisation still work correctly.
		return link.replace(/^\/subcontractor\/projects\//, "/subcontractor/jobs/");
	};

	const handleNotificationClick = async (notification: Notification) => {
		if (!notification.read) {
			await markAsRead(notification.id);
		}
		if (notification.link) {
			setOpen(false);
			const resolvedLink = normalizeNotificationLink(notification.link);
			router.push(resolvedLink as Parameters<typeof router.push>[0]);
		}
	};

	const markAllAsRead = async () => {
		const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
		if (unreadIds.length === 0) return;

		await supabase
			.from("notifications")
			.update({ read: true })
			.in("id", unreadIds);

		setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button variant="ghost" size="icon" className="relative min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0">
					<Bell className="h-5 w-5" />
					{unreadCount > 0 && (
						<Badge
							className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center p-0 text-xs"
							variant="destructive"
						>
							{unreadCount > 9 ? "9+" : unreadCount}
						</Badge>
					)}
				</Button>
			</PopoverTrigger>
			<PopoverContent className="w-80 p-0" align="end">
				<div className="flex items-center justify-between border-b p-4">
					<h4 className="font-semibold">Notifications</h4>
					{unreadCount > 0 && (
						<Button variant="ghost" size="sm" onClick={markAllAsRead}>
							Mark all read
						</Button>
					)}
				</div>
				<ScrollArea className="h-[300px]">
					{notifications.length === 0 ? (
						<div className="p-4 text-center text-muted-foreground">
							No notifications yet
						</div>
					) : (
						<div className="divide-y">
							{notifications.map((notification) => (
								<button
									key={notification.id}
									onClick={() => handleNotificationClick(notification)}
									className={cn(
										"w-full p-4 text-left transition-colors hover:bg-muted/50",
										!notification.read && "bg-primary/5",
									)}
								>
									<div className="flex items-start gap-3">
										<div
											className={cn(
												"mt-2 h-2 w-2 shrink-0 rounded-full",
												notification.read ? "bg-transparent" : "bg-primary",
											)}
										/>
										<div className="min-w-0 flex-1">
											<p className="truncate font-medium text-sm">
												{notification.title}
											</p>
											<p className="line-clamp-2 text-muted-foreground text-sm">
												{notification.message}
											</p>
											<p className="mt-1 text-muted-foreground text-xs">
												{format(
													new Date(notification.created_at),
													"MMM d, h:mm a",
												)}
											</p>
										</div>
									</div>
								</button>
							))}
						</div>
					)}
				</ScrollArea>
			</PopoverContent>
		</Popover>
	);
}
