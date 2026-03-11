"use client";

import { Building2, HardHat, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { PortalNavItem, PortalType } from "./portalNavConfig";

export interface PortalSidebarProps {
	portalType: PortalType;
	/** Nav items to show (e.g. from getBuilderNavItems / getSubcontractorNavItems, filtered by permissions) */
	navItems: PortalNavItem[];
	/** Current path for active state (defaults to usePathname() when used in Next.js) */
	currentPath?: string;
	/** Show "Switch to Builder/Subcontractor Portal" link */
	hasDualAccess?: boolean;
	/** Path for the other portal (e.g. /subcontractor/dashboard or /builder/dashboard) */
	otherPortalPath?: string;
	/** Label for the other portal link */
	otherPortalLabel?: string;
	/** Called when Sign Out is clicked in the mobile menu */
	onSignOut?: () => void;
	/** Whether the mobile menu overlay is open */
	mobileMenuOpen?: boolean;
	/** Called when user taps overlay or navigates (to close mobile menu) */
	onMobileMenuClose?: () => void;
	/** Optional class for the desktop sidebar container */
	className?: string;
}

const defaultOtherPortalLabel: Record<PortalType, string> = {
	builder: "Switch to Subcontractor Portal",
	subcontractor: "Switch to Builder Portal",
};

export function PortalSidebar({
	portalType,
	navItems,
	currentPath: currentPathProp,
	hasDualAccess = false,
	otherPortalPath,
	otherPortalLabel,
	onSignOut,
	mobileMenuOpen = false,
	onMobileMenuClose,
	className,
}: PortalSidebarProps) {
	const pathname = usePathname();
	const currentPath = currentPathProp ?? pathname ?? "";

	const otherLabel = otherPortalLabel ?? defaultOtherPortalLabel[portalType];
	const otherPath =
		otherPortalPath ??
		(portalType === "builder"
			? "/subcontractor/dashboard"
			: "/builder/dashboard");

	const navLinkClass = (isActive: boolean) =>
		cn(
			"flex items-center gap-3 rounded-lg px-3 py-3 font-medium text-base transition-colors",
			isActive
				? "bg-primary text-primary-foreground"
				: "text-muted-foreground hover:bg-secondary hover:text-foreground",
		);

	const renderNavLinks = (onLinkClick?: () => void) =>
		navItems.map((item) => {
			const ItemIcon = item.icon;
			const isActive = currentPath === item.href;
			return (
				<Link
					key={item.href}
					href={item.href}
					onClick={onLinkClick}
					className={navLinkClass(isActive)}
				>
					<ItemIcon className="h-5 w-5 shrink-0" />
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
		});

	return (
		<>
			{/* Desktop Sidebar */}
			<aside
				className={cn(
					"hidden min-h-[calc(100vh-5rem)] w-64 flex-col border-border border-r bg-card/50 md:flex",
					className,
				)}
			>
				<nav className="flex-1 space-y-1 p-4">{renderNavLinks()}</nav>

				{hasDualAccess && (
					<div className="border-border border-t p-4">
						<Link
							href={otherPath}
							className="flex items-center gap-3 rounded-lg px-3 py-3 font-medium text-accent text-base transition-colors hover:bg-accent/10"
						>
							{portalType === "builder" ? (
								<HardHat className="h-5 w-5 shrink-0" />
							) : (
								<Building2 className="h-5 w-5 shrink-0" />
							)}
							{otherLabel}
						</Link>
					</div>
				)}
			</aside>

			{/* Mobile Menu */}
			{mobileMenuOpen && (
				<div
					className="fixed inset-0 z-40 md:hidden"
					role="dialog"
					aria-modal="true"
					aria-label="Portal menu"
				>
					<div
						className="fixed inset-0 bg-background/80 backdrop-blur-sm"
						onClick={onMobileMenuClose}
						aria-hidden="true"
					/>
					<div className="fixed top-16 right-0 left-0 max-h-[calc(100vh-4rem)] overflow-y-auto border-border border-b bg-card p-4">
						<nav className="space-y-1">
							{renderNavLinks(onMobileMenuClose)}
							{hasDualAccess && (
								<Link
									href={otherPath}
									onClick={onMobileMenuClose}
									className="flex items-center gap-3 rounded-lg px-3 py-3 font-medium text-accent text-base hover:bg-accent/10"
								>
									{portalType === "builder" ? (
										<HardHat className="h-5 w-5 shrink-0" />
									) : (
										<Building2 className="h-5 w-5 shrink-0" />
									)}
									{otherLabel}
								</Link>
							)}
							{onSignOut && (
								<button
									type="button"
									onClick={() => {
										onMobileMenuClose?.();
										onSignOut();
									}}
									className="flex w-full items-center gap-3 rounded-lg px-3 py-3 font-medium text-base text-destructive hover:bg-destructive/10"
								>
									<LogOut className="h-5 w-5 shrink-0" />
									Sign Out
								</button>
							)}
						</nav>
					</div>
				</div>
			)}
		</>
	);
}
