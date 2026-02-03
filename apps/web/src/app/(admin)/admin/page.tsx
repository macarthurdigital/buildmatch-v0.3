"use client";
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';
import { Textarea } from '@/components/ui/textarea';
import { 
  Users, Briefcase, DollarSign, LogOut, Shield, ClipboardList, 
  CheckCircle, XCircle, Crown, Gift, BarChart3, HardHat, MessageSquareText, Building2
} from 'lucide-react';
import { logger } from '@/lib/logger';
import { format } from 'date-fns';
import BuilderSubscriptionsTab from '@/components/admin/BuilderSubscriptionsTab';
import SubcontractorDetailsTab from '@/components/admin/SubcontractorDetailsTab';
import ReferralsManagementTab from '@/components/admin/ReferralsManagementTab';
import PlatformAnalyticsTab from '@/components/admin/PlatformAnalyticsTab';
import { SupportTicketsTab } from '@/components/admin/SupportTicketsTab';
import InactivityStrikesTab from '@/components/admin/InactivityStrikesTab';

interface UserData {
  id: string;
  full_name: string;
  email: string;
  role: string;
  company_name: string | null;
  phone: string | null;
  created_at: string;
}

interface JobData {
  id: string;
  title: string;
  trade_type: string;
  location: string;
  status: string;
  builder_name: string;
  budget_min: number | null;
  budget_max: number | null;
  created_at: string;
}

interface BidData {
  id: string;
  subcontractor_name: string;
  job_title: string;
  amount: number;
  pricing_type: string;
  status: string;
  created_at: string;
}

interface SubcontractorApplicationData {
  id: string;
  profile_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  company_name: string | null;
  abn: string | null;
  trades: string[];
  service_areas: string[];
  license_number: string | null;
  insurance_provider: string | null;
  insurance_expiry: string | null;
  bio: string | null;
  years_experience: number | null;
  business_address: string | null;
  website: string | null;
  application_status: string;
  created_at: string;
  user_id: string;
}

interface BuilderApplicationData {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  company_name: string | null;
  abn: string | null;
  application_status: string;
  created_at: string;
  user_id: string;
}

export default function AdminDashboard() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserData[]>([]);
  const [jobs, setJobs] = useState<JobData[]>([]);
  const [bids, setBids] = useState<BidData[]>([]);
  const [subcontractorApplications, setSubcontractorApplications] = useState<SubcontractorApplicationData[]>([]);
  const [builderApplications, setBuilderApplications] = useState<BuilderApplicationData[]>([]);
  const [stats, setStats] = useState({ 
    users: 0, 
    jobs: 0, 
    bids: 0, 
    pendingSubApps: 0,
    pendingBuilderApps: 0,
    builders: 0,
    subcontractors: 0,
    completedJobs: 0,
    totalJobValue: 0
  });
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectingType, setRejectingType] = useState<'builder' | 'subcontractor' | null>(null);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    checkAdminStatus();
  }, [user]);

  const checkAdminStatus = async () => {
    if (!user) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();

    if (error || !data) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    setIsAdmin(true);
    fetchAllData();
  };

  const fetchAllData = async () => {
    try {
      // Fetch users with more details
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('*, subcontractor_profile:subcontractor_profiles(application_status)')
        .order('created_at', { ascending: false });

      if (profilesData) {
        const approvedUsers = profilesData.filter(p => {
          if (p.role === 'builder') return true;
          if (p.role === 'subcontractor') {
            const subProfile = p.subcontractor_profile as any;
            return subProfile?.application_status === 'approved';
          }
          return false;
        });
        
        setUsers(approvedUsers.map(p => ({
          id: p.id,
          full_name: p.full_name,
          email: p.email,
          role: p.role,
          company_name: p.company_name,
          phone: p.phone,
          created_at: p.created_at
        })));
      }

      // Fetch jobs with more details
      const { data: jobsData } = await supabase
        .from('jobs')
        .select('*, builder:profiles!jobs_builder_id_fkey(full_name)')
        .order('created_at', { ascending: false });

      if (jobsData) {
        setJobs(jobsData.map(j => ({
          id: j.id,
          title: j.title,
          trade_type: j.trade_type,
          location: j.suburb ? `${j.suburb}, ${j.state}` : j.location,
          status: j.status,
          builder_name: (j.builder as any)?.full_name || 'Unknown',
          budget_min: j.budget_min,
          budget_max: j.budget_max,
          created_at: j.created_at
        })));
      }

      // Fetch bids with more details
      const { data: bidsData } = await supabase
        .from('bids')
        .select('*, subcontractor:profiles!bids_subcontractor_id_fkey(full_name), job:jobs(title)')
        .order('created_at', { ascending: false });

      if (bidsData) {
        setBids(bidsData.map(b => ({
          id: b.id,
          subcontractor_name: (b.subcontractor as any)?.full_name || 'Unknown',
          job_title: (b.job as any)?.title || 'Unknown',
          amount: b.amount,
          pricing_type: b.pricing_type,
          status: b.status,
          created_at: b.created_at
        })));
      }

      // Fetch subcontractor applications
      const { data: subAppsData } = await supabase
        .from('subcontractor_profiles')
        .select('*, profile:profiles!subcontractor_profiles_profile_id_fkey(full_name, email, phone, company_name, abn, user_id)')
        .order('created_at', { ascending: false });

      if (subAppsData) {
        setSubcontractorApplications(subAppsData.map(a => ({
          id: a.id,
          profile_id: a.profile_id,
          full_name: (a.profile as any)?.full_name || 'Unknown',
          email: (a.profile as any)?.email || 'Unknown',
          phone: (a.profile as any)?.phone,
          company_name: (a.profile as any)?.company_name,
          abn: (a.profile as any)?.abn,
          trades: a.trades || [],
          service_areas: a.service_areas || [],
          license_number: a.license_number,
          insurance_provider: a.insurance_provider,
          insurance_expiry: a.insurance_expiry,
          bio: a.bio,
          years_experience: a.years_experience,
          business_address: a.business_address,
          website: a.website,
          application_status: a.application_status,
          created_at: a.created_at,
          user_id: (a.profile as any)?.user_id
        })));
      }

      // Fetch builder applications
      const builderApps = profilesData?.filter(p => p.role === 'builder') || [];
      setBuilderApplications(builderApps.map(b => ({
        id: b.id,
        full_name: b.full_name,
        email: b.email,
        phone: b.phone,
        company_name: b.company_name,
        abn: b.abn,
        application_status: (b as any).application_status || 'pending',
        created_at: b.created_at,
        user_id: b.user_id
      })));

      // Calculate stats
      const pendingSubApps = subAppsData?.filter(a => a.application_status === 'pending').length || 0;
      const pendingBuilderApps = builderApps?.filter(b => (b as any).application_status === 'pending').length || 0;
      const builders = profilesData?.filter(p => p.role === 'builder').length || 0;
      const subcontractors = profilesData?.filter(p => p.role === 'subcontractor').length || 0;
      const completedJobs = jobsData?.filter(j => j.status === 'completed').length || 0;
      const totalJobValue = bidsData?.filter(b => b.status === 'accepted').reduce((sum, b) => sum + b.amount, 0) || 0;

      setStats({
        users: profilesData?.length || 0,
        jobs: jobsData?.length || 0,
        bids: bidsData?.length || 0,
        pendingSubApps,
        pendingBuilderApps,
        builders,
        subcontractors,
        completedJobs,
        totalJobValue
      });

    } catch (error) {
      logger.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateJobStatus = async (jobId: string, newStatus: 'open' | 'in_progress' | 'completed' | 'cancelled') => {
    try {
      const { error } = await supabase
        .from('jobs')
        .update({ status: newStatus })
        .eq('id', jobId);

      if (error) throw error;

      toast({ title: 'Status Updated', description: `Job status changed to ${newStatus}` });
      fetchAllData();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const approveSubcontractorApplication = async (app: SubcontractorApplicationData) => {
    try {
      const { error } = await supabase
        .from('subcontractor_profiles')
        .update({ 
          application_status: 'approved',
          reviewed_at: new Date().toISOString(),
          reviewed_by: user?.id
        })
        .eq('id', app.id);

      if (error) throw error;

      await supabase.from('notifications').insert({
        user_id: app.user_id,
        title: 'Application Approved!',
        message: 'Your subcontractor application has been approved. You can now log in and start bidding on jobs.',
        type: 'success',
        link: '/login'
      });

      // Email sending disabled for now - will be enabled after domain verification
      // try {
      //   await supabase.functions.invoke('send-email', {
      //     body: {
      //       type: 'application_approved',
      //       email: app.email,
      //       name: app.full_name,
      //     },
      //   });
      // } catch (emailError) {
      //   logger.error('Failed to send approval email:', emailError);
      // }

      toast({ title: 'Approved', description: `${app.full_name}'s application has been approved.` });
      fetchAllData();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const rejectSubcontractorApplication = async (app: SubcontractorApplicationData) => {
    if (!rejectionReason.trim()) {
      toast({ title: 'Error', description: 'Please provide a rejection reason.', variant: 'destructive' });
      return;
    }

    try {
      const { error } = await supabase
        .from('subcontractor_profiles')
        .update({ 
          application_status: 'rejected',
          rejection_reason: rejectionReason,
          reviewed_at: new Date().toISOString(),
          reviewed_by: user?.id
        })
        .eq('id', app.id);

      if (error) throw error;

      await supabase.from('notifications').insert({
        user_id: app.user_id,
        title: 'Application Update',
        message: `Your application was not approved. Reason: ${rejectionReason}`,
        type: 'error'
      });

      // Email sending disabled for now - will be enabled after domain verification
      // try {
      //   await supabase.functions.invoke('send-email', {
      //     body: {
      //       type: 'application_rejected',
      //       email: app.email,
      //       name: app.full_name,
      //     },
      //   });
      // } catch (emailError) {
      //   logger.error('Failed to send rejection email:', emailError);
      // }

      toast({ title: 'Rejected', description: `${app.full_name}'s application has been rejected.` });
      setRejectingId(null);
      setRejectingType(null);
      setRejectionReason('');
      fetchAllData();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const approveBuilderApplication = async (app: BuilderApplicationData) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          application_status: 'approved',
          reviewed_at: new Date().toISOString(),
          reviewed_by: user?.id
        })
        .eq('id', app.id);

      if (error) throw error;

      await supabase.from('notifications').insert({
        user_id: app.user_id,
        title: 'Application Approved!',
        message: 'Your builder application has been approved. You can now log in and start posting jobs.',
        type: 'success',
        link: '/login'
      });

      // Email sending disabled for now - will be enabled after domain verification
      // try {
      //   await supabase.functions.invoke('send-email', {
      //     body: {
      //       type: 'application_approved',
      //       email: app.email,
      //       name: app.full_name,
      //     },
      //   });
      // } catch (emailError) {
      //   logger.error('Failed to send approval email:', emailError);
      // }

      toast({ title: 'Approved', description: `${app.full_name}'s builder application has been approved.` });
      fetchAllData();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const rejectBuilderApplication = async (app: BuilderApplicationData) => {
    if (!rejectionReason.trim()) {
      toast({ title: 'Error', description: 'Please provide a rejection reason.', variant: 'destructive' });
      return;
    }

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          application_status: 'rejected',
          reviewed_at: new Date().toISOString(),
          reviewed_by: user?.id
        })
        .eq('id', app.id);

      if (error) throw error;

      await supabase.from('notifications').insert({
        user_id: app.user_id,
        title: 'Application Update',
        message: `Your builder application was not approved. Reason: ${rejectionReason}`,
        type: 'error'
      });

      // Email sending disabled for now - will be enabled after domain verification
      // try {
      //   await supabase.functions.invoke('send-email', {
      //     body: {
      //       type: 'application_rejected',
      //       email: app.email,
      //       name: app.full_name,
      //     },
      //   });
      // } catch (emailError) {
      //   logger.error('Failed to send rejection email:', emailError);
      // }

      toast({ title: 'Rejected', description: `${app.full_name}'s builder application has been rejected.` });
      setRejectingId(null);
      setRejectingType(null);
      setRejectionReason('');
      fetchAllData();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.push('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="pt-6 text-center">
            <Shield className="h-12 w-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Access Denied</h2>
            <p className="text-muted-foreground mb-4">
              You don't have permission to access the admin dashboard.
            </p>
            <Button onClick={() => router.push('/')}>Return Home</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalPendingApps = stats.pendingSubApps + stats.pendingBuilderApps;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-bold">Admin Dashboard</h1>
            {totalPendingApps > 0 && (
              <Badge variant="destructive" className="animate-pulse">
                {totalPendingApps} pending
              </Badge>
            )}
          </div>
          <Button variant="ghost" onClick={handleSignOut}>
            <LogOut className="h-4 w-4 mr-2" /> Sign Out
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Quick Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.users}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Builders</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.builders}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Subcontractors</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.subcontractors}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Total Jobs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.jobs}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.completedJobs}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Total Bids</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.bids}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Job Value</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${(stats.totalJobValue / 1000).toFixed(0)}k</div>
            </CardContent>
          </Card>
          <Card className={totalPendingApps > 0 ? 'border-primary bg-primary/5' : ''}>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Pending Apps</CardTitle>
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${totalPendingApps > 0 ? 'text-primary' : ''}`}>
                {totalPendingApps}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Tabs */}
         <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid grid-cols-5 lg:grid-cols-10 h-auto gap-2">
            <TabsTrigger value="overview" className="flex items-center gap-1">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Overview</span>
            </TabsTrigger>
            <TabsTrigger value="applications" className="relative flex items-center gap-1">
              <ClipboardList className="h-4 w-4" />
              <span className="hidden sm:inline">Applications</span>
              {totalPendingApps > 0 && (
                <Badge className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs" variant="destructive">
                  {totalPendingApps}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="support" className="flex items-center gap-1">
              <MessageSquareText className="h-4 w-4" />
              <span className="hidden sm:inline">Support</span>
            </TabsTrigger>
            <TabsTrigger value="builder-subs" className="flex items-center gap-1">
              <Crown className="h-4 w-4" />
              <span className="hidden sm:inline">Builder Subs</span>
            </TabsTrigger>
            <TabsTrigger value="subcontractors" className="flex items-center gap-1">
              <HardHat className="h-4 w-4" />
              <span className="hidden sm:inline">Subcontractors</span>
            </TabsTrigger>
            <TabsTrigger value="referrals" className="flex items-center gap-1">
              <Gift className="h-4 w-4" />
              <span className="hidden sm:inline">Referrals</span>
            </TabsTrigger>
            <TabsTrigger value="users" className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Users</span>
            </TabsTrigger>
            <TabsTrigger value="jobs" className="flex items-center gap-1">
              <Briefcase className="h-4 w-4" />
              <span className="hidden sm:inline">Jobs</span>
            </TabsTrigger>
            <TabsTrigger value="bids" className="flex items-center gap-1">
              <DollarSign className="h-4 w-4" />
              <span className="hidden sm:inline">Bids</span>
            </TabsTrigger>
            <TabsTrigger value="inactivity" className="flex items-center gap-1">
              <Shield className="h-4 w-4" />
              <span className="hidden sm:inline">Inactivity</span>
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview">
            <PlatformAnalyticsTab />
          </TabsContent>

          {/* Support Tab */}
          <TabsContent value="support">
            <SupportTicketsTab />
          </TabsContent>

          {/* Inactivity Tab */}
          <TabsContent value="inactivity">
            <InactivityStrikesTab />
          </TabsContent>

          {/* Applications Tab */}
          <TabsContent value="applications">
            <div className="space-y-6">
              {/* Builder Applications */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-primary" />
                    <CardTitle>Builder Applications</CardTitle>
                    {stats.pendingBuilderApps > 0 && (
                      <Badge variant="destructive">{stats.pendingBuilderApps} pending</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {builderApplications.map(app => (
                      <Card key={app.id} className={app.application_status === 'pending' ? 'border-primary/50' : ''}>
                        <CardContent className="pt-4">
                          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                            <div className="flex-1 space-y-3">
                              <div className="flex items-center gap-3">
                                <h3 className="font-semibold text-lg">{app.full_name}</h3>
                                <Badge variant={
                                  app.application_status === 'pending' ? 'secondary' :
                                  app.application_status === 'approved' ? 'default' :
                                  'destructive'
                                }>
                                  {app.application_status}
                                </Badge>
                              </div>
                              
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                                <div>
                                  <span className="text-muted-foreground">Email:</span>
                                  <p className="font-medium">{app.email}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Phone:</span>
                                  <p className="font-medium">{app.phone || '-'}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Company:</span>
                                  <p className="font-medium">{app.company_name || '-'}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">ABN:</span>
                                  <p className="font-medium">{app.abn || '-'}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Applied:</span>
                                  <p className="font-medium">{format(new Date(app.created_at), 'dd MMM yyyy')}</p>
                                </div>
                              </div>
                            </div>

                            {app.application_status === 'pending' && (
                              <div className="flex flex-col gap-2 lg:min-w-[200px]">
                                {rejectingId === app.id && rejectingType === 'builder' ? (
                                  <>
                                    <Textarea
                                      placeholder="Reason for rejection..."
                                      value={rejectionReason}
                                      onChange={(e) => setRejectionReason(e.target.value)}
                                      className="text-sm"
                                      rows={3}
                                    />
                                    <div className="flex gap-2">
                                      <Button size="sm" variant="destructive" onClick={() => rejectBuilderApplication(app)}>
                                        Confirm Reject
                                      </Button>
                                      <Button size="sm" variant="ghost" onClick={() => { setRejectingId(null); setRejectingType(null); setRejectionReason(''); }}>
                                        Cancel
                                      </Button>
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <Button size="sm" variant="default" onClick={() => approveBuilderApplication(app)}>
                                      <CheckCircle className="h-4 w-4 mr-1" />
                                      Approve
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => { setRejectingId(app.id); setRejectingType('builder'); }}>
                                      <XCircle className="h-4 w-4 mr-1" />
                                      Reject
                                    </Button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                    {builderApplications.length === 0 && (
                      <div className="text-center py-8 text-muted-foreground">
                        No builder applications found
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Subcontractor Applications */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <HardHat className="h-5 w-5 text-primary" />
                    <CardTitle>Subcontractor Applications</CardTitle>
                    {stats.pendingSubApps > 0 && (
                      <Badge variant="destructive">{stats.pendingSubApps} pending</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {subcontractorApplications.map(app => (
                      <Card key={app.id} className={app.application_status === 'pending' ? 'border-primary/50' : ''}>
                        <CardContent className="pt-4">
                          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                            <div className="flex-1 space-y-3">
                              <div className="flex items-center gap-3">
                                <h3 className="font-semibold text-lg">{app.full_name}</h3>
                                <Badge variant={
                                  app.application_status === 'pending' ? 'secondary' :
                                  app.application_status === 'approved' ? 'default' :
                                  'destructive'
                                }>
                                  {app.application_status}
                                </Badge>
                              </div>
                              
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                                <div>
                                  <span className="text-muted-foreground">Email:</span>
                                  <p className="font-medium">{app.email}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Phone:</span>
                                  <p className="font-medium">{app.phone || '-'}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Company:</span>
                                  <p className="font-medium">{app.company_name || '-'}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">ABN:</span>
                                  <p className="font-medium">{app.abn || '-'}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">License Number:</span>
                                  <p className="font-medium">{app.license_number || '-'}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Years Experience:</span>
                                  <p className="font-medium">{app.years_experience ?? '-'}</p>
                                </div>
                                <div className="md:col-span-2">
                                  <span className="text-muted-foreground">Business Address:</span>
                                  <p className="font-medium">{app.business_address || '-'}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Website:</span>
                                  <p className="font-medium">
                                    {app.website ? (
                                      <a href={app.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                                        {app.website}
                                      </a>
                                    ) : '-'}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Insurance Provider:</span>
                                  <p className="font-medium">{app.insurance_provider || '-'}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Insurance Expiry:</span>
                                  <p className="font-medium">{app.insurance_expiry ? format(new Date(app.insurance_expiry), 'dd MMM yyyy') : '-'}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Applied:</span>
                                  <p className="font-medium">{format(new Date(app.created_at), 'dd MMM yyyy')}</p>
                                </div>
                              </div>

                              <div>
                                <span className="text-muted-foreground text-sm">Trades:</span>
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {app.trades.map(trade => (
                                    <Badge key={trade} variant="outline" className="text-xs capitalize">
                                      {trade.replace('_', ' ')}
                                    </Badge>
                                  ))}
                                </div>
                              </div>

                              {app.service_areas.length > 0 && (
                                <div>
                                  <span className="text-muted-foreground text-sm">Service Areas:</span>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {app.service_areas.map(area => (
                                      <Badge key={area} variant="secondary" className="text-xs">
                                        {area}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {app.bio && (
                                <div>
                                  <span className="text-muted-foreground text-sm">Bio:</span>
                                  <p className="text-sm mt-1">{app.bio}</p>
                                </div>
                              )}
                            </div>

                            {app.application_status === 'pending' && (
                              <div className="flex flex-col gap-2 lg:min-w-[200px]">
                                {rejectingId === app.id && rejectingType === 'subcontractor' ? (
                                  <>
                                    <Textarea
                                      placeholder="Reason for rejection..."
                                      value={rejectionReason}
                                      onChange={(e) => setRejectionReason(e.target.value)}
                                      className="text-sm"
                                      rows={3}
                                    />
                                    <div className="flex gap-2">
                                      <Button size="sm" variant="destructive" onClick={() => rejectSubcontractorApplication(app)}>
                                        Confirm Reject
                                      </Button>
                                      <Button size="sm" variant="ghost" onClick={() => { setRejectingId(null); setRejectingType(null); setRejectionReason(''); }}>
                                        Cancel
                                      </Button>
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <Button size="sm" variant="default" onClick={() => approveSubcontractorApplication(app)}>
                                      <CheckCircle className="h-4 w-4 mr-1" />
                                      Approve
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => { setRejectingId(app.id); setRejectingType('subcontractor'); }}>
                                      <XCircle className="h-4 w-4 mr-1" />
                                      Reject
                                    </Button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                    {subcontractorApplications.length === 0 && (
                      <div className="text-center py-8 text-muted-foreground">
                        No subcontractor applications found
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Builder Subscriptions Tab */}
          <TabsContent value="builder-subs">
            <BuilderSubscriptionsTab />
          </TabsContent>

          {/* Subcontractor Details Tab */}
          <TabsContent value="subcontractors">
            <SubcontractorDetailsTab />
          </TabsContent>

          {/* Referrals Tab */}
          <TabsContent value="referrals">
            <ReferralsManagementTab />
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle>All Users</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Company</TableHead>
                        <TableHead>User Type</TableHead>
                        <TableHead>Joined</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.map(user => (
                        <TableRow key={user.id}>
                          <TableCell className="font-medium">{user.full_name}</TableCell>
                          <TableCell>{user.email}</TableCell>
                          <TableCell>{user.phone || '-'}</TableCell>
                          <TableCell>{user.company_name || '-'}</TableCell>
                          <TableCell>
                            <Badge variant={user.role === 'builder' ? 'default' : 'secondary'}>
                              {user.role}
                            </Badge>
                          </TableCell>
                          <TableCell>{format(new Date(user.created_at), 'dd MMM yyyy')}</TableCell>
                        </TableRow>
                      ))}
                      {users.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                            No users found
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Jobs Tab */}
          <TabsContent value="jobs">
            <Card>
              <CardHeader>
                <CardTitle>All Jobs</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Job Title</TableHead>
                        <TableHead>Trade</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Builder</TableHead>
                        <TableHead>Budget</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Posted</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {jobs.map(job => (
                        <TableRow key={job.id}>
                          <TableCell className="font-medium">{job.title}</TableCell>
                          <TableCell className="capitalize">{job.trade_type.replace('_', ' ')}</TableCell>
                          <TableCell>{job.location}</TableCell>
                          <TableCell>{job.builder_name}</TableCell>
                          <TableCell>
                            {job.budget_min && job.budget_max 
                              ? `$${job.budget_min.toLocaleString()} - $${job.budget_max.toLocaleString()}`
                              : '-'
                            }
                          </TableCell>
                          <TableCell>
                            <Badge variant={
                              job.status === 'open' ? 'default' : 
                              job.status === 'in_progress' ? 'secondary' : 
                              job.status === 'completed' ? 'outline' :
                              'destructive'
                            }>
                              {job.status.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell>{format(new Date(job.created_at), 'dd MMM yyyy')}</TableCell>
                          <TableCell>
                            <Select
                              value={job.status}
                              onValueChange={(value: 'open' | 'in_progress' | 'completed' | 'cancelled') => updateJobStatus(job.id, value)}
                            >
                              <SelectTrigger className="w-32">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="open">Open</SelectItem>
                                <SelectItem value="in_progress">In Progress</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                                <SelectItem value="cancelled">Cancelled</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                        </TableRow>
                      ))}
                      {jobs.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                            No jobs found
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Bids Tab */}
          <TabsContent value="bids">
            <Card>
              <CardHeader>
                <CardTitle>All Bids</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Subcontractor</TableHead>
                        <TableHead>Job Title</TableHead>
                        <TableHead>Bid Amount</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Submitted</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bids.map(bid => (
                        <TableRow key={bid.id}>
                          <TableCell className="font-medium">{bid.subcontractor_name}</TableCell>
                          <TableCell>{bid.job_title}</TableCell>
                          <TableCell>${bid.amount.toLocaleString()}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="capitalize">
                              {bid.pricing_type}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={
                              bid.status === 'pending' ? 'secondary' :
                              bid.status === 'accepted' ? 'default' :
                              'outline'
                            }>
                              {bid.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{format(new Date(bid.created_at), 'dd MMM yyyy')}</TableCell>
                        </TableRow>
                      ))}
                      {bids.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                            No bids found
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
