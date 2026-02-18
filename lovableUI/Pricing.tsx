import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Check, ArrowRight, Star, Users, Shield, Zap, Clock, BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";

const subcontractorPlans = [
  {
    name: "Standard",
    description: "Pay as you work",
    price: "Commission-based",
    period: "",
    highlight: "10% base",
    features: [
      "10% standard commission",
      "7.5% after 3+ completed jobs with the same builder",
      "5% on jobs $75k+ (ex GST)",
      "Create verified profile",
      "Browse all available jobs",
      "Submit unlimited bids",
      "Build your reputation with reviews",
      "Get notified about relevant jobs",
    ],
    cta: "Get Started",
    popular: true,
  },
  {
    name: "Premium",
    description: "Stand out from the crowd",
    price: "$75",
    period: "/month",
    highlight: "Priority placement + analytics",
    features: [
      "Priority placement in search results",
      "Featured profile badge",
      "Advanced job alerts",
      "Analytics on your bids",
      "Priority support",
    ],
    cta: "Upgrade",
    popular: false,
  },
];

const builderPlans = [
  {
    name: "Starter",
    description: "Try risk-free, no commitment",
    price: "FREE",
    period: "",
    highlight: "First 3 jobs or 90 days",
    tier: "starter",
    features: [
      "Post up to 3 jobs",
      "Smart matching to vetted subcontractors",
      "Review bids and choose the best fit",
      "Rate and review subcontractors",
      "Build your preferred contacts list",
      "In-app messaging",
      "90-day trial period",
    ],
    cta: "Start Free",
    popular: true,
  },
  {
    name: "Pro",
    description: "For growing builders",
    price: "$150",
    period: "/month",
    highlight: "4-10 jobs or $50k-$150k volume",
    tier: "pro",
    features: [
      "Post up to 10 jobs per month",
      "Everything in Starter",
      "Time tracking for hourly jobs",
      "Priority support response",
      "Verified builder badge",
    ],
    cta: "Upgrade to Pro",
    popular: false,
  },
  {
    name: "Premium",
    description: "For high-volume builders",
    price: "$250",
    period: "/month",
    highlight: "11+ jobs or $150k+ volume",
    tier: "premium",
    features: [
      "Unlimited job postings",
      "Everything in Pro",
      "Dedicated account support",
      "Early access to new features",
    ],
    cta: "Go Premium",
    popular: false,
  },
];

const faqs = [
  {
    q: "How does the subcontractor commission work?",
    a: "Subcontractors pay 10% commission by default, 7.5% after 3+ completed jobs with the same builder, and 5% for jobs $75k+ (ex GST).",
  },
  {
    q: "What do builders pay?",
    a: "Builders start completely free — post your first 3 jobs with no cost and no commitment. After that, choose Pro ($150/month) for up to 10 jobs, or Premium ($250/month) for unlimited jobs. There's also a 90-day cap on the free trial.",
  },
  {
    q: "What happens after 90 days on the free plan?",
    a: "After 90 days, you'll need to upgrade to Pro ($150/month) to continue posting jobs, even if you haven't used all 3 free jobs. This ensures you experience the full platform before committing.",
  },
  {
    q: "How does the review system work?",
    a: "After each completed job, both parties can rate and review each other. These reviews build your reputation and help you get matched to better opportunities.",
  },
];

export default function Pricing() {
  return (
    <main className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="pt-32 pb-20 bg-gradient-hero relative">
        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-3xl mx-auto text-center">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-foreground/10 border border-primary-foreground/20 text-primary-foreground text-sm font-medium mb-6">
              Simple, Transparent Pricing
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-primary-foreground mb-6">
              Get Paid On Time. <span className="text-gradient">Every Time.</span>
            </h1>
            <p className="text-lg text-primary-foreground/80 max-w-2xl mx-auto">
              We secure the payment when quotes are accepted — no money leaves the builder's account until work is approved. Complete the work, get paid instantly.
            </p>
          </div>
        </div>
      </section>

      {/* Subcontractor Pricing */}
      <section className="py-24 -mt-10">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground mb-2">For Subcontractors</h2>
            <p className="text-muted-foreground">Lower rates the more you work with each builder</p>
          </div>
          <div className="grid md:grid-cols-2 gap-8 max-w-3xl mx-auto">
            {subcontractorPlans.map((plan) => (
              <div
                key={plan.name}
                className={cn(
                  "relative p-8 rounded-2xl border transition-all",
                  plan.popular
                    ? "bg-card border-accent shadow-accent"
                    : "bg-card border-border shadow-soft"
                )}
              >
                {plan.popular && (
                  <span className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-accent text-accent-foreground text-sm font-semibold">
                    Most Popular
                  </span>
                )}

                <h3 className="text-xl font-bold text-foreground mb-2">
                  {plan.name}
                </h3>
                <p className="text-muted-foreground text-sm mb-4">
                  {plan.description}
                </p>

                <div className="mb-2">
                  <span className="text-3xl font-extrabold text-foreground">
                    {plan.price}
                  </span>
                  {plan.period && (
                    <span className="text-muted-foreground"> {plan.period}</span>
                  )}
                </div>
                {plan.highlight && (
                  <p className="text-accent font-medium text-sm mb-6">{plan.highlight}</p>
                )}

                <ul className="space-y-3 mb-8">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3">
                      <Check className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                      <span className="text-foreground text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  asChild
                  variant={plan.popular ? "accent" : "outline"}
                  className="w-full"
                  size="lg"
                >
                  <Link to="/get-started">
                    {plan.cta}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
              </div>
            ))}
          </div>

          {/* Commission explanation */}
          <div className="max-w-2xl mx-auto mt-12 p-6 rounded-xl bg-accent/10 border border-accent/20 text-center">
            <div className="flex items-center justify-center gap-2 mb-3">
              <Zap className="w-5 h-5 text-accent" />
              <span className="font-semibold text-foreground">Loyalty Pays Off</span>
            </div>
            <p className="text-muted-foreground text-sm">
              Commission starts at 10%, drops to 7.5% after 3+ completed jobs with the same builder, and is 5% for jobs $75k+ (ex GST).
            </p>
          </div>
        </div>
      </section>

      {/* Builder Pricing */}
      <section className="py-24 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground mb-2">For Builders</h2>
            <p className="text-muted-foreground">Start free, pay only when you're ready to scale</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {builderPlans.map((plan) => (
              <div
                key={plan.name}
                className={cn(
                  "relative p-8 rounded-2xl border transition-all",
                  plan.popular
                    ? "bg-card border-accent shadow-accent"
                    : "bg-card border-border shadow-soft"
                )}
              >
                {plan.popular && (
                  <span className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-accent text-accent-foreground text-sm font-semibold">
                    Start Here
                  </span>
                )}

                <h3 className="text-xl font-bold text-foreground mb-2">
                  {plan.name}
                </h3>
                <p className="text-muted-foreground text-sm mb-4">
                  {plan.description}
                </p>

                <div className="mb-2">
                  <span className="text-4xl font-extrabold text-foreground">
                    {plan.price}
                  </span>
                  {plan.period && (
                    <span className="text-muted-foreground"> {plan.period}</span>
                  )}
                </div>
                {plan.highlight && (
                  <p className="text-accent font-medium text-sm mb-6">{plan.highlight}</p>
                )}

                <ul className="space-y-3 mb-8">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3">
                      <Check className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                      <span className="text-foreground text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  asChild
                  variant={plan.popular ? "accent" : "outline"}
                  className="w-full"
                  size="lg"
                >
                  <Link to="/get-started">
                    {plan.cta}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
              </div>
            ))}
          </div>

          {/* Premium benefits highlight */}
          <div className="max-w-4xl mx-auto mt-16 grid md:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl bg-card border border-border text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                <BadgeCheck className="w-6 h-6 text-accent" />
              </div>
              <h4 className="font-bold text-foreground mb-2">Verified Badge</h4>
              <p className="text-muted-foreground text-sm">Stand out with a verified builder badge that builds trust with subbies.</p>
            </div>
            <div className="p-6 rounded-xl bg-card border border-border text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                <Shield className="w-6 h-6 text-accent" />
              </div>
              <h4 className="font-bold text-foreground mb-2">Secure Payments</h4>
              <p className="text-muted-foreground text-sm">We secure the funds when quotes are accepted, protecting both you and the subbie.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Reputation System Highlight */}
      <section className="py-24 bg-background">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 text-accent text-sm font-medium mb-6">
              <Star className="w-4 h-4" />
              Reputation Matters
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-6">
              Your Work Speaks for Itself
            </h2>
            <p className="text-lg text-muted-foreground mb-12 max-w-2xl mx-auto">
              Every completed job builds your reputation. High-rated subcontractors get recommended first for new jobs, and top builders attract the best trades.
            </p>
            
            <div className="grid md:grid-cols-3 gap-8">
              <div className="p-6 rounded-xl bg-card border border-border">
                <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                  <Star className="w-6 h-6 text-accent" />
                </div>
                <h3 className="font-bold text-foreground mb-2">Build Your Track Record</h3>
                <p className="text-muted-foreground text-sm">Complete jobs, get reviewed, and build a verified history that follows you.</p>
              </div>
              <div className="p-6 rounded-xl bg-card border border-border">
                <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                  <Users className="w-6 h-6 text-accent" />
                </div>
                <h3 className="font-bold text-foreground mb-2">Get Recommended First</h3>
                <p className="text-muted-foreground text-sm">High ratings mean you're shown first when builders post new jobs in your area.</p>
              </div>
              <div className="p-6 rounded-xl bg-card border border-border">
                <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                  <Shield className="w-6 h-6 text-accent" />
                </div>
                <h3 className="font-bold text-foreground mb-2">Trust Works Both Ways</h3>
                <p className="text-muted-foreground text-sm">Subcontractors rate builders too — everyone is accountable.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-24 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Frequently Asked Questions
            </h2>
          </div>
          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {faqs.map((faq) => (
              <div key={faq.q} className="p-6 rounded-xl bg-card border border-border">
                <h4 className="font-bold text-foreground mb-2">{faq.q}</h4>
                <p className="text-muted-foreground text-sm">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
