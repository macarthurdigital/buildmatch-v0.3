import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
	{
	  question: "What is BuildMatch?",
	  answer: "BuildMatch is a digital marketplace connecting builders with verified subcontractors across Australia. We use smart matching to notify the right trades about relevant jobs — electricians see electrical jobs, plumbers see plumbing jobs. No spam, just work.",
	},
	{
	  question: "How does pricing work for subcontractors?",
	  answer: "Subcontractors pay a 10% base commission. After 3+ completed jobs with the same builder, your commission drops to 7.5% for that builder. For jobs $75k+ (ex GST), commission is 5% (this takes priority over the repeat rate). Premium ($75/month) is about visibility and tools — not a flat commission rate.",
	},
	{
	  question: "How does pricing work for builders?",
	  answer: "We offer three tiers: Starter (free for your first 3 jobs or 90 days), Pro ($150/month for 4-10 jobs with smart matching and verified badge), and Premium ($250/month for unlimited jobs plus dedicated support and early access to new features). All paid plans include access to vetted subcontractors and secure payment processing.",
	},
	{
	  question: "How are payments processed?",
	  answer: "We handle all the payment stuff for you. When a builder accepts a quote, the agreed amount is secured before work begins. Once the job is completed and the builder approves the work, payment goes straight to the subbie. No more chasing invoices.",
	},
	{
	  question: "How are payments protected?",
	  answer: "We secure the funds when a quote is accepted, protecting subbies from non-payment and builders from paying for incomplete work. You do the job, you get paid. Simple as that. BuildMatch takes a small commission from completed jobs.",
	},
	{
	  question: "How are builders and subcontractors verified?",
	  answer: "Both builders and subcontractors go through a vetting process. We check licenses, insurance documents, and ABN details. Only approved members can access the platform. Plus, our review system builds ongoing reputation for quality work and reliable payments.",
	},
	{
	  question: "What trades are available on BuildMatch?",
	  answer: "We support electricians, plumbers, carpenters, painters, tilers, roofers, landscapers, concreters, bricklayers, plasterers, air conditioning technicians, glaziers, flooring specialists, demolition, excavation, and more.",
	},
	{
	  question: "How does the bidding process work?",
	  answer: "Builders post job details including scope, location, timeline, and budget range. Matched subcontractors get notified and can request a site visit before bidding to properly assess the work. After the site check, they submit bids with their price and estimated completion time. Builders review bids and choose the best fit.",
	},
	{
	  question: "What areas does BuildMatch cover?",
	  answer: "BuildMatch operates across Australia. Subcontractors specify their service areas, and our matching system connects them with jobs in those locations.",
	},
	{
	  question: "How do I get started?",
	  answer: "Sign up as either a builder or subcontractor. Complete your profile with relevant details. Subcontractors go through a quick verification process. Once approved, you can start bidding on jobs or posting projects.",
	},
	{
	  question: "Why should subbies use BuildMatch instead of other platforms?",
	  answer: "Secure, on-time payments are the big one — we lock in the payment when a quote is accepted, so you’re not chasing invoices. Plus: smart notifications mean you only see relevant jobs, repeat work is rewarded (7.5% after 3+ completed jobs with the same builder), and big jobs ($75k+ ex GST) are 5%.",
	},
	{
	  question: "Who is liable for delivering work — the builder, subcontractor, or BuildMatch?",
	  answer: "Subcontractors are responsible for scoping and delivering work for builders, including agreeing on terms and deliverables. As per our Terms of Service, builders and subcontractors are independent contractors and BuildMatch is not responsible for the quality of work. BuildMatch acts solely as a technology platform to connect parties — all contracts, works, and obligations are strictly between users.",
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
