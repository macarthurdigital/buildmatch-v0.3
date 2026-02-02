import { ArrowRight, Bell } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

import { CTA } from "./_components/home/CTA";
import { Hero } from "./_components/home/Hero";
import { Problems } from "./_components/home/Problems";
import { BuilderDashboardPreview } from "./_components/how-it-works/BuilderDashboardPreview";

const Index = () => {
	return (
		<main className="min-h-screen bg-background">
			<Hero />

			{/* Builder Dashboard Preview */}
			<section className="bg-muted/30 py-12 sm:py-16 lg:py-20">
				<div className="container mx-auto px-4">
					<div className="mx-auto max-w-6xl">
						<div className="mb-8 text-center sm:mb-12">
							<span className="mb-3 inline-flex items-center gap-2 rounded-full bg-accent/10 px-3 py-1.5 font-medium text-accent text-xs sm:mb-4 sm:px-4 sm:py-2 sm:text-sm">
								<Bell className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
								Exclusive Member Matching
							</span>
							<h2 className="mb-3 font-bold text-2xl text-foreground sm:mb-4 sm:text-3xl md:text-4xl">
								Your Elite Network, One Dashboard
							</h2>
							<p className="mx-auto max-w-2xl text-muted-foreground text-sm sm:text-base md:text-lg">
								When you post a job, only our vetted, hand-picked members
								receive the alert. Compare their quotes, ratings, and track
								record all in one place.
							</p>
						</div>

						<div className="relative">
							<div className="absolute -top-6 -left-6 h-16 w-16 rounded-full bg-accent/10 blur-3xl sm:h-24 sm:w-24" />
							<div className="absolute -right-6 -bottom-6 h-20 w-20 rounded-full bg-primary/10 blur-3xl sm:h-32 sm:w-32" />
							<BuilderDashboardPreview />
						</div>

						<div className="mt-6 text-center sm:mt-8">
							<Button
								variant="accent"
								size="lg"
								className="w-full sm:w-auto"
								asChild
							>
								<Link href="/signup/builder">
									Apply for Membership
									<ArrowRight className="h-5 w-5" />
								</Link>
							</Button>
						</div>
					</div>
				</div>
			</section>

			<Problems />
			<CTA />
		</main>
	);
};

export default Index;
