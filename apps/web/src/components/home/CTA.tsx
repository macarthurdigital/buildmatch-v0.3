import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export function CTA() {
  return (
    <section className="py-16 sm:py-24 bg-background">
      <div className="container mx-auto px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-4 sm:mb-6 tracking-tight">
            Apply to join the inner circle.
            <br />
            Build with the best.
          </h2>
          <p className="text-base sm:text-lg md:text-xl text-muted-foreground mb-8 sm:mb-10 max-w-xl mx-auto">
            An exclusive network of Australia's elite builders and trades — by invitation only. Vetted members. Trusted connections. A network that protects its own.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
            <Button variant="success" size="lg" className="w-full sm:w-auto" asChild>
              <Link to="/signup/builder">
                I'm a Builder
                <ArrowRight className="w-5 h-5" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" className="w-full sm:w-auto border-foreground/20 hover:bg-foreground/5" asChild>
              <Link to="/signup/subcontractor">
                I'm a Subcontractor
              </Link>
            </Button>
          </div>

          <p className="mt-6 sm:mt-8 text-xs sm:text-sm text-muted-foreground">
            Vetted & referred • Trusted network • Earn your place
          </p>
        </div>
      </div>
    </section>
  );
}
