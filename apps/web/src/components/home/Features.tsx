import { Shield, CreditCard, Star, Banknote, MapPin } from "lucide-react";

const approaches = [
  {
    icon: CreditCard,
    title: "Payments Secured Upfront",
    description: "When a quote is accepted, we secure the payment straight away. The builder isn't charged until the work is done and approved.",
    highlight: true,
  },
  {
    icon: MapPin,
    title: "Site Visits Before Bidding",
    description: "Members can request to visit the job site before quoting. Better estimates mean fewer surprises for everyone.",
  },
  {
    icon: Star,
    title: "Reviews Determine Standing",
    description: "Every job builds your track record within the network. Top performers rise. Underperformers are removed.",
  },
  {
    icon: Shield,
    title: "Vetted & Referred",
    description: "This isn't an open marketplace. Both builders and subcontractors are vetted and referred. You have to earn your place.",
  },
];

export function Features() {
  return (
    <section className="py-24 bg-background">
      <div className="container mx-auto px-4">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block px-3 py-1 rounded-full bg-foreground text-background text-xs font-semibold uppercase tracking-wider mb-6">
            Why BuildMatch
          </span>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-6">
            An exclusive inner circle.
            <br />
            <span className="text-muted-foreground">Where the best connect with the best.</span>
          </h2>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-6xl mx-auto">
          {approaches.map((approach, index) => (
            <div
              key={approach.title}
              className={`group p-8 rounded-2xl border transition-all duration-300 hover:shadow-soft ${
                approach.highlight 
                  ? 'bg-gradient-to-br from-emerald-500/10 to-accent/10 border-emerald-500/30 hover:border-emerald-500/50' 
                  : 'border-border hover:border-foreground/20'
              }`}
            >
              <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-6 ${
                approach.highlight ? 'bg-emerald-500' : 'bg-foreground'
              }`}>
                <approach.icon className="w-6 h-6 text-background" />
              </div>
              <h3 className={`text-xl font-bold mb-3 ${approach.highlight ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'}`}>
                {approach.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                {approach.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
