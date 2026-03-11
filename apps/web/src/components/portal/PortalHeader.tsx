"use client";

import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export type PortalType = "builder" | "subcontractor";

export interface PortalHeaderProps {
	/** Which portal this header represents */
	portalType: PortalType;
	/** User display name shown in header */
	userName?: string;
	/** Optional subtitle (e.g. "— John Smith (Site Manager)") */
	subtitle?: string;
	/** Called when Sign Out is clicked */
	onSignOut?: () => void;
	/** Optional content to render between logo area and user/sign-out (e.g. NotificationBell) */
	rightSlot?: React.ReactNode;
	/** Home URL for logo link (default "/") */
	homeHref?: string;
	/** Optional class name for the header element */
	className?: string;
	/** Whether mobile menu is open; pass with onMobileMenuToggle for the hamburger button */
	mobileMenuOpen?: boolean;
	/** Called when mobile menu button is clicked */
	onMobileMenuToggle?: () => void;
}

const portalLabel: Record<PortalType, string> = {
	builder: "Builder Portal",
	subcontractor: "Subcontractor Portal",
};

export function PortalHeader({
	portalType,
	userName,
	subtitle,
	onSignOut,
	rightSlot,
	homeHref = "/",
	className,
	mobileMenuOpen = false,
	onMobileMenuToggle,
}: PortalHeaderProps) {
	return (
		<header
			className={cn(
				"sticky top-0 z-50 border-emerald-700 border-b bg-emerald-600",
				className,
			)}
		>
			<div className="container mx-auto flex h-20 items-center justify-between px-4">
				<div className="flex items-center gap-6">
					<Link href={homeHref} className="flex items-center gap-3">
						<div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/20">
							<span className="font-bold text-white text-xl">B</span>
						</div>
						<span className="font-bold text-2xl text-black">BuildMatch</span>
					</Link>
					<span className="hidden font-bold text-base text-white/90 sm:inline">
						| {portalLabel[portalType]}
						{subtitle && (
							<span className="ml-1 font-normal text-sm text-white/70">
								{subtitle}
							</span>
						)}
					</span>
				</div>

				<div className="flex items-center gap-4">
					{rightSlot}
					{userName && (
						<span className="hidden font-bold text-base text-white/90 md:inline">
							{userName}
						</span>
					)}
					{onSignOut && (
						<button
							type="button"
							onClick={onSignOut}
							className="hidden h-9 items-center gap-2 rounded-md px-4 font-bold text-base text-white transition-colors hover:bg-white/10 md:flex"
						>
							<LogOut className="h-4 w-4" />
							Sign Out
						</button>
					)}
					{onMobileMenuToggle && (
						<button
							type="button"
							className="rounded-md p-2 text-white transition-colors hover:bg-white/10 md:hidden"
							onClick={onMobileMenuToggle}
							aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
						>
							{mobileMenuOpen ? (
								<X className="h-5 w-5" />
							) : (
								<Menu className="h-5 w-5" />
							)}
						</button>
					)}
				</div>
			</div>
		</header>
	);
}
