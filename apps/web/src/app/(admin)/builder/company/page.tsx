'use client'
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { Copy, Link as LinkIcon, UserPlus } from 'lucide-react';

type MembershipStatus = 'pending' | 'active' | 'revoked';
type CompanyRole = 'admin' | 'site_manager';

interface Company {
  id: string;
  name: string;
  owner_profile_id: string;
}

interface MembershipRow {
  id: string;
  company_id: string;
  profile_id: string;
  role: CompanyRole;
  status: MembershipStatus;
  created_at: string;
  profile?: { full_name: string; email: string } | null;
}

interface InviteRow {
  id: string;
  company_id: string;
  invited_email: string;
  invite_code: string;
  role: CompanyRole;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expires_at: string;
  created_at: string;
}

export default function BuilderCompanyPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState<Company | null>(null);
  const [myMembership, setMyMembership] = useState<MembershipRow | null>(null);
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [invites, setInvites] = useState<InviteRow[]>([]);

  const [companyName, setCompanyName] = useState('');
  const [invitedEmail, setInvitedEmail] = useState('');

  const isAdmin = useMemo(() => myMembership?.role === 'admin' && myMembership?.status === 'active', [myMembership]);

  useEffect(() => {
    if (!profile) return;
    loadCompany();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const loadCompany = async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const { data: myMembershipData, error: membershipError } = await supabase
        .from('builder_company_memberships')
        .select('*, profile:profiles(full_name,email)')
        .eq('profile_id', profile.id)
        .in('status', ['pending', 'active'])
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (membershipError) throw membershipError;

      if (!myMembershipData) {
        setCompany(null);
        setMyMembership(null);
        setMemberships([]);
        setInvites([]);
        setCompanyName(profile.company_name || '');
        return;
      }

      const m = myMembershipData as any as MembershipRow;
      setMyMembership(m);

      const { data: companyData, error: companyError } = await supabase
        .from('builder_companies')
        .select('*')
        .eq('id', m.company_id)
        .maybeSingle();

      if (companyError) throw companyError;
      setCompany((companyData as any) ?? null);

      // Members
      const { data: membershipsData, error: membershipsError } = await supabase
        .from('builder_company_memberships')
        .select('*, profile:profiles(full_name,email)')
        .eq('company_id', m.company_id)
        .order('created_at', { ascending: true });

      if (membershipsError) throw membershipsError;
      setMemberships((membershipsData as any) ?? []);

      // Invites (admins only per RLS)
      const { data: invitesData } = await supabase
        .from('builder_company_invites')
        .select('*')
        .eq('company_id', m.company_id)
        .order('created_at', { ascending: false });

      setInvites((invitesData as any) ?? []);
    } catch (e: any) {
      toast({ title: 'Error', description: e.message ?? 'Failed to load company', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCompany = async () => {
    if (!companyName.trim()) {
      toast({ title: 'Company name required', description: 'Please enter your company name.', variant: 'destructive' });
      return;
    }
    try {
      const { data, error } = await supabase.rpc('create_builder_company', { p_name: companyName.trim() });
      if (error) throw error;
      if (!data) throw new Error('Failed to create company');
      toast({ title: 'Company created', description: 'Your company has been created.' });
      await loadCompany();
    } catch (e: any) {
      toast({ title: 'Error', description: e.message ?? 'Failed to create company', variant: 'destructive' });
    }
  };

  const handleCreateInvite = async () => {
    if (!company?.id) return;
    if (!invitedEmail.trim()) {
      toast({ title: 'Email required', description: 'Enter an email to invite.', variant: 'destructive' });
      return;
    }
    try {
      const { data, error } = await supabase.rpc('create_builder_company_invite', {
        p_company_id: company.id,
        p_invited_email: invitedEmail.trim(),
        p_role: 'site_manager',
      });

      if (error) throw error;
      toast({ title: 'Invite created', description: 'Share the invite link with your site manager.' });
      setInvitedEmail('');
      await loadCompany();
      return data;
    } catch (e: any) {
      toast({ title: 'Error', description: e.message ?? 'Failed to create invite', variant: 'destructive' });
    }
  };

  const copyText = async (text: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: 'Copied', description: successMsg });
    } catch {
      toast({ title: 'Copy failed', description: 'Please copy manually.', variant: 'destructive' });
    }
  };

  const approveMember = async (membershipId: string) => {
    try {
      const { data, error } = await supabase.rpc('approve_builder_company_membership', { p_membership_id: membershipId });
      if (error) throw error;
      if (data && (data as any).success === false) throw new Error((data as any).error);
      toast({ title: 'Approved', description: 'Member approved.' });
      await loadCompany();
    } catch (e: any) {
      toast({ title: 'Error', description: e.message ?? 'Failed to approve member', variant: 'destructive' });
    }
  };

  const revokeMember = async (membershipId: string) => {
    try {
      const { data, error } = await supabase.rpc('revoke_builder_company_membership', { p_membership_id: membershipId });
      if (error) throw error;
      if (data && (data as any).success === false) throw new Error((data as any).error);
      toast({ title: 'Revoked', description: 'Access revoked.' });
      await loadCompany();
    } catch (e: any) {
      toast({ title: 'Error', description: e.message ?? 'Failed to revoke member', variant: 'destructive' });
    }
  };

  return (
    <PortalLayout type="builder">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Company</h1>
          <p className="text-muted-foreground">Invite site managers and approve access to your company.</p>
        </div>

        {loading ? (
          <Card>
            <CardContent className="py-8 text-sm text-muted-foreground">Loading…</CardContent>
          </Card>
        ) : !company ? (
          <Card>
            <CardHeader>
              <CardTitle>Create your company</CardTitle>
              <CardDescription>
                Step 1: set up a company admin account. You can invite site managers after this.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="companyName">Company name</Label>
                <Input id="companyName" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
              </div>
              <Button onClick={handleCreateCompany}>Create Company</Button>
            </CardContent>
          </Card>
        ) : myMembership?.status === 'pending' ? (
          <Card>
            <CardHeader>
              <CardTitle>Approval pending</CardTitle>
              <CardDescription>
                You’ve joined <span className="font-medium text-foreground">{company.name}</span>. A company admin must approve you before you get access.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              If you think this is a mistake, ask the admin to resend an invite.
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle>{company.name}</CardTitle>
                <CardDescription>
                  Your role: <span className="font-medium text-foreground">{myMembership?.role.replace('_', ' ')}</span>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1 space-y-2">
                    <Label htmlFor="inviteEmail">Invite a site manager</Label>
                    <Input
                      id="inviteEmail"
                      placeholder="site.manager@company.com"
                      value={invitedEmail}
                      onChange={(e) => setInvitedEmail(e.target.value)}
                      disabled={!isAdmin}
                    />
                    {!isAdmin && (
                      <p className="text-xs text-muted-foreground">Only company admins can create invites.</p>
                    )}
                  </div>
                  <Button onClick={handleCreateInvite} disabled={!isAdmin} className="gap-2">
                    <UserPlus className="h-4 w-4" />
                    Create Invite
                  </Button>
                </div>

                {isAdmin && invites.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold">Invites</h3>
                    <div className="space-y-2">
                      {invites.slice(0, 5).map((inv) => {
                        const inviteLink = `${window.location.origin}/builder/company/join?code=${encodeURIComponent(inv.invite_code)}`;
                        return (
                          <div key={inv.id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-border p-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-foreground">{inv.invited_email}</span>
                                <Badge variant="secondary" className="capitalize">{inv.status}</Badge>
                              </div>
                              <div className="text-xs text-muted-foreground font-mono">Code: {inv.invite_code}</div>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="gap-2"
                                onClick={() => copyText(inv.invite_code, 'Invite code copied')}
                              >
                                <Copy className="h-4 w-4" /> Code
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="gap-2"
                                onClick={() => copyText(inviteLink, 'Invite link copied')}
                              >
                                <LinkIcon className="h-4 w-4" /> Link
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Members</CardTitle>
                <CardDescription>Admins can approve or revoke access.</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {memberships.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium">{m.profile?.full_name ?? '—'}</TableCell>
                        <TableCell className="text-muted-foreground">{m.profile?.email ?? '—'}</TableCell>
                        <TableCell className="capitalize">{m.role.replace('_', ' ')}</TableCell>
                        <TableCell>
                          <Badge variant={m.status === 'active' ? 'default' : m.status === 'pending' ? 'secondary' : 'outline'} className="capitalize">
                            {m.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            {isAdmin && m.status === 'pending' && (
                              <Button size="sm" onClick={() => approveMember(m.id)}>
                                Approve
                              </Button>
                            )}
                            {isAdmin && m.status !== 'revoked' && (
                              <Button size="sm" variant="outline" onClick={() => revokeMember(m.id)}>
                                Revoke
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </PortalLayout>
  );
}
