"use client";
import {
	Briefcase,
	Building2,
	ClipboardList,
	Crown,
	FileText,
	FolderOpen,
	Gift,
	HardHat,
	Heart,
	LayoutDashboard,
	List,
	LogOut,
	Menu,
	MessageSquare,
	Search,
	Star,
	User,
	X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { SupportChatWidget } from "@/components/support/SupportChatWidget";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useBuilderPendingActions } from "@/hooks/useBuilderPendingActions";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import { cn } from "@/lib/utils";
import NotificationBell from "./NotificationBell";

interface PortalLayoutProps {
	children: ReactNode;
	type: "builder" | "subcontractor";
}

export default function PortalLayout({ children, type }: PortalLayoutProps) {
	const { profile, signOut, hasDualAccess } = useAuth();
	const router = useRouter();
	const pathname = usePathname();
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

	// Always call hooks unconditionally to follow React rules of hooks
	const { unreadCount } = useUnreadMessages();
	const { pendingCount: builderPendingCount } = useBuilderPendingActions();

	// Only use builder pending count for builder portal
	const effectivePendingCount = type === "builder" ? builderPendingCount : 0;

	const handleSignOut = async () => {
		await signOut();
		router.push("/");
	};

	const otherPortalType = type === "builder" ? "subcontractor" : "builder";
	const otherPortalLabel =
		type === "builder"
			? "Switch to Subcontractor Portal"
			: "Switch to Builder Portal";
	const otherPortalPath =
		type === "builder" ? "/subcontractor/dashboard" : "/builder/dashboard";

	const builderNavItems = [
		{
			href: "/builder/dashboard",
			label: "Dashboard",
			icon: LayoutDashboard,
			badge: 0,
		},
		{ href: "/builder/company", label: "Company", icon: Building2, badge: 0 },
		{
			href: "/builder/projects",
			label: "Projects",
			icon: FolderOpen,
			badge: 0,
		},
		{
			href: "/builder/jobs",
			label: "My Jobs",
			icon: Briefcase,
			badge: effectivePendingCount,
		},
		{
			href: "/builder/messages",
			label: "Messages",
			icon: MessageSquare,
			badge: unreadCount,
		},
		{
			href: "/builder/preferred-contacts",
			label: "Preferred Contacts",
			icon: Heart,
			badge: 0,
		},
		{ href: "/builder/reviews", label: "Reviews", icon: Star, badge: 0 },
		{ href: "/builder/profile", label: "Profile", icon: User, badge: 0 },
		{ href: "/builder/premium", label: "Subscription", icon: Crown, badge: 0 },
		{ href: "/referrals", label: "Refer a Friend", icon: Gift, badge: 0 },
	];

	const subcontractorNavItems = [
		{
			href: "/subcontractor/dashboard",
			label: "Dashboard",
			icon: LayoutDashboard,
			badge: 0,
		},
		{
			href: "/subcontractor/my-jobs",
			label: "My Jobs",
			icon: Briefcase,
			badge: 0,
			group: "Jobs",
		},
		{
			href: "/subcontractor/jobs",
			label: "Available Jobs",
			icon: Search,
			badge: 0,
			group: "Jobs",
		},
		{
			href: "/subcontractor/my-bids",
			label: "My Bids",
			icon: ClipboardList,
			badge: 0,
			group: "Jobs",
		},
		{
			href: "/subcontractor/messages",
			label: "Messages",
			icon: MessageSquare,
			badge: unreadCount,
		},
		{
			href: "/subcontractor/reviews",
			label: "My Reviews",
			icon: Star,
			badge: 0,
		},
		{ href: "/subcontractor/profile", label: "Profile", icon: User, badge: 0 },
		{
			href: "/subcontractor/premium",
			label: "Subscription",
			icon: Crown,
			badge: 0,
		},
		{ href: "/referrals", label: "Refer a Friend", icon: Gift, badge: 0 },
	];

	const navItems = type === "builder" ? builderNavItems : subcontractorNavItems;
	const Icon = type === "builder" ? Building2 : HardHat;

	const mainNavLinks = [
		{ name: "How It Works", href: "/how-it-works" },
		{ name: "Pricing", href: "/pricing" },
		{ name: "About", href: "/about" },
		{ name: "Contact", href: "/contact" },
	];

	return (
		<div className="flex min-h-screen flex-col bg-white">
			{/* Header */}
			<header className="sticky top-0 z-50 border-border border-b bg-card">
				<div className="container mx-auto flex h-16 items-center justify-between px-4">
					<div className="flex items-center gap-6">
						<Link href="/" className="flex items-center gap-2">
							<div className="flex h-8 w-8 items-center justify-center rounded-lg bg-foreground">
								<span className="font-bold text-background text-sm">B</span>
							</div>
							<span className="font-bold text-lg">BuildMatch</span>
						</Link>
						<span className="hidden text-muted-foreground text-sm sm:inline">
							| {type === "builder" ? "Builder Portal" : "Subcontractor Portal"}
						</span>

						{/* Main Navigation Links - Desktop */}
						<nav className="ml-4 hidden items-center gap-6 lg:flex">
							{mainNavLinks.map((link) => (
								<Link
									key={link.name}
									href={link.href as any}
									className={cn(
										"font-medium text-sm transition-colors hover:text-foreground",
										pathname === link.href
											? "text-foreground"
											: "text-muted-foreground",
									)}
								>
									{link.name}
								</Link>
							))}
						</nav>
					</div>

					<div className="flex items-center gap-4">
						<NotificationBell />
						<span className="hidden text-muted-foreground text-sm md:inline">
							{profile?.full_name}
						</span>
						<Button
							variant="ghost"
							size="sm"
							onClick={handleSignOut}
							className="hidden md:flex"
						>
							<LogOut className="mr-2 h-4 w-4" />
							Sign Out
						</Button>
						<Button
							variant="ghost"
							size="icon"
							className="md:hidden"
							onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
						>
							{mobileMenuOpen ? (
								<X className="h-5 w-5" />
							) : (
								<Menu className="h-5 w-5" />
							)}
						</Button>
					</div>
				</div>
			</header>

			<div className="flex min-h-0 flex-1 overflow-hidden">
				{/* Sidebar - Desktop */}
				<aside className="hidden h-[calc(100vh-4rem)] w-64 flex-col border-border border-r bg-card/50 md:flex">
					<nav className="flex-1 space-y-1 p-4">
						{navItems.map((item, index) => {
							const ItemIcon = item.icon;
							const isActive = pathname === item.href;
							const prevItem = index > 0 ? navItems[index - 1] : null;
							const itemWithGroup = item as typeof item & { group?: string };
							const showGroupLabel =
								type === "subcontractor" &&
								itemWithGroup.group &&
								(!prevItem || (prevItem as typeof prevItem & { group?: string }).group !== itemWithGroup.group);

							return (
								<div key={item.href}>
									{showGroupLabel && (
										<div className="mb-2 mt-4 px-3 text-muted-foreground text-xs font-semibold uppercase tracking-wider first:mt-0">
											{itemWithGroup.group}
										</div>
									)}
									<Link
										href={item.href as any}
										className={cn(
											"flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium text-sm transition-colors",
											isActive
												? "bg-primary text-primary-foreground"
												: "text-muted-foreground hover:bg-secondary hover:text-foreground",
										)}
									>
										<ItemIcon className="h-4 w-4" />
										<span className="flex-1">{item.label}</span>
										{item.badge > 0 && (
											<Badge
												variant="destructive"
												className="flex h-5 min-w-5 items-center justify-center p-0 text-xs"
											>
												{item.badge > 99 ? "99+" : item.badge}
											</Badge>
										)}
									</Link>
								</div>
							);
						})}
					</nav>

					{/* Dual Access Portal Switch */}
					{hasDualAccess && (
						<div className="border-border border-t p-4">
							<Link
								href={otherPortalPath as any}
								className="flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium text-accent text-sm transition-colors hover:bg-accent/10"
							>
								{type === "builder" ? (
									<HardHat className="h-4 w-4" />
								) : (
									<Building2 className="h-4 w-4" />
								)}
								{otherPortalLabel}
							</Link>
						</div>
					)}
				</aside>

				{/* Mobile Menu */}
				{mobileMenuOpen && (
					<div className="fixed inset-0 z-40 md:hidden">
						<div
							className="fixed inset-0 bg-background/80 backdrop-blur-sm"
							onClick={() => setMobileMenuOpen(false)}
						/>
						<div className="fixed top-16 right-0 left-0 max-h-[calc(100vh-4rem)] overflow-y-auto border-border border-b bg-card p-4">
							{/* Main Navigation Links */}
							<div className="mb-3 flex flex-wrap gap-2 border-border border-b pb-3">
								{mainNavLinks.map((link) => (
									<Link
										key={link.name}
										href={link.href as any}
										onClick={() => setMobileMenuOpen(false)}
										className={cn(
											"rounded-md px-3 py-1.5 font-medium text-sm transition-colors",
											pathname === link.href
												? "bg-secondary text-foreground"
												: "text-muted-foreground hover:bg-secondary/50",
										)}
									>
										{link.name}
									</Link>
								))}
							</div>
							<nav className="space-y-1">
								{navItems.map((item, index) => {
									const ItemIcon = item.icon;
									const isActive = pathname === item.href;
									const prevItem = index > 0 ? navItems[index - 1] : null;
									const itemWithGroup = item as typeof item & { group?: string };
									const prevItemWithGroup = prevItem
										? (prevItem as typeof prevItem & { group?: string })
										: null;
									const showGroupLabel =
										type === "subcontractor" &&
										itemWithGroup.group &&
										(!prevItemWithGroup || prevItemWithGroup.group !== itemWithGroup.group);

									return (
										<div key={item.href}>
											{showGroupLabel && (
												<div className="mb-2 mt-4 px-3 text-muted-foreground text-xs font-semibold uppercase tracking-wider first:mt-0">
													{itemWithGroup.group}
												</div>
											)}
											<Link
												href={item.href as any}
												onClick={() => setMobileMenuOpen(false)}
												className={cn(
													"flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium text-sm transition-colors",
													isActive
														? "bg-primary text-primary-foreground"
														: "text-muted-foreground hover:bg-secondary hover:text-foreground",
												)}
											>
												<ItemIcon className="h-4 w-4" />
												<span className="flex-1">{item.label}</span>
												{item.badge > 0 && (
													<Badge
														variant="destructive"
														className="flex h-5 min-w-5 items-center justify-center p-0 text-xs"
													>
														{item.badge > 99 ? "99+" : item.badge}
													</Badge>
												)}
											</Link>
										</div>
									);
								})}
								{hasDualAccess && (
									<Link
										href={otherPortalPath as any}
										onClick={() => setMobileMenuOpen(false)}
										className="flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium text-accent text-sm hover:bg-accent/10"
									>
										{type === "builder" ? (
											<HardHat className="h-4 w-4" />
										) : (
											<Building2 className="h-4 w-4" />
										)}
										{otherPortalLabel}
									</Link>
								)}
								<button
									onClick={handleSignOut}
									className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 font-medium text-destructive text-sm hover:bg-destructive/10"
								>
									<LogOut className="h-4 w-4" />
									Sign Out
								</button>
							</nav>
						</div>
					</div>
				)}

				{/* Main Content */}
				<main className="flex h-[calc(100vh-4rem)] flex-1 flex-col overflow-y-auto p-6">
					<div className="mx-auto w-full max-w-6xl">{children}</div>
				</main>
			</div>

			{/* Support Chat Widget */}
			<SupportChatWidget />
		</div>
	);
}
