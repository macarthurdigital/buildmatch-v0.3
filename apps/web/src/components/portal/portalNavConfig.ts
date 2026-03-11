import type { LucideIcon } from "lucide-react";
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
	MessageSquare,
	Star,
	User,
} from "lucide-react";

export type PortalType = "builder" | "subcontractor";

/** Optional permission keys for filtering nav items by role (builder: site manager, subcontractor: foreman) */
export interface PortalNavItemMeta {
	smPermission?: string;
	foremanPermission?: string;
	hideForSiteManager?: boolean;
	hideForForeman?: boolean;
}

export interface PortalNavItem extends PortalNavItemMeta {
	href: string;
	label: string;
	icon: LucideIcon;
	badge: number;
}

/** Base builder nav items. Replace badge with actual counts when rendering. */
export const BUILDER_NAV_ITEMS: Omit<PortalNavItem, "badge">[] = [
	{ href: "/builder/dashboard", label: "Dashboard", icon: LayoutDashboard },
	{
		href: "/builder/calendar",
		label: "Calendar",
		icon: CalendarDays,
		smPermission: "view_calendar",
	},
	{
		href: "/builder/company",
		label: "Company",
		icon: Building2,
		smPermission: "edit_company_profile",
	},
	{
		href: "/builder/projects",
		label: "Projects",
		icon: FolderOpen,
		smPermission: "manage_projects",
	},
	{
		href: "/builder/jobs",
		label: "My Jobs",
		icon: Briefcase,
		smPermission: "view_jobs",
	},
	{
		href: "/builder/tenders",
		label: "Tenders",
		icon: Gavel,
		smPermission: "view_jobs",
	},
	{
		href: "/builder/messages",
		label: "Messages",
		icon: MessageSquare,
		smPermission: "view_messages",
	},
	{
		href: "/builder/capacity",
		label: "Capacity Board",
		icon: ClipboardList,
		smPermission: "view_jobs",
	},
	{
		href: "/builder/preferred-contacts",
		label: "Preferred Contacts",
		icon: Heart,
		smPermission: "manage_preferred_contacts",
	},
	{
		href: "/builder/reviews",
		label: "Reviews",
		icon: Star,
		smPermission: "view_reviews",
	},
	{
		href: "/builder/profile",
		label: "Profile",
		icon: User,
		smPermission: "edit_company_profile",
	},
	{
		href: "/referrals",
		label: "Nominate a Connection",
		icon: Gift,
		hideForSiteManager: true,
	},
];

/** Base subcontractor nav items. Replace badge with actual counts when rendering. */
export const SUBCONTRACTOR_NAV_ITEMS: Omit<PortalNavItem, "badge">[] = [
	{
		href: "/subcontractor/dashboard",
		label: "Dashboard",
		icon: LayoutDashboard,
	},
	{
		href: "/subcontractor/calendar",
		label: "Calendar",
		icon: CalendarDays,
		foremanPermission: "view_calendar",
	},
	{
		href: "/subcontractor/company",
		label: "Company",
		icon: Building2,
		hideForForeman: true,
	},
	{
		href: "/subcontractor/my-jobs",
		label: "My Jobs",
		icon: Briefcase,
		foremanPermission: "view_jobs",
	},
	{
		href: "/subcontractor/projects",
		label: "Projects",
		icon: FolderOpen,
		foremanPermission: "view_projects",
	},
	{
		href: "/subcontractor/jobs",
		label: "Available Jobs",
		icon: FileText,
		foremanPermission: "view_available_jobs",
	},
	{
		href: "/subcontractor/tenders",
		label: "Tenders",
		icon: Gavel,
		foremanPermission: "view_tenders",
	},
	{
		href: "/subcontractor/messages",
		label: "Messages",
		icon: MessageSquare,
		foremanPermission: "view_messages",
	},
	{
		href: "/subcontractor/capacity",
		label: "Capacity",
		icon: ClipboardList,
		foremanPermission: "view_capacity",
	},
	{
		href: "/subcontractor/reviews",
		label: "My Reviews",
		icon: Star,
		foremanPermission: "view_reviews",
	},
	{
		href: "/subcontractor/profile",
		label: "Profile",
		icon: User,
		foremanPermission: "view_profile",
	},
	{
		href: "/referrals",
		label: "Nominate a Connection",
		icon: Gift,
		foremanPermission: "view_referrals",
	},
];

/** Helper to build builder nav items with badges. */
export function getBuilderNavItems(badges: {
	pendingCount?: number;
	pendingTendersCount?: number;
	unreadMessagesCount?: number;
}): PortalNavItem[] {
	return BUILDER_NAV_ITEMS.map((item) => {
		let badge = 0;
		if (item.href === "/builder/jobs") badge = badges.pendingCount ?? 0;
		if (item.href === "/builder/tenders")
			badge = badges.pendingTendersCount ?? 0;
		if (item.href === "/builder/messages")
			badge = badges.unreadMessagesCount ?? 0;
		return { ...item, badge };
	});
}

/** Helper to build subcontractor nav items with badges. */
export function getSubcontractorNavItems(badges: {
	pendingJobsCount?: number;
	pendingBidsCount?: number;
	pendingTendersCount?: number;
	unreadMessagesCount?: number;
}): PortalNavItem[] {
	return SUBCONTRACTOR_NAV_ITEMS.map((item) => {
		let badge = 0;
		if (item.href === "/subcontractor/my-jobs")
			badge = (badges.pendingJobsCount ?? 0) + (badges.pendingBidsCount ?? 0);
		if (item.href === "/subcontractor/tenders")
			badge = badges.pendingTendersCount ?? 0;
		if (item.href === "/subcontractor/messages")
			badge = badges.unreadMessagesCount ?? 0;
		return { ...item, badge };
	});
}
