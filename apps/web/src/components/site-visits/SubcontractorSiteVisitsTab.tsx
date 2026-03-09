'use client'
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar, Clock, CheckCircle2, XCircle, MapPin, Building } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { toast } from '@/hooks/use-toast';
import { TRADE_TYPE_LABELS } from '@/lib/types';
import { logger } from '@/lib/logger';
import { createNotification, getUserIdFromProfileId } from '@/lib/notifications';
import { toDateKey, parseLocalDateString } from '@/components/site-visits/utils';
import { BuilderProfileLink } from '@/components/profile/BuilderProfileLink';

interface SiteVisitWithJob {
  id: string;
  job_id: string;
  status: 'pending' | 'accepted' | 'rejected' | 'completed';
  response_required_from: 'builder' | 'subcontractor' | null;
  last_proposed_by: 'builder' | 'subcontractor' | null;
  proposed_dates: string[];
  time_slots: Record<string, string> | null;
  accepted_date: string | null;
  builder_notes: string | null;
  subcontractor_notes: string | null;
  created_at: string;
  job?: {
    id: string;
    builder_id?: string;
    title: string;
    trade_type: string;
    suburb: string | null;
    state: string | null;
    location: string;
    builder?: {
      full_name: string;
      company_name: string | null;
    };
  };
}

const formatTimeSlot = (slot: string): string => {
  const [start, end] = slot.split('-');
  const formatTime = (time: string): string => {
    const [hours, minutes] = time.split(':').map(Number);
    const period = hours >= 12 ? 'pm' : 'am';
    const displayHour = hours > 12 ? hours - 12 : hours === 0 ? 12 : hours;
    return minutes === 0 ? `${displayHour}${period}` : `${displayHour}:${minutes.toString().padStart(2, '0')}${period}`;
  };
  return `${formatTime(start)} - ${formatTime(end)}`;
};

const statusConfig = {
  pending: { icon: Clock, label: 'Pending', className: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20' },
  accepted: { icon: CheckCircle2, label: 'Confirmed', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
  rejected: { icon: XCircle, label: 'Declined', className: 'bg-destructive/10 text-destructive border-destructive/20' },
  completed: { icon: CheckCircle2, label: 'Completed', className: 'bg-muted text-muted-foreground border-muted' },
};

export default function SubcontractorSiteVisitsTab() {
  const { profile } = useAuth();
  const [visits, setVisits] = useState<SiteVisitWithJob[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile?.id) fetchVisits();
  }, [profile?.id]);

  const fetchVisits = async () => {
    if (!profile?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('site_visit_requests')
        .select('*, job:jobs(id, builder_id, title, trade_type, suburb, state, location, builder:profiles!jobs_builder_id_fkey(full_name, company_name))')
        .eq('subcontractor_id', profile.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setVisits((data as unknown as SiteVisitWithJob[]) || []);
    } catch (error) {
      logger.error('Error fetching site visits:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (visitId: string) => {
    const visit = visits.find((entry) => entry.id === visitId);
    const { error } = await supabase
      .from('site_visit_requests')
      .update({ status: 'rejected', response_required_from: null })
      .eq('id', visitId)
      .eq('subcontractor_id', profile!.id);
    if (error) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
      return;
    }
    if (visit?.job?.builder_id) {
      const builderUserId = await getUserIdFromProfileId(visit.job.builder_id);
      if (builderUserId) {
        await createNotification({
          userId: builderUserId,
          type: 'site_visit_rejected',
          title: 'Site Visit Update',
          message:
            visit.response_required_from === 'subcontractor'
              ? `The subcontractor declined your proposed site visit dates for "${visit.job?.title ?? 'this job'}".`
              : `The subcontractor cancelled the site visit request for "${visit.job?.title ?? 'this job'}".`,
          link: `/builder/jobs/${visit.job_id}`,
          jobId: visit.job_id,
          callerProfileId: profile?.id,
        });
      }
    }
    toast({
      title: 'Cancelled',
      description:
        visit?.response_required_from === 'subcontractor'
          ? 'Site visit proposal declined'
          : 'Site visit request cancelled',
    });
    fetchVisits();
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-28 bg-muted animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  if (visits.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No site visit requests yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            Request a site visit from any available job listing
          </p>
        </CardContent>
      </Card>
    );
  }

  const pending = visits.filter(v => v.status === 'pending');
  const accepted = visits.filter(v => v.status === 'accepted');
  const past = visits.filter(v => v.status === 'rejected' || v.status === 'completed');

  const renderVisitCard = (visit: SiteVisitWithJob) => {
    const config = statusConfig[visit.status];
    const StatusIcon = config.icon;
    const pendingLabel =
      visit.response_required_from === 'subcontractor'
        ? 'Your response needed'
        : 'Waiting for builder';
    const latestNotes =
      visit.last_proposed_by === 'builder'
        ? visit.builder_notes
        : visit.subcontractor_notes;
    const latestNotesLabel =
      visit.last_proposed_by === 'builder' ? 'Builder notes' : 'Your notes';

    return (
      <Card key={visit.id} className="hover:border-primary/50 transition-colors">
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <Link
                  href={`/subcontractor/jobs/${visit.job_id}`}
                  className="text-lg font-semibold text-foreground hover:text-primary transition-colors"
                >
                  {visit.job?.title || 'Unknown Job'}
                </Link>
                <Badge variant="outline" className={config.className}>
                  <StatusIcon className="h-3 w-3 mr-1" />
                  {visit.status === 'pending' ? pendingLabel : config.label}
                </Badge>
                {visit.job?.trade_type && (
                  <Badge variant="secondary">
                    {TRADE_TYPE_LABELS[visit.job.trade_type as keyof typeof TRADE_TYPE_LABELS] ?? visit.job.trade_type}
                  </Badge>
                )}
              </div>

              {/* Location & Builder */}
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                {visit.job?.builder && (
                  <span className="flex items-center gap-1">
                    <Building className="h-4 w-4" />
                    {visit.job.builder_id ? (
                      <BuilderProfileLink
                        profileId={visit.job.builder_id}
                        displayName={
                          visit.job.builder.company_name || visit.job.builder.full_name
                        }
                        companyName={
                          visit.job.builder.company_name
                            ? visit.job.builder.full_name
                            : null
                        }
                        className="text-sm"
                      />
                    ) : (
                      (visit.job.builder.company_name || visit.job.builder.full_name)
                    )}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {[visit.job?.suburb, visit.job?.state].filter(Boolean).join(', ') || visit.job?.location}
                </span>
                <span className="text-xs text-muted-foreground">
                  Requested {formatDistanceToNow(new Date(visit.created_at), { addSuffix: true })}
                </span>
              </div>

              {/* Dates */}
              {visit.status === 'accepted' && visit.accepted_date ? (
                <div className="p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-800">
                  <p className="text-sm text-green-800 dark:text-green-300 font-medium">
                    Confirmed: {format(parseLocalDateString(visit.accepted_date), 'EEEE, MMMM d, yyyy')}
                  </p>
                  {visit.time_slots?.[toDateKey(visit.accepted_date)] && (
                    <p className="text-xs text-green-700 dark:text-green-400 mt-1">
                      Time: {formatTimeSlot(visit.time_slots[toDateKey(visit.accepted_date)])}
                    </p>
                  )}
                  {visit.builder_notes && (
                    <p className="text-xs text-green-700 dark:text-green-400 mt-1">
                      Builder notes: {visit.builder_notes}
                    </p>
                  )}
                </div>
              ) : visit.status === 'pending' ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    {visit.response_required_from === 'subcontractor'
                      ? 'The builder proposed these dates for you to review.'
                      : 'Waiting for the builder to respond to your proposed dates.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {visit.proposed_dates.map(date => {
                      const timeSlot = visit.time_slots?.[toDateKey(date)];
                      return (
                        <Badge key={date} variant="outline" className="flex items-center gap-1 py-1.5">
                          <Calendar className="h-3 w-3" />
                          {format(parseLocalDateString(date), 'EEE, MMM d')}
                          {timeSlot && (
                            <span className="text-muted-foreground ml-1">({formatTimeSlot(timeSlot)})</span>
                          )}
                        </Badge>
                      );
                    })}
                  </div>
                  {latestNotes && (
                    <p className="text-sm text-muted-foreground">
                      {latestNotesLabel}: {latestNotes}
                    </p>
                  )}
                </div>
              ) : visit.status === 'rejected' && visit.builder_notes ? (
                <p className="text-sm text-muted-foreground italic">Reason: {visit.builder_notes}</p>
              ) : null}
            </div>

            <div className="flex md:flex-col gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href={`/subcontractor/jobs/${visit.job_id}`}>View Job</Link>
              </Button>
              {visit.status === 'pending' && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => handleCancel(visit.id)}
                >
                  {visit.response_required_from === 'subcontractor' ? 'Decline' : 'Cancel'}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {pending.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground">Pending ({pending.length})</h3>
          {pending.map(renderVisitCard)}
        </div>
      )}
      {accepted.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground">Confirmed ({accepted.length})</h3>
          {accepted.map(renderVisitCard)}
        </div>
      )}
      {past.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground">Past ({past.length})</h3>
          {past.map(renderVisitCard)}
        </div>
      )}
    </div>
  );
}
