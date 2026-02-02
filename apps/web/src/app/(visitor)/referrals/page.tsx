'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';    
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Copy, Gift, Users, DollarSign, CheckCircle, Clock, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';

interface Referral {
  id: string;
  referral_code: string;
  referee_email: string | null;
  status: string;
  reward_amount: number;
  created_at: string;
  completed_at: string | null;
  paid_at: string | null;
}

export default function Referrals() {
  const { profile, user } = useAuth();
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [referralCode, setReferralCode] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalReferrals: 0,
    pendingReferrals: 0,
    completedReferrals: 0,
    totalEarnings: 0,
  });

  useEffect(() => {
    if (profile) {
      fetchReferralData();
    }
  }, [profile]);

  const generateReferralCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = 'BM-';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const fetchReferralData = async () => {
    if (!profile) return;

    try {
      // Check if user has a referral code, if not create one
      const { data: existingReferrals, error: fetchError } = await supabase
        .from('referrals')
        .select('*')
        .eq('referrer_id', profile.id)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;

      if (existingReferrals && existingReferrals.length > 0) {
        setReferrals(existingReferrals);
        setReferralCode(existingReferrals[0].referral_code);
        
        // Calculate stats
        const pending = existingReferrals.filter(r => r.status === 'pending' || r.status === 'signed_up').length;
        const completed = existingReferrals.filter(r => r.status === 'completed' || r.status === 'paid').length;
        const earnings = existingReferrals
          .filter(r => r.status === 'paid')
          .reduce((sum, r) => sum + Number(r.reward_amount), 0);

        setStats({
          totalReferrals: existingReferrals.length,
          pendingReferrals: pending,
          completedReferrals: completed,
          totalEarnings: earnings,
        });
      } else {
        // Create initial referral entry with code
        const newCode = generateReferralCode();
        const { data: newReferral, error: createError } = await supabase
          .from('referrals')
          .insert({
            referrer_id: profile.id,
            referral_code: newCode,
            status: 'pending',
            reward_amount: 0,
          })
          .select()
          .single();

        if (createError) throw createError;
        setReferralCode(newCode);
        setReferrals(newReferral ? [newReferral] : []);
      }
    } catch (error) {
      logger.error('Error fetching referral data:', error);
      toast.error('Failed to load referral data');
    } finally {
      setLoading(false);
    }
  };

  const copyReferralLink = () => {
    const link = `${window.location.origin}/get-started?ref=${referralCode}`;
    navigator.clipboard.writeText(link);
    toast.success('Referral link copied to clipboard!');
  };

  const copyReferralCode = () => {
    navigator.clipboard.writeText(referralCode);
    toast.success('Referral code copied to clipboard!');
  };

  const shareReferral = async () => {
    const link = `${window.location.origin}/get-started?ref=${referralCode}`;
    const text = `Join BuildMatch using my referral link and get connected with quality builders and subcontractors!`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join BuildMatch',
          text: text,
          url: link,
        });
      } catch (error) {
        copyReferralLink();
      }
    } else {
      copyReferralLink();
    }
  };

  // Require authenticated user with a profile (approved users only for subbies)
  if (!user || !profile) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 bg-background">
          <div className="container mx-auto px-4 py-16">
            <Card className="max-w-2xl mx-auto">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Gift className="h-16 w-16 text-primary mb-6" />
                <h2 className="text-2xl font-bold text-foreground mb-4">Refer & Earn</h2>
                <p className="text-muted-foreground text-center mb-6 max-w-md">
                  Sign up or log in to get your unique referral code and start earning rewards when your referral completes their first job.
                </p>
                <div className="flex gap-4">
                  <Button asChild>
                    <Link href="/login">Log In</Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href="/get-started">Sign Up</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const portalType = profile.role === 'builder' ? 'builder' : 'subcontractor';

  return (
    <PortalLayout type={portalType}>
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-foreground mb-2">Refer & Earn</h1>
          <p className="text-muted-foreground">
            When your referral completes their first job, you unlock rewards.
          </p>
        </div>

        {/* Referral Code Card */}
           <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-primary" />
              Your Referral Code
            </CardTitle>
            <CardDescription>
              Share this code with friends and colleagues to earn rewards
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 bg-background rounded-lg border-2 border-dashed border-primary/30 p-4 text-center">
                <p className="text-2xl font-mono font-bold text-primary tracking-wider">
                  {loading ? '...' : referralCode}
                </p>
              </div>
              <div className="flex sm:flex-col gap-2">
                <Button onClick={copyReferralCode} variant="outline" className="flex-1">
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Code
                </Button>
                <Button onClick={shareReferral} className="flex-1">
                  <Share2 className="h-4 w-4 mr-2" />
                  Share
                </Button>
              </div>
            </div>
            
            <div className="pt-4 border-t border-border">
              <p className="text-sm text-muted-foreground mb-2">Or share your referral link:</p>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={`${window.location.origin}/get-started?ref=${referralCode}`}
                  className="font-mono text-sm"
                />
                <Button onClick={copyReferralLink} size="icon" variant="outline">
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Users className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.totalReferrals}</p>
                  <p className="text-sm text-muted-foreground">Total Referrals</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/10 rounded-lg">
                  <Clock className="h-5 w-5 text-amber-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.pendingReferrals}</p>
                  <p className="text-sm text-muted-foreground">Pending</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-500/10 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.completedReferrals}</p>
                  <p className="text-sm text-muted-foreground">Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <DollarSign className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">${stats.totalEarnings}</p>
                  <p className="text-sm text-muted-foreground">Total Earned</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* How it Works */}
        <Card>
          <CardHeader>
            <CardTitle>How It Works</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-xl font-bold text-primary">1</span>
                </div>
                <h3 className="font-semibold mb-2">Share Your Code</h3>
                <p className="text-sm text-muted-foreground">
                  Send your unique referral code or link to builders and subcontractors
                </p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-xl font-bold text-primary">2</span>
                </div>
                <h3 className="font-semibold mb-2">They Sign Up</h3>
                <p className="text-sm text-muted-foreground">
                  Your referral creates an account using your code and joins BuildMatch
                </p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-xl font-bold text-primary">3</span>
                </div>
                <h3 className="font-semibold mb-2">You Unlock Rewards</h3>
                <p className="text-sm text-muted-foreground">
                  Subcontractor referrals unlock 50% off your next-job commission rate.
                  Builder referrals unlock 1 month of Premium.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Referral History */}
        <Card>
          <CardHeader>
            <CardTitle>Referral History</CardTitle>
            <CardDescription>Track the status of your referrals</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
                ))}
              </div>
            ) : referrals.filter(r => r.referee_email).length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No referrals yet</p>
                <p className="text-sm mt-1">Share your code to start earning!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {referrals.filter(r => r.referee_email).map((referral) => (
                  <div
                    key={referral.id}
                    className="flex items-center justify-between p-4 rounded-lg border border-border"
                  >
                    <div>
                      <p className="font-medium">{referral.referee_email}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(referral.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        referral.status === 'paid' ? 'bg-green-100 text-green-800' :
                        referral.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                        referral.status === 'signed_up' ? 'bg-amber-100 text-amber-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {referral.status === 'paid' ? 'Paid' :
                         referral.status === 'completed' ? 'Job Completed' :
                         referral.status === 'signed_up' ? 'Signed Up' :
                         'Pending'}
                      </span>
                      {/* Monetary payout removed; rewards are applied automatically */}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}