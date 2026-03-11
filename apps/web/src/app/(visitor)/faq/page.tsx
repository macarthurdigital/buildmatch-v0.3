import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
	{
		question: "What is BuildMatch?",
		answer:
			"BuildMatch is a digital marketplace connecting builders with verified subcontractors across Australia. We use smart matching to notify the right trades about relevant jobs — electricians see electrical jobs, plumbers see plumbing jobs. No spam, just work.",
	},
	{
		question: "How does pricing work for subcontractors?",
		answer:
			"Subcontractors pay a 10% base commission. After 3+ completed jobs with the same builder, your commission drops to 7.5% for that builder. Jobs from $75k-$150k (ex GST) are 7.5%, and jobs above $150k (ex GST) are 5%. Premium ($75/month) is about visibility and tools — not a flat commission rate.",
	},
	{
		question: "How does pricing work for builders?",
		answer:
			"We offer three tiers: Starter (free with unlimited job posting and a 90-day full-feature trial), Pro ($150/month with advanced tools and support), and Premium ($250/month with dedicated support and advanced features for higher-volume builders). All paid plans include access to vetted subcontractors and secure payment processing.",
	},
	{
		question: "How are payments processed?",
		answer:
			"We handle payments through the platform. Jobs are broken into milestones. When you complete a phase and the builder approves it, they pay that milestone and you're paid straight away. No chasing invoices.",
	},
	{
		question: "How are payments protected?",
		answer:
			"Payments are milestone-based: the builder pays when they approve each completed phase, and you're paid straight away. Builders are rated on payment speed, and slow payers are blocked from posting new jobs. BuildMatch takes a small commission from completed jobs.",
	},
	{
		question: "How are builders and subcontractors verified?",
		answer:
			"Both builders and subcontractors go through a vetting process. We check licenses, insurance documents, and ABN details. Only approved members can access the platform. Plus, our review system builds ongoing reputation for quality work and reliable payments.",
	},
	{
		question: "What trades are available on BuildMatch?",
		answer:
			"We support electricians, plumbers, carpenters, painters, tilers, roofers, landscapers, concreters, bricklayers, plasterers, air conditioning technicians, glaziers, flooring specialists, demolition, excavation, and more.",
	},
	{
		question: "How does the bidding process work?",
		answer:
			"Builders post job details including scope, location, timeline, and budget range. Matched subcontractors get notified and can request a site visit before bidding to properly assess the work. After the site check, they submit bids with their price and estimated completion time. Builders review bids and choose the best fit.",
	},
	{
		question: "What areas does BuildMatch cover?",
		answer:
			"BuildMatch operates across Australia. Subcontractors specify their service areas, and our matching system connects them with jobs in those locations.",
	},
	{
		question: "How do I get started?",
		answer:
			"Sign up as either a builder or subcontractor. Complete your profile with relevant details. Subcontractors go through a quick verification process. Once approved, you can start bidding on jobs or posting projects.",
	},
	{
		question: "Why should subbies use BuildMatch instead of other platforms?",
		answer:
			"On-time, milestone-based payments — you get paid when the builder approves each phase, so you’re not chasing invoices. Plus: smart notifications for relevant jobs, repeat work rewarded (7.5% after 3+ jobs with the same builder), jobs from $75k-$150k (ex GST) at 7.5%, and jobs above $150k (ex GST) at 5%.",
	},
	{
		question:
			"Who is liable for delivering work — the builder, subcontractor, or BuildMatch?",
		answer:
			"Subcontractors are responsible for scoping and delivering work for builders, including agreeing on terms and deliverables. As per our Terms of Service, builders and subcontractors are independent contractors and BuildMatch is not responsible for the quality of work. BuildMatch acts solely as a technology platform to connect parties — all contracts, works, and obligations are strictly between users.",
	},
];

export default function FAQ() {
	return (
		<main className="min-h-screen bg-background">
			<div className="pt-24 pb-16">
				<div className="container mx-auto px-4">
					<div className="mx-auto max-w-3xl">
						<h1 className="mb-4 text-center font-bold text-4xl text-foreground md:text-5xl">
							Frequently Asked Questions
						</h1>
						<p className="mb-12 text-center text-lg text-muted-foreground">
							Find answers to common questions about BuildMatch
						</p>

						<Accordion type="single" collapsible className="w-full">
							{faqs.map((faq, index) => (
								<AccordionItem key={index} value={`item-${index}`}>
									<AccordionTrigger className="text-left text-foreground">
										{faq.question}
									</AccordionTrigger>
									<AccordionContent className="text-muted-foreground">
										{faq.answer}
									</AccordionContent>
								</AccordionItem>
							))}
						</Accordion>
					</div>
				</div>
			</div>
		</main>
	);
}
