import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { Gift, DollarSign, Users, CheckCircle, Clock, CreditCard } from 'lucide-react';
import { logger } from '@/lib/logger';

interface ReferralData {
  id: string;
  referrer_id: string;
  referrer_name: string;
  referrer_email: string;
  referee_id: string | null;
  referee_name: string | null;
  referee_email: string | null;
  referral_code: string;
  status: string;
  reward_amount: number;
  created_at: string;
  completed_at: string | null;
  paid_at: string | null;
}

export default function ReferralsManagementTab() {
  const [referrals, setReferrals] = useState<ReferralData[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [stats, setStats] = useState({
    totalReferrals: 0,
    pendingCount: 0,
    completedCount: 0,
    paidCount: 0,
    pendingPayout: 0,
    totalPaid: 0
  });

  useEffect(() => {
    fetchReferrals();
  }, []);

  const fetchReferrals = async () => {
    try {
      // Fetch all referrals with referrer and referee details
      const { data: referralsData, error } = await supabase
        .from('referrals')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Get unique profile IDs
      const profileIds = new Set<string>();
      referralsData?.forEach(r => {
        profileIds.add(r.referrer_id);
        if (r.referee_id) profileIds.add(r.referee_id);
      });

      // Fetch profile details
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', Array.from(profileIds));

      const profilesMap = new Map(profilesData?.map(p => [p.id, p]) || []);

      // Process referrals
      const processedReferrals: ReferralData[] = (referralsData || []).map(ref => {
        const referrer = profilesMap.get(ref.referrer_id);
        const referee = ref.referee_id ? profilesMap.get(ref.referee_id) : null;

        return {
          id: ref.id,
          referrer_id: ref.referrer_id,
          referrer_name: referrer?.full_name || 'Unknown',
          referrer_email: referrer?.email || 'Unknown',
          referee_id: ref.referee_id,
          referee_name: referee?.full_name || null,
          referee_email: ref.referee_email || referee?.email || null,
          referral_code: ref.referral_code,
          status: ref.status,
          reward_amount: ref.reward_amount,
          created_at: ref.created_at,
          completed_at: ref.completed_at,
          paid_at: ref.paid_at
        };
      });

      setReferrals(processedReferrals);

      // Calculate stats
      const pendingCount = processedReferrals.filter(r => r.status === 'pending' || r.status === 'signed_up').length;
      const completedCount = processedReferrals.filter(r => r.status === 'completed').length;
      const paidCount = processedReferrals.filter(r => r.status === 'paid').length;
      const pendingPayout = processedReferrals
        .filter(r => r.status === 'completed')
        .reduce((sum, r) => sum + r.reward_amount, 0);
      const totalPaid = processedReferrals
        .filter(r => r.status === 'paid')
        .reduce((sum, r) => sum + r.reward_amount, 0);

      setStats({
        totalReferrals: processedReferrals.length,
        pendingCount,
        completedCount,
        paidCount,
        pendingPayout,
        totalPaid
      });

    } catch (error) {
      logger.error('Error fetching referrals:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsPaid = async (referralId: string) => {
    setProcessingId(referralId);
    try {
      const { error } = await supabase
        .from('referrals')
        .update({ 
          status: 'paid',
          paid_at: new Date().toISOString()
        })
        .eq('id', referralId);

      if (error) throw error;

      toast({ title: 'Success', description: 'Referral marked as paid' });
      fetchReferrals();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setProcessingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <Badge className="bg-green-600"><CreditCard className="h-3 w-3 mr-1" />Paid</Badge>;
      case 'completed':
        return <Badge className="bg-amber-500"><CheckCircle className="h-3 w-3 mr-1" />Awaiting Payment</Badge>;
      case 'signed_up':
        return <Badge variant="secondary"><Users className="h-3 w-3 mr-1" />Signed Up</Badge>;
      default:
        return <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex justify-center">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Referrals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalReferrals}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending/Signed Up</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingCount}</div>
          </CardContent>
        </Card>
        <Card className={stats.completedCount > 0 ? 'border-amber-500' : ''}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Awaiting Payment</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{stats.completedCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Paid Out</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.paidCount}</div>
          </CardContent>
        </Card>
        <Card className={stats.pendingPayout > 0 ? 'border-amber-500 bg-amber-50' : ''}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending Payout</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">${stats.pendingPayout.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card className="bg-green-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Paid</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">${stats.totalPaid.toLocaleString()}</div>
          </CardContent>
        </Card>
      </div>

      {/* Referrals Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gift className="h-5 w-5" />
            Referral Management
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Referrer</TableHead>
                  <TableHead>Referral Code</TableHead>
                  <TableHead>Referee</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Reward</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {referrals.map(ref => (
                  <TableRow key={ref.id} className={ref.status === 'completed' ? 'bg-amber-50' : ''}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{ref.referrer_name}</p>
                        <p className="text-xs text-muted-foreground">{ref.referrer_email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <code className="bg-muted px-2 py-1 rounded text-xs">{ref.referral_code}</code>
                    </TableCell>
                    <TableCell>
                      {ref.referee_name || ref.referee_email ? (
                        <div>
                          <p className="font-medium">{ref.referee_name || 'Pending'}</p>
                          <p className="text-xs text-muted-foreground">{ref.referee_email}</p>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">Not used yet</span>
                      )}
                    </TableCell>
                    <TableCell>{getStatusBadge(ref.status)}</TableCell>
                    <TableCell className="font-medium">${ref.reward_amount}</TableCell>
                    <TableCell className="text-sm">
                      {format(new Date(ref.created_at), 'dd MMM yyyy')}
                    </TableCell>
                    <TableCell className="text-sm">
                      {ref.completed_at ? format(new Date(ref.completed_at), 'dd MMM yyyy') : '-'}
                    </TableCell>
                    <TableCell className="text-sm">
                      {ref.paid_at ? format(new Date(ref.paid_at), 'dd MMM yyyy') : '-'}
                    </TableCell>
                    <TableCell>
                      {ref.status === 'completed' && (
                        <Button
                          size="sm"
                          onClick={() => markAsPaid(ref.id)}
                          disabled={processingId === ref.id}
                        >
                          {processingId === ref.id ? (
                            <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                          ) : (
                            <>
                              <DollarSign className="h-4 w-4 mr-1" />
                              Mark Paid
                            </>
                          )}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {referrals.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      No referrals found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
