import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { Copy, Link2, Loader2 } from 'lucide-react';

interface ShareableLinkGeneratorProps {
  inviteType: 'job' | 'tender';
  jobId?: string;
  tenderId?: string;
}

export default function ShareableLinkGenerator({ inviteType, jobId, tenderId }: ShareableLinkGeneratorProps) {
  const { profile } = useAuth();
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchExistingInvite();
  }, [jobId, tenderId]);

  const fetchExistingInvite = async () => {
    if (!profile) return;
    setLoading(true);
    try {
      let query = (supabase as any)
        .from('shareable_invites')
        .select('invite_token')
        .eq('invite_type', inviteType)
        .eq('created_by', profile.id);

      if (inviteType === 'job' && jobId) query = query.eq('job_id', jobId);
      if (inviteType === 'tender' && tenderId) query = query.eq('tender_id', tenderId);

      const { data } = await query.maybeSingle();
      setInviteToken(data?.invite_token || null);
    } catch (error) {
      logger.error('Error fetching invite:', error);
    } finally {
      setLoading(false);
    }
  };

  const createInvite = async () => {
    if (!profile) return;
    setCreating(true);
    try {
      const insertData: any = {
        invite_type: inviteType,
        created_by: profile.id,
      };
      if (inviteType === 'job') insertData.job_id = jobId;
      if (inviteType === 'tender') insertData.tender_id = tenderId;

      const { data, error } = await (supabase as any)
        .from('shareable_invites')
        .insert(insertData)
        .select('invite_token')
        .single();

      if (error) throw error;
      setInviteToken(data.invite_token);
      toast.success('Invite link created');
    } catch (error: any) {
      logger.error('Error creating invite:', error);
      toast.error('Failed to create invite link');
    } finally {
      setCreating(false);
    }
  };

  const invitePath = inviteType === 'tender' ? `/tender-invite/${inviteToken}` : `/invite/${inviteToken}`;
  const inviteUrl = inviteToken ? `${window.location.origin}${invitePath}` : '';

  const copyLink = () => {
    navigator.clipboard.writeText(inviteUrl);
    toast.success('Link copied to clipboard');
  };

  if (loading) {
    return (
      <div className="py-4 flex items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Share this link with subcontractors outside BuildMatch. They'll need to sign up first, then automatically get access to this {inviteType}.
      </p>
      {inviteToken ? (
        <div className="flex gap-2">
          <Input value={inviteUrl} readOnly className="font-mono text-sm" />
          <Button variant="outline" onClick={copyLink}>
            <Copy className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <Button onClick={createInvite} disabled={creating}>
          {creating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Link2 className="h-4 w-4 mr-2" />}
          Generate Invite Link
        </Button>
      )}
    </div>
  );
}
