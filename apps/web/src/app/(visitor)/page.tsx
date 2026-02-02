import Link from "next/link";
import { Hero } from "./_components/home/Hero";
import { Problems } from "./_components/home/Problems";

import { CTA } from "./_components/home/CTA";
import { BuilderDashboardPreview } from "./_components/how-it-works/BuilderDashboardPreview";
import { Button } from "@/components/ui/button";
import { Bell, ArrowRight } from "lucide-react";

const Index = () => {
  return (
    <main className="min-h-screen bg-background">
      <Hero />
      
      {/* Builder Dashboard Preview */}
      <section className="py-12 sm:py-16 lg:py-20 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-8 sm:mb-12">
              <span className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-accent/10 text-accent text-xs sm:text-sm font-medium mb-3 sm:mb-4">
                <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Exclusive Member Matching
              </span>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-3 sm:mb-4">
                Your Elite Network, One Dashboard
              </h2>
              <p className="text-muted-foreground text-sm sm:text-base md:text-lg max-w-2xl mx-auto">
                When you post a job, only our vetted, hand-picked members receive the alert. 
                Compare their quotes, ratings, and track record all in one place.
              </p>
            </div>

            <div className="relative">
              <div className="absolute -top-6 -left-6 w-16 sm:w-24 h-16 sm:h-24 bg-accent/10 rounded-full blur-3xl" />
              <div className="absolute -bottom-6 -right-6 w-20 sm:w-32 h-20 sm:h-32 bg-primary/10 rounded-full blur-3xl" />
              <BuilderDashboardPreview />
            </div>

            <div className="text-center mt-6 sm:mt-8">
              <Button variant="accent" size="lg" className="w-full sm:w-auto" asChild>
                <Link href="/signup/builder">
                  Apply for Membership
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <Problems />
      <CTA />
    </main>
  );
};

export default Index;
