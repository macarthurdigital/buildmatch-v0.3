import Link from "next/link";

export default function CookiesPage() {
	return (
		<main className="min-h-screen bg-background">
			<div className="pt-24 pb-16">
				<div className="container mx-auto px-4">
					<div className="prose prose-neutral dark:prose-invert mx-auto max-w-3xl">
						<h1 className="mb-8 font-bold text-4xl text-foreground md:text-5xl">
							Cookie Policy
						</h1>
						<p className="mb-2 text-muted-foreground text-sm">
							References to &quot;cookies&quot; in this policy include cookies
							and similar technologies.
						</p>
						<p className="mb-6 text-muted-foreground">
							Last updated: February 2026
						</p>

						<h2 className="mt-8 mb-4 font-semibold text-2xl text-foreground">
							1. What Are Cookies
						</h2>
						<p className="mb-4 text-muted-foreground">
							Cookies are small text files that are placed on your computer or
							mobile device when you visit a website. They are widely used to
							make websites work more efficiently and provide information to
							website owners.
						</p>
						<p className="mb-4 text-muted-foreground">
							We may also use similar technologies such as pixels, local
							storage, and analytics tools that operate in a similar way to
							cookies.
						</p>

						<h2 className="mt-8 mb-4 font-semibold text-2xl text-foreground">
							2. How We Use Cookies
						</h2>
						<p className="mb-4 text-muted-foreground">
							BuildMatch uses cookies for the following purposes:
						</p>
						<ul className="mb-4 list-disc space-y-2 pl-6 text-muted-foreground">
							<li>
								<strong>Essential Cookies:</strong> Required for the platform to
								function properly, including authentication and security
								features
							</li>
							<li>
								<strong>Functional Cookies:</strong> Remember your preferences
								and settings to enhance your experience
							</li>
							<li>
								<strong>Analytics Cookies:</strong> Help us understand how
								visitors interact with our platform so we can improve it
							</li>
							<li>
								<strong>Performance Cookies:</strong> Monitor platform
								performance and identify areas for improvement
							</li>
						</ul>
						<p className="mb-4 text-muted-foreground">
							Analytics and performance cookies may be provided by third-party
							services (such as analytics or monitoring tools) to help us
							understand how the platform is used and how it can be improved.
						</p>

						<h2 className="mt-8 mb-4 font-semibold text-2xl text-foreground">
							3. Types of Cookies We Use
						</h2>
						<h3 className="mt-6 mb-3 font-semibold text-foreground text-xl">
							Session Cookies
						</h3>
						<p className="mb-4 text-muted-foreground">
							These temporary cookies are erased when you close your browser.
							They are used to maintain your session while you navigate the
							platform.
						</p>
						<h3 className="mt-6 mb-3 font-semibold text-foreground text-xl">
							Persistent Cookies
						</h3>
						<p className="mb-4 text-muted-foreground">
							These cookies remain on your device for a set period or until you
							delete them. They help us remember your preferences for future
							visits.
						</p>
						<p className="mb-4 text-muted-foreground">
							The duration that cookies remain on your device varies depending
							on their purpose and the provider. Some cookies expire when you
							close your browser, while others may remain for longer periods
							unless deleted.
						</p>

						<h2 className="mt-8 mb-4 font-semibold text-2xl text-foreground">
							4. Third-Party Cookies
						</h2>
						<p className="mb-4 text-muted-foreground">
							Some cookies are placed by third-party services that appear on our
							pages. We use trusted partners for analytics and functionality
							purposes. These third parties have their own privacy policies.
						</p>
						<p className="mb-4 text-muted-foreground">
							These third parties may collect information about your use of the
							platform in accordance with their own privacy policies.
						</p>

						<h2 className="mt-8 mb-4 font-semibold text-2xl text-foreground">
							5. Managing Cookies
						</h2>
						<p className="mb-4 text-muted-foreground">
							Most web browsers allow you to control cookies through their
							settings. You can:
						</p>
						<ul className="mb-4 list-disc space-y-2 pl-6 text-muted-foreground">
							<li>View what cookies are stored and delete them individually</li>
							<li>Block third-party cookies</li>
							<li>Block cookies from particular sites</li>
							<li>Block all cookies from being set</li>
							<li>Delete all cookies when you close your browser</li>
						</ul>
						<p className="mb-4 text-muted-foreground">
							Please note that blocking or deleting cookies may impact your
							experience on our platform and some features may not function
							properly.
						</p>
						<p className="mb-4 text-muted-foreground">
							By continuing to use the platform and accessing it through your
							browser settings, you consent to our use of cookies and similar
							technologies as described in this policy.
						</p>

						<h2 className="mt-8 mb-4 font-semibold text-2xl text-foreground">
							6. Updates to This Policy
						</h2>
						<p className="mb-4 text-muted-foreground">
							We may update this Cookie Policy from time to time. Any changes
							will be posted on this page with an updated revision date.
						</p>

						<h2 className="mt-8 mb-4 font-semibold text-2xl text-foreground">
							7. Related Policies
						</h2>
						<p className="mb-4 text-muted-foreground">
							For more information about how we collect, use, and protect
							personal information, please refer to our{" "}
							<Link
								href="/privacy"
								className="text-accent underline-offset-4 hover:underline"
							>
								Privacy Policy
							</Link>
							.
						</p>

						<h2 className="mt-8 mb-4 font-semibold text-2xl text-foreground">
							8. Contact Us
						</h2>
						<p className="text-muted-foreground">
							If you have questions about our use of cookies, please contact us
							at:{" "}
							<a
								href="mailto:contact@buildmatch.au"
								className="text-accent underline-offset-4 hover:underline"
							>
								contact@buildmatch.au
							</a>
						</p>
					</div>
				</div>
			</div>
		</main>
	);
}
