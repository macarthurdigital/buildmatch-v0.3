'use client'
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import Link from "next/link";
import { Building2, HardHat, ArrowRight, Check, Gift } from "lucide-react";

function GetStartedContent() {
  const searchParams = useSearchParams();
  const referralCode = searchParams.get('ref');

  return (
    <main className="min-h-screen bg-background">

      <section className="pt-32 pb-20 bg-gradient-hero relative">
        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-primary-foreground mb-6">
              Get Started with <span className="text-gradient">BuildMatch</span>
            </h1>
            <p className="text-lg text-primary-foreground/80 max-w-2xl mx-auto">
              Join thousands of builders and subcontractors already using BuildMatch to streamline their projects.
            </p>
          </div>
        </div>
      </section>

      <section className="py-24 -mt-10">
        <div className="container mx-auto px-4">
          {referralCode && (
            <div className="max-w-4xl mx-auto mb-8">
              <div className="flex items-center justify-center gap-3 p-4 bg-primary/10 border border-primary/20 rounded-lg">
                <Gift className="h-5 w-5 text-primary" />
                <p className="text-sm font-medium text-foreground">
                  Referral code <span className="font-mono bg-background px-2 py-1 rounded">{referralCode}</span> applied! 
                  Complete your first job to unlock $150 credit for your referrer.
                </p>
              </div>
            </div>
          )}
          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <Card className="relative overflow-hidden border-2 hover:border-primary transition-colors">
              <CardHeader className="pb-4">
                <div className="h-14 w-14 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                  <Building2 className="h-7 w-7 text-primary" />
                </div>
                <CardTitle className="text-2xl">I'm a Builder</CardTitle>
                <CardDescription>
                  Post jobs and find qualified subcontractors for your projects
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-3">
                  {[
                    "Post unlimited jobs",
                    "Receive competitive bids",
                    "Verified subcontractors",
                    "Project management tools",
                    "Secure payment processing"
                  ].map((feature) => (
                    <li key={feature} className="flex items-center gap-3">
                      <Check className="h-5 w-5 text-primary shrink-0" />
                      <span className="text-sm text-muted-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild variant="success" className="w-full mt-6" size="lg">
                  <Link href={`/signup/builder${referralCode ? `?ref=${referralCode}` : ''}` as any}>
                    Sign Up as Builder <ArrowRight className="h-4 w-4 ml-2" />
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden border-2 hover:border-accent transition-colors">
              <CardHeader className="pb-4">
                <div className="h-14 w-14 rounded-xl bg-accent/10 flex items-center justify-center mb-4">
                  <HardHat className="h-7 w-7 text-accent" />
                </div>
                <CardTitle className="text-2xl">I'm a Subcontractor</CardTitle>
                <CardDescription>
                  Find jobs and grow your business with quality projects
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-3">
                  {[
                    "Browse available jobs",
                    "Submit competitive bids",
                    "Build your reputation",
                    "Portable work history",
                    "Get paid securely"
                  ].map((feature) => (
                    <li key={feature} className="flex items-center gap-3">
                      <Check className="h-5 w-5 text-accent shrink-0" />
                      <span className="text-sm text-muted-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild variant="accent" className="w-full mt-6" size="lg">
                  <Link href={`/signup/subcontractor${referralCode ? `?ref=${referralCode}` : ''}` as any}>
                    Sign Up as Subcontractor <ArrowRight className="h-4 w-4 ml-2" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="text-center mt-12">
            <p className="text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="text-primary font-medium hover:underline">
                Log in here
              </Link>
            </p>
          </div>
        </div>
      </section>

    </main>
  );
}

export default function GetStarted() {
  return (
    <Suspense fallback={
      <main className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </main>
    }>
      <GetStartedContent />
    </Suspense>
  );
}