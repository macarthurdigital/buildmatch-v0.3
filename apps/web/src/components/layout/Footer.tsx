import { Link } from "react-router-dom";

const footerLinks = {
	Platform: [
		{ name: "How It Works", href: "/how-it-works" },
		{ name: "Pricing", href: "/pricing" },
		{ name: "FAQ", href: "/faq" },
	],
	Company: [
		{ name: "About Us", href: "/about" },
		{ name: "Contact", href: "/contact" },
	],
	Legal: [
		{ name: "Privacy Policy", href: "/privacy" },
		{ name: "Terms of Service", href: "/terms" },
		{ name: "Cookie Policy", href: "/cookies" },
	],
};

export function Footer() {
	return (
		<footer className="bg-foreground text-background">
			<div className="container mx-auto px-4 py-16">
				<div className="grid grid-cols-2 gap-8 md:grid-cols-4 lg:gap-16">
					{/* Brand */}
					<div className="col-span-2 md:col-span-1">
						<Link to="/" className="mb-4 flex items-center gap-2">
							<div className="flex h-10 w-10 items-center justify-center rounded-lg bg-background">
								<span className="font-bold text-foreground text-xl">B</span>
							</div>
							<span className="font-bold text-xl">BuildMatch</span>
						</Link>
						<p className="text-background/60 text-sm leading-relaxed">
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
											to={link.href}
											className="text-background/60 text-sm transition-colors hover:text-background"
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
				<div className="mt-12 border-background/20 border-t pt-8">
					<div className="mb-6 text-center">
						<p className="font-bold text-2xl tracking-tight">BuildMatch</p>
						<p className="font-medium text-accent text-lg">BuildBetter</p>
					</div>
					<div className="flex flex-col items-center justify-between gap-4 md:flex-row">
						<p className="text-background/50 text-sm">
							© {new Date().getFullYear()} BuildMatch. All rights reserved.
						</p>
						<p className="text-background/50 text-sm">Made in Australia</p>
					</div>
				</div>
			</div>
		</footer>
	);
}
