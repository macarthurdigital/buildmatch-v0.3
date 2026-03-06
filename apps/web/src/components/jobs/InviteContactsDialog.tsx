import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { UserPlus, Check, Loader2 } from 'lucide-react';
import { createNotification, getUserIdFromProfileId } from '@/lib/notifications';
import { SubcontractorProfileLink } from '@/components/profile/SubcontractorProfileLink';

interface PreferredContact {
  id: string;
  subcontractor_id: string;
  subcontractor: {
    id: string;
    full_name: string;
    company_name: string | null;
  };
}

interface ExistingInvite {
  subcontractor_id: string;
}

interface InviteContactsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string;
  jobTitle: string;
  builderId: string;
  onSuccess?: () => void;
}

export default function InviteContactsDialog({
  open,
  onOpenChange,
  jobId,
  jobTitle,
  builderId,
  onSuccess,
}: InviteContactsDialogProps) {
  const [contacts, setContacts] = useState<PreferredContact[]>([]);
  const [existingInvites, setExistingInvites] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      fetchData();
    }
  }, [open, builderId, jobId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch preferred contacts and existing invites in parallel
      const [contactsRes, invitesRes] = await Promise.all([
        supabase
          .from('preferred_contacts')
          .select(`
            id,
            subcontractor_id,
            subcontractor:profiles!preferred_contacts_subcontractor_id_fkey(
              id,
              full_name,
              company_name
            )
          `)
          .eq('builder_id', builderId),
        supabase
          .from('job_invites')
          .select('subcontractor_id')
          .eq('job_id', jobId),
      ]);

      if (contactsRes.error) throw contactsRes.error;
      if (invitesRes.error) throw invitesRes.error;

      setContacts(contactsRes.data as PreferredContact[]);
      setExistingInvites(new Set((invitesRes.data || []).map((i: ExistingInvite) => i.subcontractor_id)));
      setSelectedIds(new Set());
    } catch (error) {
      logger.error('Error fetching contacts for invite:', error);
      toast.error('Failed to load contacts');
    } finally {
      setLoading(false);
    }
  };

  const toggleContact = (subcontractorId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(subcontractorId)) {
        next.delete(subcontractorId);
      } else {
        next.add(subcontractorId);
      }
      return next;
    });
  };

  const handleSubmit = async () => {
    if (selectedIds.size === 0) return;

    setSubmitting(true);
    try {
      // Create invite records
      const invites = Array.from(selectedIds).map((subId) => ({
        job_id: jobId,
        subcontractor_id: subId,
      }));

      const { error } = await supabase.from('job_invites').insert(invites);

      if (error) throw error;

      // Send notifications to each invited subcontractor
      for (const subId of selectedIds) {
        const userId = await getUserIdFromProfileId(subId);
        if (userId) {
          await createNotification({
            userId,
            type: 'private_job_invite',
            title: 'Private Job Invitation 🔒',
            message: `You've been invited to bid on "${jobTitle}". This is a private job available only to invited subcontractors.`,
            link: `/subcontractor/projects/${jobId}`,
            jobId,
          });
        }
      }

      toast.success(`Invited ${selectedIds.size} subcontractor${selectedIds.size > 1 ? 's' : ''}`);
      onSuccess?.();
      onOpenChange(false);
    } catch (error: any) {
      logger.error('Error inviting contacts:', error);
      toast.error(error.message || 'Failed to send invitations');
    } finally {
      setSubmitting(false);
    }
  };

  const availableContacts = contacts.filter(
    (c) => !existingInvites.has(c.subcontractor_id)
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            Invite Preferred Contacts
          </DialogTitle>
          <DialogDescription>
            Select contacts to invite to this job. They'll receive a notification and can submit a bid.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : availableContacts.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {contacts.length === 0
              ? 'No preferred contacts found. Add contacts from completed jobs first.'
              : 'All your preferred contacts have already been invited to this job.'}
          </div>
        ) : (
          <>
            <ScrollArea className="max-h-[300px] pr-4">
              <div className="space-y-2">
                {availableContacts.map((contact) => (
                  <label
                    key={contact.id}
                    className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-secondary/50 cursor-pointer transition-colors"
                  >
                    <Checkbox
                      checked={selectedIds.has(contact.subcontractor_id)}
                      onCheckedChange={() => toggleContact(contact.subcontractor_id)}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">
                        <SubcontractorProfileLink
                          profileId={contact.subcontractor.id}
                          displayName={contact.subcontractor.full_name}
                          companyName={contact.subcontractor.company_name}
                        />
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            </ScrollArea>

            {existingInvites.size > 0 && (
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <Check className="h-4 w-4 text-green-500" />
                {existingInvites.size} contact{existingInvites.size > 1 ? 's' : ''} already invited
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={selectedIds.size === 0 || submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Inviting...
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4 mr-2" />
                    Invite {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
                  </>
                )}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
