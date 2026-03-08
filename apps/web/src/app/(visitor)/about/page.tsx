import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Hammer, Users, Shield, Target } from "lucide-react";

const values = [
  {
    icon: Hammer,
    title: "Built by Tradies",
    description: "We understand the industry because we've lived it. 12 years on the tools taught us what builders and subbies really need."
  },
  {
    icon: Users,
    title: "Vetted & Referred Network",
    description: "We're exclusive by design. Only the top builders and subcontractors make the cut—vetted by industry professionals and referred by trusted members."
  },
  {
    icon: Shield,
    title: "Trust & Transparency",
    description: "Verified credentials, honest reviews, and clear communication. Every subbie on the platform has earned their place."
  },
  {
    icon: Target,
    title: "Clear Payment Terms",
    description: "Get paid on time, every time. Work to agreed milestones — when the builder approves each one, you get paid. No more chasing invoices."
  }
];

export default function About() {
  return (
    <div className="min-h-screen bg-background">
      
      <main>
        {/* Hero Section */}
        <section className="py-20 lg:py-32 bg-gradient-hero  text-primary-foreground dark:text-primary">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mx-auto text-center">
              <h1 className="text-4xl lg:text-5xl font-bold mb-6">
                Australia's Most Exclusive
                <span className="text-accent"> Trade Network</span>
              </h1>
              <p className="text-lg text-primary-foreground/80 leading-relaxed dark:text-primary">
                BuildMatch is more than a directory—it's a curated network of the best builders and subcontractors 
                in the country, backed by a platform that handles project management, payments, scheduling, and everything 
                in between. Vetted members, reliable payments, and one standard: quality.
              </p>
            </div>
          </div>
        </section>

        {/* Story Section */}
        <section className="py-20">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <div className="grid md:grid-cols-2 gap-12 items-center">
                <div>
                  <h2 className="text-3xl font-bold text-foreground mb-6">
                    Two Founders, One Mission
                  </h2>
                  <div className="space-y-4 text-muted-foreground">
                    <p>
                      Founded by two mates from different worlds—one of us with over a decade of experience 
                      on the tools and running high-end residential projects, the other from a tech/consulting 
                      background. We saw an industry that had been somewhat left behind in terms 
                      of efficiency and innovation.
                    </p>
                    <p>
                      Having highlighted some of the issues within the construction industry, and having 
                      seen how the right tools can streamline operations, cut waste, and create real 
                      efficiencies across other industries, an idea became a company with a singular 
                      goal—helping builders and subcontractors get the long overdue transformation the 
                      construction industry needed.
                    </p>
                    <p>
                      Together, we built BuildMatch: a curated network of the best tradies and builders, 
                      powered by a platform that handles project management, milestone tracking, invoicing, 
                      scheduling, and milestone payments—so you can focus on the work, not the admin.
                    </p>
                    <p>
                      This is not your everyday platform open to all. Our builders and subcontractors are 
                      carefully selected and recognised as leaders of industry. To enquire about joining 
                      the family, follow the link below to get BuildMatch Certified.
                    </p>
                  </div>
                </div>
                <div className="bg-primary rounded-2xl p-8">
                  <div className="text-center">
                    <div className="w-24 h-24 bg-accent/20 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Hammer className="w-12 h-12 text-accent" />
                    </div>
                    <p className="text-xl font-semibold text-primary-foreground mb-2">
                      "The best trades deserve the best platform."
                    </p>
                    <p className="text-sm text-primary-foreground/70">
                      — The idea behind BuildMatch
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Values Section */}
        <section className="py-20 bg-primary">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <h2 className="text-3xl font-bold text-primary-foreground text-center mb-12">
                What We Stand For
              </h2>
              <div className="grid sm:grid-cols-2 gap-8">
                {values.map((value) => (
                  <div key={value.title} className="bg-primary-foreground/10 backdrop-blur-sm rounded-xl p-6 border border-primary-foreground/20">
                    <div className="w-12 h-12 bg-accent/20 rounded-lg flex items-center justify-center mb-4">
                      <value.icon className="w-6 h-6 text-accent" />
                    </div>
                    <h3 className="text-xl font-semibold text-primary-foreground mb-2">
                      {value.title}
                    </h3>
                    <p className="text-primary-foreground/70">
                      {value.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Mission Section */}
        <section className="py-20">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mx-auto text-center">
              <h2 className="text-3xl font-bold text-foreground mb-6">
                Our Mission
              </h2>
              <p className="text-lg text-muted-foreground mb-8">
                To build a network of the best of the best—vetted builders and subcontractors who hold 
                each other to the highest standard—and give them a platform that manages everything from 
                quoting and scheduling to milestone payments and project reporting. One network, one platform, 
                zero excuses.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button asChild size="lg">
                  <Link href="/get-started">Join BuildMatch</Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/contact">Get in Touch</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

    </div>
  );
}
