import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export function Hero() {
  return (
    <section className="relative min-h-screen flex items-center overflow-hidden bg-gradient-hero">
      {/* Subtle grid pattern */}
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`
      }} />

      <div className="container mx-auto px-4 relative z-10 pt-20">
        <div className="max-w-4xl">
          {/* Badge */}
          <div className="animate-fade-up flex flex-wrap items-center gap-3 mb-8">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-foreground/10 border border-primary-foreground/20 text-primary-foreground text-sm font-medium">
              Australia's Most Exclusive Trade Network
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent/20 border border-accent/40 text-accent text-xs font-semibold uppercase tracking-wide">
              Vetted & Referred
            </span>
          </div>

          {/* Headline */}
          <h1 className="animate-fade-up-delay-1 text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold text-primary-foreground leading-[1.1] mb-6 tracking-tight">
            Finding the right trades
            <br />
            <span className="text-primary-foreground/60">shouldn't be this hard.</span>
          </h1>

          {/* Subheadline */}
          <p className="animate-fade-up-delay-2 text-lg md:text-xl text-primary-foreground/70 max-w-2xl mb-10 leading-relaxed">
            Founded by a chippie with over a decade on the tools, we've built an exclusive inner circle of Australia's elite builders and trades. Both sides are vetted. You can't just sign up — you have to earn your place. Vetted. Referred. Trusted. This is where the best find the best.
          </p>

          <p className="animate-fade-up-delay-2 text-xl md:text-2xl font-semibold text-primary-foreground mb-10">
            Apply to join. Prove your worth. Build with the best.
          </p>

          {/* CTAs */}
          <div className="animate-fade-up-delay-3 flex flex-col sm:flex-row gap-4 mb-16">
            <Button variant="hero" size="xl" asChild>
              <Link to="/signup/builder">
                I'm a Builder
                <ArrowRight className="w-5 h-5" />
              </Link>
            </Button>
            <Button variant="hero-outline" size="xl" asChild>
              <Link to="/signup/subcontractor">
                I'm a Subcontractor
              </Link>
            </Button>
          </div>

          {/* Brand tagline */}
          <div className="animate-fade-up-delay-3 mb-8">
            <p className="text-3xl sm:text-4xl font-bold tracking-tight text-primary-foreground">BuildMatch</p>
            <p className="text-2xl sm:text-3xl font-semibold text-accent">BuildBetter</p>
          </div>

          {/* Trust indicators */}
          <div className="animate-fade-up-delay-3 flex flex-wrap items-center gap-4 md:gap-8 text-primary-foreground/50 text-sm">
            <span>Vetted & referred</span>
            <span className="w-1 h-1 rounded-full bg-primary-foreground/30 hidden sm:block" />
            <span>Vetted members</span>
            <span className="w-1 h-1 rounded-full bg-primary-foreground/30 hidden sm:block" />
            <span>Earn your place</span>
          </div>
        </div>
      </div>
    </section>
  );
}
