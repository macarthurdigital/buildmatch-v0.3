import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function CTA() {
	return (
		<section className="bg-background py-16 sm:py-24">
			<div className="container mx-auto px-4">
				<div className="mx-auto max-w-4xl text-center">
					<h2 className="mb-4 font-bold text-3xl text-foreground tracking-tight sm:mb-6 sm:text-4xl md:text-5xl lg:text-6xl">
						Apply to join the inner circle.
						<br />
						Build with the best.
					</h2>
					<p className="mx-auto mb-8 max-w-xl text-base text-muted-foreground sm:mb-10 sm:text-lg md:text-xl">
						An exclusive network of Australia's elite builders and trades — by
						invitation only. Vetted members. Trusted connections. A network that
						protects its own.
					</p>

					<div className="flex flex-col justify-center gap-3 sm:flex-row sm:gap-4">
						<Button
							variant="success"
							size="lg"
							className="w-full sm:w-auto"
							asChild
						>
							<Link to="/signup/builder">
								I'm a Builder
								<ArrowRight className="h-5 w-5" />
							</Link>
						</Button>
						<Button
							variant="outline"
							size="lg"
							className="w-full border-foreground/20 hover:bg-foreground/5 sm:w-auto"
							asChild
						>
							<Link to="/signup/subcontractor">I'm a Subcontractor</Link>
						</Button>
					</div>

					<p className="mt-6 text-muted-foreground text-xs sm:mt-8 sm:text-sm">
						Vetted & referred • Trusted network • Earn your place
					</p>
				</div>
			</div>
		</section>
	);
}
