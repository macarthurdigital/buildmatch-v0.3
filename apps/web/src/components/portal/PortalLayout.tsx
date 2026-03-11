import {
	Briefcase,
	Building2,
	CalendarDays,
	ClipboardList,
	FileText,
	FolderOpen,
	Gavel,
	Gift,
	HardHat,
	Heart,
	LayoutDashboard,
	LogOut,
	Menu,
	MessageSquare,
	Star,
	User,
	X,
} from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SupportChatWidget } from "@/components/support/SupportChatWidget";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useBuilderPendingActions } from "@/hooks/useBuilderPendingActions";
import { useSiteManager } from "@/hooks/useSiteManager";
import { useSubCompanyAccess } from "@/hooks/useSubCompanyAccess";
import { useSubcontractorPendingActions } from "@/hooks/useSubcontractorPendingActions";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import { cn } from "@/lib/utils";
import NotificationBell from "./NotificationBell";

interface PortalLayoutProps {
	children: ReactNode;
	type: "builder" | "subcontractor";
}

export default function PortalLayout({ children, type }: PortalLayoutProps) {
	const { profile, signOut, hasDualAccess } = useAuth();
	const {
		isSiteManager,
		memberRole,
		permissions: smPermissions,
	} = useSiteManager();
	const { isForeman: isSubForeman, permissions: subPermissions } =
		useSubCompanyAccess();
	const router = useRouter();
	const pathname = usePathname();
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

	// Always call hooks unconditionally to follow React rules of hooks
	const { unreadCount } = useUnreadMessages();
	const {
		pendingCount: builderPendingCount,
		pendingTendersCount: builderPendingTendersCount,
	} = useBuilderPendingActions();
	const { pendingBidsCount, pendingJobsCount, pendingTendersCount } =
		useSubcontractorPendingActions();

	// Only use builder pending count for builder portal
	const effectivePendingCount = type === "builder" ? builderPendingCount : 0;
	const effectiveTendersCount =
		type === "builder" ? builderPendingTendersCount : 0;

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
		{
			href: "/builder/calendar",
			label: "Calendar",
			icon: CalendarDays,
			badge: 0,
			smPermission: "view_calendar",
		},
		{
			href: "/builder/company",
			label: "Company",
			icon: Building2,
			badge: 0,
			smPermission: "edit_company_profile",
		},
		{
			href: "/builder/projects",
			label: "Projects",
			icon: FolderOpen,
			badge: 0,
			smPermission: "manage_projects",
		},
		{
			href: "/builder/jobs",
			label: "My Jobs",
			icon: Briefcase,
			badge: effectivePendingCount,
			smPermission: "view_jobs",
		},
		{
			href: "/builder/tenders",
			label: "Tenders",
			icon: Gavel,
			badge: effectiveTendersCount,
			smPermission: "view_jobs",
		},
		{
			href: "/builder/messages",
			label: "Messages",
			icon: MessageSquare,
			badge: unreadCount,
			smPermission: "view_messages",
		},

		{
			href: "/builder/capacity",
			label: "Capacity Board",
			icon: ClipboardList,
			badge: 0,
			smPermission: "view_jobs",
		},
		{
			href: "/builder/preferred-contacts",
			label: "Preferred Contacts",
			icon: Heart,
			badge: 0,
			smPermission: "manage_preferred_contacts",
		},
		{
			href: "/builder/reviews",
			label: "Reviews",
			icon: Star,
			badge: 0,
			smPermission: "view_reviews",
		},
		{
			href: "/builder/profile",
			label: "Profile",
			icon: User,
			badge: 0,
			smPermission: "edit_company_profile",
		},
		{
			href: "/referrals",
			label: "Nominate a Connection",
			icon: Gift,
			badge: 0,
			hideForSiteManager: true,
		},
	];

	const subcontractorNavItems = [
		{
			href: "/subcontractor/dashboard",
			label: "Dashboard",
			icon: LayoutDashboard,
			badge: 0,
		},
		{
			href: "/subcontractor/calendar",
			label: "Calendar",
			icon: CalendarDays,
			badge: 0,
			foremanPermission: "view_calendar",
		},
		{
			href: "/subcontractor/company",
			label: "Company",
			icon: Building2,
			badge: 0,
			hideForForeman: true,
		},
		{
			href: "/subcontractor/my-jobs",
			label: "My Jobs",
			icon: Briefcase,
			badge: pendingJobsCount + pendingBidsCount,
			foremanPermission: "view_jobs",
		},
		{
			href: "/subcontractor/projects",
			label: "Projects",
			icon: FolderOpen,
			badge: 0,
			foremanPermission: "view_projects",
		},
		{
			href: "/subcontractor/jobs",
			label: "Available Jobs",
			icon: FileText,
			badge: 0,
			foremanPermission: "view_available_jobs",
		},
		{
			href: "/subcontractor/tenders",
			label: "Tenders",
			icon: Gavel,
			badge: pendingTendersCount,
			foremanPermission: "view_tenders",
		},
		{
			href: "/subcontractor/messages",
			label: "Messages",
			icon: MessageSquare,
			badge: unreadCount,
			foremanPermission: "view_messages",
		},
		{
			href: "/subcontractor/capacity",
			label: "Capacity",
			icon: ClipboardList,
			badge: 0,
			foremanPermission: "view_capacity",
		},

		{
			href: "/subcontractor/reviews",
			label: "My Reviews",
			icon: Star,
			badge: 0,
			foremanPermission: "view_reviews",
		},
		{
			href: "/subcontractor/profile",
			label: "Profile",
			icon: User,
			badge: 0,
			foremanPermission: "view_profile",
		},
		{
			href: "/referrals",
			label: "Nominate a Connection",
			icon: Gift,
			badge: 0,
			foremanPermission: "view_referrals",
		},
	];

	const navItems = useMemo(() => {
		let items = type === "builder" ? builderNavItems : subcontractorNavItems;
		if (type === "builder" && isSiteManager) {
			items = items.filter((item) => {
				if ((item as any).hideForSiteManager) return false;
				const perm = (item as any).smPermission;
				if (!perm) return true;
				return smPermissions[perm] === true;
			});
		}
		if (type === "subcontractor" && isSubForeman) {
			items = items.filter((item) => {
				if ((item as any).hideForForeman) return false;
				const perm = (item as any).foremanPermission;
				if (!perm) return true;
				return subPermissions[perm] === true;
			});
		}
		return items;
	}, [
		type,
		isSiteManager,
		isSubForeman,
		smPermissions,
		subPermissions,
		effectivePendingCount,
		unreadCount,
		pendingJobsCount,
		pendingBidsCount,
	]);
	const Icon = type === "builder" ? Building2 : HardHat;

	return (
		<div className="min-h-screen bg-white">
			{/* Header */}
			<header className="sticky top-0 z-50 border-emerald-700 border-b bg-emerald-600">
				<div className="container mx-auto flex h-20 items-center justify-between px-4">
					<div className="flex items-center gap-6">
						<Link href="/" className="flex items-center gap-3">
							<div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/20">
								<span className="font-bold text-white text-xl">B</span>
							</div>
							<span className="font-bold text-2xl text-black">BuildMatch</span>
						</Link>
						<span className="hidden font-bold text-base text-white/90 sm:inline">
							| {type === "builder" ? "Builder Portal" : "Subcontractor Portal"}
							{isSiteManager && (
								<span className="ml-1 font-normal text-sm text-white/70">
									— {profile?.full_name} (
									{memberRole === "admin"
										? "Company Admin"
										: memberRole === "site_manager"
											? "Site Manager"
											: "Other"}
									)
								</span>
							)}
						</span>
					</div>

					<div className="flex items-center gap-4">
						<NotificationBell />
						<span className="hidden font-bold text-base text-white/90 md:inline">
							{profile?.full_name}
						</span>
						<Button
							variant="ghost"
							size="sm"
							onClick={handleSignOut}
							className="hidden font-bold text-base text-white hover:bg-white/10 hover:text-white md:flex"
						>
							<LogOut className="mr-2 h-4 w-4" />
							Sign Out
						</Button>
						<Button
							variant="ghost"
							size="icon"
							className="text-white hover:bg-white/10 hover:text-white md:hidden"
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

			<div className="flex">
				{/* Sidebar - Desktop */}
				<aside className="hidden min-h-[calc(100vh-5rem)] w-64 flex-col border-border border-r bg-card/50 md:flex">
					<nav className="flex-1 space-y-1 p-4">
						{navItems.map((item) => {
							const ItemIcon = item.icon;
							const isActive = pathname === item.href;
							return (
								<Link
									key={item.href}
									href={item.href}
									className={cn(
										"flex items-center gap-3 rounded-lg px-3 py-3 font-medium text-base transition-colors",
										isActive
											? "bg-primary text-primary-foreground"
											: "text-muted-foreground hover:bg-secondary hover:text-foreground",
									)}
								>
									<ItemIcon className="h-5 w-5" />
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
							);
						})}
					</nav>

					{/* Dual Access Portal Switch */}
					{hasDualAccess && (
						<div className="border-border border-t p-4">
							<Link
								href={otherPortalPath}
								className="flex items-center gap-3 rounded-lg px-3 py-3 font-medium text-accent text-base transition-colors hover:bg-accent/10"
							>
								{type === "builder" ? (
									<HardHat className="h-5 w-5" />
								) : (
									<Building2 className="h-5 w-5" />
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
							<nav className="space-y-1">
								{navItems.map((item) => {
									const ItemIcon = item.icon;
									const isActive = pathname === item.href;
									return (
										<Link
											key={item.href}
											href={item.href}
											onClick={() => setMobileMenuOpen(false)}
											className={cn(
												"flex items-center gap-3 rounded-lg px-3 py-3 font-medium text-base transition-colors",
												isActive
													? "bg-primary text-primary-foreground"
													: "text-muted-foreground hover:bg-secondary hover:text-foreground",
											)}
										>
											<ItemIcon className="h-5 w-5" />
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
									);
								})}
								{hasDualAccess && (
									<Link
										href={otherPortalPath}
										onClick={() => setMobileMenuOpen(false)}
										className="flex items-center gap-3 rounded-lg px-3 py-3 font-medium text-accent text-base hover:bg-accent/10"
									>
										{type === "builder" ? (
											<HardHat className="h-5 w-5" />
										) : (
											<Building2 className="h-5 w-5" />
										)}
										{otherPortalLabel}
									</Link>
								)}
								<button
									onClick={handleSignOut}
									className="flex w-full items-center gap-3 rounded-lg px-3 py-3 font-medium text-base text-destructive hover:bg-destructive/10"
								>
									<LogOut className="h-5 w-5" />
									Sign Out
								</button>
							</nav>
						</div>
					</div>
				)}

				{/* Main Content */}
				<main className="flex-1 p-6">{children}</main>
			</div>

			{/* Support Chat Widget */}
			<SupportChatWidget />
		</div>
	);
}
