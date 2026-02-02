import Link from "next/link";
import { Button } from "@/components/ui/button";
import { 
  ArrowRight, FileText, Users, Handshake, Star, CheckCircle, Bell, HardHat, Shield, 
  MapPin
} from "lucide-react";

const steps = [
  {
    number: "1",
    icon: FileText,
    title: "Post Your Project",
    description:
      "Builders create a detailed project brief including scope, timeline, and location. Select your trade type and we'll handle the rest.",
  },
  {
    number: "2",
    icon: Bell,
    title: "Right Trades Get Notified",
    description:
      "Sparkies see electrical jobs. Plumbers see plumbing. We notify only the relevant trades in your area — no spam, no time wasters.",
  },
  {
    number: "3",
    icon: MapPin,
    title: "Site Visit Before Bidding",
    description:
      "Subbies can request to visit the job site before submitting a quote. Better estimates mean fewer surprises for everyone.",
  },
  {
    number: "4",
    icon: Users,
    title: "Receive Bids from Vetted Members",
    description:
      "Only our hand-picked members receive job alerts. View their verified profiles, ratings, and track records to make informed decisions.",
  },
  {
    number: "5",
    icon: Handshake,
    title: "Select & Connect",
    description:
      "Compare bids, message contractors directly, and select the best fit for your project. All communications are tracked in one place.",
  },
  {
    number: "6",
    icon: CheckCircle,
    title: "Complete & Pay Securely",
    description:
      "Track project milestones, manage timelines, and handle payments through the platform. Payment is only released when work is approved.",
  },
  {
    number: "7",
    icon: Star,
    title: "Rate & Review",
    description:
      "After project completion, both parties leave ratings and reviews. This builds reputations and helps everyone make better decisions.",
  },
];




export default function HowItWorks() {
  return (
    <main className="min-h-screen bg-background">

      {/* Hero */}
      <section className="pt-32 pb-20 bg-gradient-hero relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjAzKSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-50" />
        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-3xl mx-auto text-center">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-foreground/10 border border-primary-foreground/20 text-primary-foreground text-sm font-medium mb-6">
              <HardHat className="w-4 h-4" />
              Vetted & Referred
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-primary-foreground mb-6">
              How <span className="text-gradient">BuildMatch</span> Works
            </h1>
            <p className="text-lg text-primary-foreground/80 max-w-2xl mx-auto">
              We've been on the tools. We built an exclusive network where the best find the best — 
              and everyone else is shown the door.
            </p>
          </div>
        </div>
      </section>


      {/* Steps */}
      <section className="py-24">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              From Job Post to Payment
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              We've stripped out all the faff. Here's how it works, step by step.
            </p>
          </div>

          <div className="max-w-4xl mx-auto mb-10">
            <div className="rounded-2xl border border-border bg-muted/30 p-5 sm:p-6">
              <p className="text-foreground font-semibold mb-1">
                Running a building company with multiple sites?
              </p>
              <p className="text-muted-foreground">
                Keep each site organised under its own project hub (plans, schedules, photos, access notes), delegate Site Managers per project, and post multiple jobs faster using the saved site details.
              </p>
            </div>
          </div>

          <div className="max-w-4xl mx-auto">
            {steps.map((step, index) => (
              <div
                key={step.number}
                className="relative flex gap-8 pb-16 last:pb-0"
              >
                {index !== steps.length - 1 && (
                  <div className="absolute left-7 top-14 w-0.5 h-full bg-border" />
                )}

                <div className="relative z-10 w-14 h-14 rounded-full flex items-center justify-center shrink-0 bg-gradient-accent">
                  <span className="text-accent-foreground font-bold text-lg">
                    {step.number}
                  </span>
                </div>

                <div className="flex-1 pt-2">
                  <div className="flex items-center gap-3 mb-3">
                    <step.icon className="w-6 h-6 text-accent" />
                    <h3 className="text-2xl font-bold text-foreground">
                      {step.title}
                    </h3>
                  </div>
                  <p className="text-muted-foreground leading-relaxed text-lg">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* For Subcontractors - Payment Guarantee */}
      <section className="py-16 sm:py-24 bg-gradient-to-br from-emerald-500/5 via-background to-accent/5 relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgwLDAsMCwwLjAzKSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-50" />
        
        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-5xl mx-auto">
            {/* Header */}
            <div className="text-center mb-10 sm:mb-16">
              <span className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm font-medium mb-4">
                <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                For Subcontractors
              </span>
              <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4">
                Get Paid On Time.
                <br />
                <span className="text-emerald-600 dark:text-emerald-400">Every Single Time.</span>
              </h2>
              <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto">
                When a builder accepts your quote, we secure the payment straight away. Complete the job, get paid instantly. No more chasing invoices.
              </p>
            </div>

            {/* Payment Flow Visual - 6 Steps */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 md:gap-6 mb-8 sm:mb-12">
              {[
                { step: 1, title: "Quote Accepted", description: "Builder accepts your $20,000 quote" },
                { step: 2, title: "Payment Secured", description: "We lock in the payment — no money leaves until work is approved" },
                { step: 3, title: "Job Starts", description: "You begin work with payment secured" },
                { step: 4, title: "Milestone Submitted", description: "You complete a phase and submit for $5,000" },
                { step: 5, title: "Builder Approves", description: "Builder reviews and clicks approve" },
                { step: 6, title: "You Get Paid", description: "Only $5,000 is charged — you're paid instantly" },
              ].map((step, index) => (
                <div key={index} className="relative">
                  <div className="bg-card border border-border rounded-xl sm:rounded-2xl p-4 sm:p-6 text-center transition-colors h-full hover:border-emerald-500/30">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center mx-auto mb-2 sm:mb-3 text-xs sm:text-sm font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      {step.step}
                    </div>
                    <h3 className="font-bold text-foreground text-sm sm:text-base mb-1">{step.title}</h3>
                    <p className="text-xs sm:text-sm text-muted-foreground">{step.description}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Key Message */}
            <div className="bg-card border border-emerald-500/20 rounded-xl sm:rounded-2xl p-5 sm:p-8 md:p-10 mb-6 sm:mb-8">
              <div className="flex flex-col sm:flex-row items-start gap-3 sm:gap-4 mb-5 sm:mb-6">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                  <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-foreground mb-2">How We Protect Your Payment</h3>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    When a builder accepts your quote, we <span className="text-foreground font-medium">secure the full amount</span> — it's locked in and ready to go. 
                    The builder isn't charged until you complete the work and they approve it. <span className="text-foreground font-medium">Simple as that.</span>
                  </p>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4 sm:gap-6 pt-5 sm:pt-6 border-t border-border">
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-emerald-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="font-medium text-foreground text-sm sm:text-base">No upfront charge for builders</div>
                    <p className="text-xs sm:text-sm text-muted-foreground">Money is only captured when milestones are approved</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-emerald-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="font-medium text-foreground text-sm sm:text-base">Instant payout for subbies</div>
                    <p className="text-xs sm:text-sm text-muted-foreground">Get paid immediately when work is approved</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Key Benefits */}
            <div className="bg-card border border-border rounded-xl sm:rounded-2xl p-5 sm:p-8 md:p-10">
              <div className="grid grid-cols-3 gap-4 sm:gap-8">
                <div className="text-center">
                  <div className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mb-1 sm:mb-2">$0</div>
                  <div className="text-foreground font-medium text-xs sm:text-sm md:text-base">Charged Upfront</div>
                  <p className="text-xs text-muted-foreground mt-1 hidden sm:block">Payment secured — no money moves yet</p>
                </div>
                <div className="text-center">
                  <div className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mb-1 sm:mb-2">Milestone</div>
                  <div className="text-foreground font-medium text-xs sm:text-sm md:text-base">Based</div>
                  <p className="text-xs text-muted-foreground mt-1 hidden sm:block">Break big jobs into manageable chunks</p>
                </div>
                <div className="text-center">
                  <div className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mb-1 sm:mb-2">Instant</div>
                  <div className="text-foreground font-medium text-xs sm:text-sm md:text-base">Payout</div>
                  <p className="text-xs text-muted-foreground mt-1 hidden sm:block">No waiting 30, 60, or 90 days</p>
                </div>
              </div>
            </div>

            {/* CTA */}
            <div className="text-center mt-8 sm:mt-10">
              <Button variant="accent" size="lg" asChild>
                <Link href="/signup/subcontractor">
                  Apply for Membership
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Founder Callout */}
      <section className="py-16 border-y border-border">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-center gap-6 text-center md:text-left">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-accent to-primary flex items-center justify-center shrink-0">
              <HardHat className="w-8 h-8 text-white" />
            </div>
            <div>
              <p className="text-foreground font-semibold text-lg">
                "Founded by a chippie with 12 years on the tools."
              </p>
              <p className="text-muted-foreground">
                We know the pain points because we've lived them — on both sides of the job.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-muted/50">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-6">
            Ready to Apply?
          </h2>
          <p className="text-muted-foreground text-lg mb-8 max-w-xl mx-auto">
            Join Australia's most exclusive network of elite construction professionals. Vetted & referred.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button variant="accent" size="lg" asChild>
              <Link href="/signup/builder">
                Apply as Builder
                <ArrowRight className="w-5 h-5" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/signup/subcontractor">
                Apply as Subcontractor
              </Link>
            </Button>
          </div>
        </div>
      </section>

    </main>
  );
}
