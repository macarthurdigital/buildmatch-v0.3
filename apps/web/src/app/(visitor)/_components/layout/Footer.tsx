"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { Logo } from "@/components/Logo";

const footerLinks = {
	Platform: [
		{ name: "How It Works", href: "/how-it-works" },
		{ name: "Pricing", href: "/pricing" },
		{ name: "FAQ", href: "/faq" },
	],
	Company: [
		{ name: "About Us", href: "/about" },
		{ name: "Contact", href: "/contact" },
		{ name: "Contact Sales", href: "/contact-sales" },
	],
	Legal: [
		{ name: "Privacy Policy", href: "/privacy" },
		{ name: "Terms of Service", href: "/terms" },
		{ name: "Cookie Policy", href: "/cookies" },
	],
};

export function Footer() {
	const { resolvedTheme } = useTheme();
	const logoInvert = resolvedTheme !== "dark";

	return (
		<footer className="bg-primary dark:bg-background text-primary-foreground dark:text-primary w-full">
			<div className="container mx-auto px-4 py-16">
				<div className="grid grid-cols-2 gap-8 md:grid-cols-4 lg:gap-16">
					{/* Brand */}
					<div className="col-span-2 md:col-span-1">
						<Link href="/" className="mb-4 inline-block">
							<Logo width={140} invert={logoInvert} />
						</Link>
						<p className="text-primary-foreground/80 dark:text-primary/80 text-sm leading-relaxed">
							Connecting builders with trusted subcontractors across Australia.
						</p>
					</div>

					{/* Links */}
					{Object.entries(footerLinks).map(([category, links]) => (
						<div key={category}>
							<h4 className="mb-4 font-semibold">{category}</h4>
							<ul className="space-y-3">
								{links.map((link) => (
									<li key={link.name}>
										<Link
											href={link.href as any}
											className="text-primary-foreground/80 dark:text-primary/80 text-sm transition-colors hover:text-primary-foreground dark:hover:text-primary"
										>
											{link.name}
										</Link>
									</li>
								))}
							</ul>
						</div>
					))}
				</div>

				{/* Tagline */}
				<div className="mt-12 border-primary-foreground/20 dark:border-primary/20 border-t pt-8">
					<div className="mb-6 text-center">
						<p className="font-bold text-2xl tracking-tight">BuildMatch</p>
						<p className="font-medium text-accent text-lg">BuildBetter</p>
					</div>
					<div className="flex flex-col items-center justify-between gap-4 md:flex-row">
						<p className="text-primary-foreground/70 dark:text-primary/70 text-sm">
							© {new Date().getFullYear()} BuildMatch. All rights reserved.
						</p>
						<p className="text-primary-foreground/70 dark:text-primary/70 text-sm">Made in Australia</p>
					</div>
				</div>
			</div>
		</footer>
	);
}
