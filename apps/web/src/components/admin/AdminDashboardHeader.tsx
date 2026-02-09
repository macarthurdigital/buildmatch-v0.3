import { ArrowLeft, LogOut, Shield } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface AdminDashboardHeaderProps {
	totalPendingApps: number;
	profile: { role: string } | null;
	onSignOut: () => void;
}

export function AdminDashboardHeader({
	totalPendingApps,
	profile,
	onSignOut,
}: AdminDashboardHeaderProps) {
	return (
		<header className="sticky top-0 z-10 border-b bg-card">
			<div className="container mx-auto flex min-w-0 flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-4">
				<div className="flex min-w-0 items-center gap-2 sm:gap-3">
					<Shield className="h-5 w-5 shrink-0 text-primary sm:h-6 sm:w-6" />
					<h1 className="min-w-0 truncate font-bold text-lg sm:text-xl">
						Admin Dashboard
					</h1>
					{totalPendingApps > 0 && (
						<Badge variant="destructive" className="shrink-0 animate-pulse">
							{totalPendingApps} pending
						</Badge>
					)}
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{profile?.role === "builder" && (
						<Button
							variant="outline"
							size="sm"
							asChild
							className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
						>
							<Link href="/builder/dashboard">
								<ArrowLeft className="mr-2 h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Builder Dashboard</span>
								<span className="sm:hidden">Builder</span>
							</Link>
						</Button>
					)}
					{profile?.role === "subcontractor" && (
						<Button
							variant="outline"
							size="sm"
							asChild
							className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
						>
							<Link href="/subcontractor/dashboard">
								<ArrowLeft className="mr-2 h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">
									Subcontractor Dashboard
								</span>
								<span className="sm:hidden">Subcontractor</span>
							</Link>
						</Button>
					)}
					{(!profile ||
						(profile.role !== "builder" &&
							profile.role !== "subcontractor")) && (
						<Button
							variant="outline"
							size="sm"
							asChild
							className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
						>
							<Link href="/">
								<ArrowLeft className="mr-2 h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Back to Home</span>
								<span className="sm:hidden">Home</span>
							</Link>
						</Button>
					)}
					<Button
						variant="ghost"
						onClick={onSignOut}
						className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
					>
						<LogOut className="mr-2 h-4 w-4 shrink-0" />
						<span className="hidden sm:inline">Sign Out</span>
						<span className="sm:hidden">Sign Out</span>
					</Button>
				</div>
			</div>
		</header>
	);
}
