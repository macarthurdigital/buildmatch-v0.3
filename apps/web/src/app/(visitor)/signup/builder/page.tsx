'use client';
import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { Building2, ArrowLeft, CheckCircle, Clock } from 'lucide-react';
import { logger } from '@/lib/logger';

const signupSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
  fullName: z.string().min(2, 'Full name is required'),
  companyName: z.string().min(2, 'Company name is required'),
  abn: z.string().min(11, 'ABN must be 11 digits').max(14, 'Invalid ABN format'),
  builderLicenseNumber: z.string().min(2, 'Builder license number is required'),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

type SignupFormData = z.infer<typeof signupSchema>;

function BuilderSignupContent() {
  const [isLoading, setIsLoading] = useState(false);
  const [applicationSubmitted, setApplicationSubmitted] = useState(false);
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const referralCode = searchParams.get('ref');

  const form = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: '',
      password: '',
      confirmPassword: '',
      fullName: '',
      companyName: '',
      abn: '',
      builderLicenseNumber: '',
    },
  });

  const onSubmit = async (data: SignupFormData) => {
    setIsLoading(true);
    
    try {
      const redirectUrl = `${window.location.origin}/`;
      
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          emailRedirectTo: redirectUrl,
        },
      });

      if (authError) {
        if (authError.message.includes('already registered')) {
          toast({
            title: 'Account exists',
            description: 'This email is already registered. Please log in instead.',
            variant: 'destructive',
          });
        } else {
          throw authError;
        }
        return;
      }

      if (authData.user) {
        // Use the database function to create profile (bypasses RLS)
        const { error: profileError } = await supabase.rpc('create_profile_on_signup', {
          p_user_id: authData.user.id,
          p_role: 'builder',
          p_full_name: data.fullName,
          p_email: data.email,
          p_phone: undefined,
          p_company_name: data.companyName,
          p_abn: data.abn || undefined,
          p_builder_license_number: data.builderLicenseNumber,
          p_referred_by: referralCode || undefined,
          p_application_status: 'pending',
        });

        if (profileError) {
          throw profileError;
        }

        // Sign out immediately - they need admin approval first
        await supabase.auth.signOut();

        toast({
          title: 'Application Submitted!',
          description: 'Your builder application is under review. We\'ll notify you once approved.',
        });

        setApplicationSubmitted(true);
      }
    } catch (error: any) {
      logger.error('Signup error:', error);
      toast({
        title: 'Signup failed',
        description: error.message || 'An error occurred during signup.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (applicationSubmitted) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <main className="flex-1 flex items-center justify-center py-16 px-4">
          <div className="w-full max-w-md text-center">
            <div className="bg-card border border-border rounded-xl p-8 shadow-soft">
              <div className="flex justify-center mb-6">
                <div className="p-4 bg-primary/10 rounded-full">
                  <CheckCircle className="h-12 w-12 text-primary" />
                </div>
              </div>
              <h1 className="text-2xl font-bold text-foreground mb-3">Application Submitted!</h1>
              <p className="text-muted-foreground mb-6">
                Thank you for applying to join BuildMatch as a builder. Our team will review your application and get back to you within 1-2 business days.
              </p>
              <div className="bg-muted/50 rounded-lg p-4 mb-6">
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>Typical review time: 1-2 business days</span>
                </div>
              </div>
              <Link href="/">
                <Button className="w-full">Return to Home</Button>
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <main className="flex-1 flex items-center justify-center py-16 px-4">
        <div className="w-full max-w-md">
          <Link href="/" className="inline-flex items-center text-muted-foreground hover:text-foreground mb-8 transition-colors">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to home
          </Link>
          
          <div className="bg-card border border-border rounded-xl p-8 shadow-soft">
            {/* Vetted & Referred notice */}
            <div className="mb-6 p-4 rounded-lg bg-accent/10 border border-accent/20">
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2 py-0.5 rounded-full bg-accent text-accent-foreground text-xs font-semibold uppercase">
                  Vetted & Referred Only
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                BuildMatch is an exclusive network for quality builders. All applications are vetted by industry professionals — we only accept builders with proven track records or referrals from top members on the platform.
              </p>
            </div>

            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Builder Application</h1>
                <p className="text-sm text-muted-foreground">Apply to join BuildMatch</p>
              </div>
            </div>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="John Smith" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="companyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Smith Constructions Pty Ltd" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="you@company.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="abn"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ABN *</FormLabel>
                      <FormControl>
                        <Input placeholder="XX XXX XXX XXX" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="builderLicenseNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Builder License Number *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. 123456C" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="••••••••" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm Password</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="••••••••" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? 'Submitting application...' : 'Submit Application'}
                </Button>
              </form>
            </Form>

            <div className="mt-6 text-center text-sm">
              <span className="text-muted-foreground">Already have an account? </span>
              <Link href="/login" className="text-primary hover:underline font-medium">
                Log in
              </Link>
            </div>

            <div className="mt-4 text-center text-sm">
              <span className="text-muted-foreground">Are you a subcontractor? </span>
              <Link href="/signup/subcontractor" className="text-primary hover:underline font-medium">
                Sign up as subcontractor
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function BuilderSignup() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading signup form...</div>
      </div>
    }>
      <BuilderSignupContent />
    </Suspense>
  );
}
