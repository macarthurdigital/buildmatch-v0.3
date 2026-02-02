import { Check, ArrowRight } from "lucide-react";

const benefits = [
  {
    audience: "Builders",
    benefit: "gain exclusive access to a hand-picked network of elite trades — vetted, referred, and trusted.",
  },
  {
    audience: "Elite tradies",
    benefit: "join an inner circle that values your craft and connects you with builders who demand excellence.",
  },
  {
    audience: "Merit matters",
    benefit: "top performers rise to the top. Underperformers are shown the door. We protect the network.",
  },
  {
    audience: "Built by tradies",
    benefit: "we understand the industry because we've lived it. This is our network too — and we're selective about who joins.",
  },
];

export function Testimonials() {
  return (
    <section className="py-16 sm:py-24 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-10 sm:mb-16">
            <span className="inline-block px-3 py-1 rounded-full bg-foreground text-background text-xs font-semibold uppercase tracking-wider mb-4 sm:mb-6">
              Exclusive Membership
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4 sm:mb-6">
              Why the Best Builders & Trades
              <br />
              <span className="text-muted-foreground">Apply to Join</span>
            </h2>
          </div>

          <div className="space-y-3 sm:space-y-4">
            {benefits.map((item, index) => (
              <div
                key={index}
                className="flex items-start gap-3 sm:gap-4 p-4 sm:p-6 rounded-xl sm:rounded-2xl bg-card border border-border hover:border-foreground/20 transition-all duration-300"
              >
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-foreground flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 sm:w-5 sm:h-5 text-background" />
                </div>
                <p className="text-sm sm:text-base md:text-lg text-foreground pt-1 sm:pt-1.5">
                  <span className="font-semibold">{item.audience}:</span>{" "}
                  <span className="text-muted-foreground">{item.benefit}</span>
                </p>
              </div>
            ))}
          </div>

          {/* Vision */}
          <div className="mt-10 sm:mt-16 p-6 sm:p-8 md:p-10 rounded-2xl sm:rounded-3xl bg-foreground text-background text-center">
            <h3 className="text-xl sm:text-2xl md:text-3xl font-bold mb-3 sm:mb-4">
              An Exclusive Inner Circle, Not a Marketplace
            </h3>
            <p className="text-sm sm:text-base md:text-lg opacity-80 mb-5 sm:mb-6 max-w-2xl mx-auto">
              Other platforms let anyone in. We don't. BuildMatch is an invitation-only network of Australia's elite builders and trades. Both builders and subcontractors are vetted, referred, and approved. This is where the best connect with the best.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-xs sm:text-sm">
              <span className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-background/10">
                By invitation only
              </span>
              <ArrowRight className="w-4 h-4 opacity-50 hidden sm:block" />
              <span className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-background/10">
                Vetted members
              </span>
              <ArrowRight className="w-4 h-4 opacity-50 hidden sm:block" />
              <span className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-background/10">
                Earn your place
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
