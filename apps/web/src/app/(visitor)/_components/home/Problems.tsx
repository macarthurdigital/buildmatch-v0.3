import { 
    HardHat, 
    Briefcase, 
    FileText,
    Receipt,
    Clock,
    MessageSquare,
    Users,
    TrendingUp,
    Shield
  } from "lucide-react";
  
  const forBuilders = [
    {
      icon: FileText,
      text: "Post jobs instantly: scope, location, dates, and budget.",
    },
    {
      icon: HardHat,
      text: "Get multiple quotes from our community of quality trades — fast.",
    },
    {
      icon: Clock,
      text: "Compare by price, rating, past work, and response speed.",
    },
    {
      icon: Briefcase,
      text: "Build your own preferred contractor list automatically.",
    },
    {
      icon: MessageSquare,
      text: "Manage chat, scheduling, and payments in one secure place.",
    },
    {
      icon: Users,
      text: "Exclusive access to a hand-picked network — vetted, referred, and trusted.",
    },
  ];
  
  const forSubbies = [
    {
      icon: Receipt,
      text: "Get paid on time, every time — payments are secured the moment your quote is accepted.",
    },
    {
      icon: Briefcase,
      text: "Join an exclusive inner circle — only the best builders, the best work, the best tradies.",
    },
    {
      icon: HardHat,
      text: "Build a reputation that opens doors across our vetted network.",
    },
    {
      icon: TrendingUp,
      text: "Top performers rise to the top. Underperformers are shown the door. We protect the network.",
    },
    {
      icon: Shield,
      text: "Built by tradies who've lived it — this is our network too, and we're selective about who joins.",
    },
  ];
  
  export function Problems() {
    return (
      <section className="py-16 sm:py-24 bg-background">
        <div className="container mx-auto px-4">
          <div className="grid lg:grid-cols-2 gap-8 sm:gap-12 lg:gap-16">
            {/* For Builders */}
            <div className="p-6 sm:p-8 lg:p-10 rounded-2xl sm:rounded-3xl bg-muted/50 border border-border">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
                <span className="inline-block px-3 py-1 rounded-full bg-foreground text-background text-xs font-semibold uppercase tracking-wider">
                  For Builders
                </span>
                <span className="inline-block px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-semibold uppercase tracking-wider">
                  Vetted & Referred
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-foreground mb-6 sm:mb-8">
                No more chasing. No more uncertainty.
                <br />
                <span className="text-muted-foreground font-normal">Just reliable trades, on demand.</span>
              </h2>
              
              <ul className="space-y-3 sm:space-y-4">
                {forBuilders.map((item, index) => (
                  <li key={index} className="flex items-start gap-3 sm:gap-4">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-foreground/5 flex items-center justify-center shrink-0">
                      <item.icon className="w-4 h-4 sm:w-5 sm:h-5 text-foreground" />
                    </div>
                    <span className="text-sm sm:text-base text-foreground/80 leading-relaxed pt-1.5 sm:pt-2">
                      {item.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
  
            {/* For Subcontractors */}
            <div className="p-6 sm:p-8 lg:p-10 rounded-2xl sm:rounded-3xl bg-foreground text-background">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
                <span className="inline-block px-3 py-1 rounded-full bg-background text-foreground text-xs font-semibold uppercase tracking-wider">
                  For Subcontractors
                </span>
                <span className="inline-block px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-semibold uppercase tracking-wider">
                  Vetted & Referred
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold mb-6 sm:mb-8">
                Apply to join the inner circle.
                <br />
                <span className="opacity-60 font-normal">Where elite tradies belong.</span>
              </h2>
              
              <ul className="space-y-3 sm:space-y-4">
                {forSubbies.map((item, index) => (
                  <li key={index} className="flex items-start gap-3 sm:gap-4">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-background/10 flex items-center justify-center shrink-0">
                      <item.icon className="w-4 h-4 sm:w-5 sm:h-5 text-background" />
                    </div>
                    <span className="text-sm sm:text-base opacity-80 leading-relaxed pt-1.5 sm:pt-2">
                      {item.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    );
  }
  