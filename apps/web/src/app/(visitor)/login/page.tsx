'use client'
import { useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { toast } from 'sonner';
import { LogIn, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { logger } from '@/lib/logger';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function Login() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    
    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });

      if (authError) {
        if (authError.message.includes('Invalid login credentials')) {
          toast.error('Invalid credentials', {
            description: 'Please check your email and password.',
          });
        } else {
          throw authError;
        }
        return;
      }

      if (authData.user) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('id, role')
          .eq('user_id', authData.user.id)
          .single();

        // Check application status for subcontractors
        if (profileData?.role === 'subcontractor') {
          const { data: subProfile } = await supabase
            .from('subcontractor_profiles')
            .select('application_status')
            .eq('profile_id', profileData.id)
            .maybeSingle();

          if (subProfile?.application_status === 'pending') {
            await supabase.auth.signOut();
            toast.error('Application Pending', {
              description: "Your application is still under review. We'll email you once approved.",
            });
            return;
          }

          if (subProfile?.application_status === 'rejected') {
            await supabase.auth.signOut();
            toast.error('Application Not Approved', {
              description: 'Unfortunately your application was not approved. Contact support for more info.',
            });
            return;
          }
        }

        toast.success('Welcome back!', {
          description: 'You have been logged in successfully.',
        });

        if (profileData?.role === 'builder') {
          router.push('/builder/dashboard');
        } else if (profileData?.role === 'subcontractor') {
          router.push('/subcontractor/dashboard' as any);
        } else {
          router.push('/');
        }
      }
    } catch (error: any) {
      logger.error('Login error:', error);
      toast.error('Login failed', {
        description: error.message || 'An error occurred during login.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <main className="flex-1 flex items-center justify-center py-16 px-4">
        <div className="w-full max-w-md">
          <Link href="/" className="inline-flex items-center text-muted-foreground hover:text-foreground mb-8 transition-colors">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to home
          </Link>
          
          <div className="bg-card border border-border rounded-xl p-8 shadow-soft">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-primary/10 rounded-lg">
                <LogIn className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Welcome Back</h1>
                <p className="text-sm text-muted-foreground">Log in to your account</p>
              </div>
            </div>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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

                <div className="flex justify-end">
                  <Link href="/forgot-password" className="text-sm text-primary hover:underline">
                    Forgot password?
                  </Link>
                </div>

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? 'Logging in...' : 'Log In'}
                </Button>
              </form>
            </Form>

            <div className="mt-6 text-center text-sm">
              <span className="text-muted-foreground">Don't have an account? </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <Link href="/signup/builder">
                <Button variant="outline" className="w-full">
                  Builder Signup
                </Button>
              </Link>
              <Link href="/signup/subcontractor">
                <Button variant="outline" className="w-full">
                  Subbie Signup
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
