'use client';
import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { HardHat, ArrowLeft } from 'lucide-react';
import { TRADE_TYPE_LABELS, type TradeType } from '@/lib/types';
import { logger } from '@/lib/logger';

const signupSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
  fullName: z.string().min(2, 'Full name is required'),
  companyName: z.string().min(2, 'Business name is required'),
  phone: z.string().optional(),
  abn: z.string().min(11, 'ABN must be 11 digits').max(14, 'Invalid ABN format'),
  trades: z.array(z.string()).min(1, 'Select at least one trade'),
  yearsExperience: z.string().min(1, 'Years of experience is required'),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

type SignupFormData = z.infer<typeof signupSchema>;

function SubcontractorSignupContent() {
  const [isLoading, setIsLoading] = useState(false);
  const [applicationSubmitted, setApplicationSubmitted] = useState(false);
  const router = useRouter();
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
      phone: '',
      abn: '',
      trades: [],
      yearsExperience: '',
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
        const { data: profileId, error: profileError } = await supabase.rpc('create_profile_on_signup', {
          p_user_id: authData.user.id,
          p_role: 'subcontractor',
          p_full_name: data.fullName,
          p_email: data.email,
          p_phone: data.phone || undefined,
          p_company_name: data.companyName || undefined,
          p_abn: data.abn || undefined,
          p_builder_license_number: undefined,
          p_referred_by: referralCode || undefined,
          p_application_status: 'pending',
        });

        if (profileError) {
          throw profileError;
        }

        const { error: subProfileError } = await supabase.from('subcontractor_profiles').insert({
          profile_id: profileId,
          trades: data.trades as TradeType[],
          years_experience: parseInt(data.yearsExperience),
        });

        if (subProfileError) {
          throw subProfileError;
        }

        // Send welcome email
        try {
          await supabase.functions.invoke('send-email', {
            body: {
              type: 'welcome',
              email: data.email,
              name: data.fullName,
            },
          });
        } catch (emailError) {
          logger.error('Failed to send welcome email:', emailError);
          // Don't fail signup if email fails
        }

        // Sign out immediately - they can't access the platform until approved
        await supabase.auth.signOut();
        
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

  const tradeOptions = Object.entries(TRADE_TYPE_LABELS) as [TradeType, string][];

  if (applicationSubmitted) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <main className="flex-1 flex items-center justify-center py-16 px-4">
          <div className="w-full max-w-lg">
            <div className="bg-card border border-border rounded-xl p-8 shadow-soft text-center">
              <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <HardHat className="h-8 w-8 text-accent" />
              </div>
              <h1 className="text-2xl font-bold text-foreground mb-3">Application Submitted!</h1>
              <p className="text-muted-foreground mb-6">
                Thanks for applying to join BuildMatch. Our team will review your application and get back to you within 2-3 business days.
              </p>
              <div className="p-4 rounded-lg bg-muted/50 text-sm text-muted-foreground mb-6">
                <p className="font-medium text-foreground mb-1">What happens next?</p>
                <ul className="text-left space-y-1">
                  <li>• We'll verify your credentials and experience</li>
                  <li>• You'll receive an email once approved</li>
                  <li>• Then you can log in and start bidding on jobs</li>
                </ul>
              </div>
              <Link href="/">
                <Button variant="outline" className="w-full">
                  Return Home
                </Button>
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
        <div className="w-full max-w-lg">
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
                BuildMatch is an exclusive network for quality subcontractors. All applications are vetted by industry professionals — we only accept trades with proven track records or referrals from top members on the platform.
              </p>
            </div>

            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-primary/10 rounded-lg">
                <HardHat className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Apply to Join</h1>
                <p className="text-sm text-muted-foreground">Submit your application to BuildMatch</p>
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
                        <Input placeholder="Smith Electrical Pty Ltd" {...field} />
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
                        <Input type="email" placeholder="you@email.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone (optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="04XX XXX XXX" {...field} />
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
                </div>

                <FormField
                  control={form.control}
                  name="trades"
                  render={() => (
                    <FormItem>
                      <FormLabel>Select Your Trades</FormLabel>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-2">
                        {tradeOptions.map(([value, label]) => (
                          <FormField
                            key={value}
                            control={form.control}
                            name="trades"
                            render={({ field }) => (
                              <FormItem className="flex items-center space-x-2 space-y-0 min-w-0">
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(value)}
                                    onCheckedChange={(checked) => {
                                      const currentValue = field.value || [];
                                      if (checked) {
                                        field.onChange([...currentValue, value]);
                                      } else {
                                        field.onChange(currentValue.filter((v) => v !== value));
                                      }
                                    }}
                                  />
                                </FormControl>
                                <FormLabel className="text-xs sm:text-sm font-normal cursor-pointer truncate">
                                  {label}
                                </FormLabel>
                              </FormItem>
                            )}
                          />
                        ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="yearsExperience"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Years Experience *</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="10" {...field} />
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
                  {isLoading ? 'Submitting application...' : 'Apply to Join BuildMatch'}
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
              <span className="text-muted-foreground">Are you a builder? </span>
              <Link href="/signup/builder" className="text-primary hover:underline font-medium">
                Sign up as builder
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function SubcontractorSignup() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading signup form...</div>
      </div>
    }>
      <SubcontractorSignupContent />
    </Suspense>
  );
}
