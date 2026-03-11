import { Building2, ChevronDown, HardHat, Menu, X } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const navLinks = [
	{ name: "How It Works", href: "/how-it-works" },
	{ name: "Pricing", href: "/pricing" },
	{ name: "About", href: "/about" },
	{ name: "Contact", href: "/contact" },
];

export function Navbar() {
	const [isOpen, setIsOpen] = useState(false);
	const location = useLocation();

	return (
		<nav className="fixed top-0 right-0 left-0 z-50 border-border/50 border-b bg-card/95 backdrop-blur-md">
			<div className="container mx-auto px-4">
				<div className="flex h-20 items-center justify-between md:h-24">
					{/* Logo */}
					<Link to="/" className="flex items-center gap-3">
						<div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-600">
							<span className="font-bold text-2xl text-white">B</span>
						</div>
						<span className="bg-gradient-to-r from-emerald-600 to-emerald-500 bg-clip-text font-bold text-2xl text-transparent">
							BuildMatch
						</span>
					</Link>

					{/* Desktop Navigation */}
					<div className="hidden items-center gap-8 md:flex">
						{navLinks.map((link) => (
							<Link
								key={link.name}
								to={link.href}
								className={cn(
									"font-bold text-base transition-colors hover:text-foreground",
									location.pathname === link.href
										? "text-foreground"
										: "text-muted-foreground",
								)}
							>
								{link.name}
							</Link>
						))}
					</div>

					{/* Desktop CTAs */}
					<div className="hidden items-center gap-3 md:flex">
						<Button
							variant="ghost"
							size="sm"
							className="font-bold text-base"
							asChild
						>
							<Link to="/builder/dashboard" className="flex items-center gap-2">
								<Building2 className="h-4 w-4" />
								Builder
							</Link>
						</Button>
						<Button
							variant="ghost"
							size="sm"
							className="font-bold text-base"
							asChild
						>
							<Link
								to="/subcontractor/dashboard"
								className="flex items-center gap-2"
							>
								<HardHat className="h-4 w-4" />
								Subcontractor
							</Link>
						</Button>
						<Button
							variant="ghost"
							size="sm"
							className="font-bold text-base"
							asChild
						>
							<Link to="/login">Sign In</Link>
						</Button>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									size="sm"
									variant="success"
									className="gap-1 font-bold text-base"
								>
									Get Started
									<ChevronDown className="h-4 w-4" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className="w-48">
								<DropdownMenuItem asChild>
									<Link
										to="/signup/builder"
										className="flex cursor-pointer items-center gap-2"
									>
										<Building2 className="h-4 w-4" />
										I'm a Builder
									</Link>
								</DropdownMenuItem>
								<DropdownMenuItem asChild>
									<Link
										to="/signup/subcontractor"
										className="flex cursor-pointer items-center gap-2"
									>
										<HardHat className="h-4 w-4" />
										I'm a Subcontractor
									</Link>
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</div>

					{/* Mobile Menu Button */}
					<button
						className="p-2 md:hidden"
						onClick={() => setIsOpen(!isOpen)}
						aria-label="Toggle menu"
					>
						{isOpen ? (
							<X className="h-6 w-6 text-foreground" />
						) : (
							<Menu className="h-6 w-6 text-foreground" />
						)}
					</button>
				</div>

				{/* Mobile Menu */}
				{isOpen && (
					<div className="animate-fade-up border-border/50 border-t py-4 md:hidden">
						<div className="flex flex-col gap-4">
							{navLinks.map((link) => (
								<Link
									key={link.name}
									to={link.href}
									className={cn(
										"py-2 font-medium text-base transition-colors",
										location.pathname === link.href
											? "text-foreground"
											: "text-muted-foreground",
									)}
									onClick={() => setIsOpen(false)}
								>
									{link.name}
								</Link>
							))}

							{/* Portal Links */}
							<div className="flex flex-col gap-2 border-border/50 border-t pt-4">
								<Link
									to="/builder/dashboard"
									className="flex items-center gap-2 py-2 text-foreground"
									onClick={() => setIsOpen(false)}
								>
									<Building2 className="h-4 w-4" />
									Builder
								</Link>
								<Link
									to="/subcontractor/dashboard"
									className="flex items-center gap-2 py-2 text-foreground"
									onClick={() => setIsOpen(false)}
								>
									<HardHat className="h-4 w-4" />
									Subcontractor
								</Link>
							</div>

							<div className="flex flex-col gap-2 border-border/50 border-t pt-4">
								<Button variant="outline" className="w-full" asChild>
									<Link to="/login" onClick={() => setIsOpen(false)}>
										Sign In
									</Link>
								</Button>
								<Button variant="success" className="w-full" asChild>
									<Link to="/signup/builder" onClick={() => setIsOpen(false)}>
										Get Started
									</Link>
								</Button>
							</div>
						</div>
					</div>
				)}
			</div>
		</nav>
	);
}
