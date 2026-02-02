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
    title: "Secure Payments",
    description: "Get paid on time, every time. Payments are held securely when quotes are accepted—no more chasing invoices."
  }
];

export default function About() {
  return (
    <div className="min-h-screen bg-background">
      
      <main>
        {/* Hero Section */}
        <section className="py-20 lg:py-32 bg-primary text-primary-foreground">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mx-auto text-center">
              <h1 className="text-4xl lg:text-5xl font-bold mb-6">
                Australia's Most Exclusive
                <span className="text-accent"> Trade Network</span>
              </h1>
              <p className="text-lg text-primary-foreground/80 leading-relaxed">
                BuildMatch connects the best builders with the top subcontractors in the country—vetted & referred. 
                We're not for everyone. We're for the best. Both sides are vetted, secure payments, and a network 
                where quality is the only standard.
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
                    From the Tools to Tech
                  </h2>
                  <div className="space-y-4 text-muted-foreground">
                    <p>
                      After more than a decade as a chippy, I'd had enough of the chaos. 
                      Great subbies were impossible to find—and when you did find them, getting 
                      paid on time was another battle entirely. The industry was full of cowboys 
                      and unreliable operators.
                    </p>
                    <p>
                      I knew there had to be a better way. BuildMatch is that way—a platform where only the top builders and subcontractors make the cut, 
                      vetted by industry professionals and referred by trusted members. We verify every applicant's credentials and ensure 
                      payments are secure before work begins.
                    </p>
                    <p>
                      This isn't a marketplace for everyone. It's a curated network for the best 
                      tradies and the builders who want to work with them.
                    </p>
                  </div>
                </div>
                <div className="bg-primary rounded-2xl p-8">
                  <div className="text-center">
                    <div className="w-24 h-24 bg-accent/20 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Hammer className="w-12 h-12 text-accent" />
                    </div>
                    <p className="text-xl font-semibold text-primary-foreground mb-2">
                      "Finding the right trades shouldn't be this hard."
                    </p>
                    <p className="text-sm text-primary-foreground/70">
                      — The thought that started it all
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
                To build Australia's most trusted network of elite builders and subcontractors—vetted by industry professionals, referred by top members, 
                and backed by secure payments. We're raising the standard for residential construction, 
                one verified member at a time.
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
