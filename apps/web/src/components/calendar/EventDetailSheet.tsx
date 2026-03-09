import { format } from 'date-fns';
import { useRouter } from 'next/navigation';
import { Calendar, Clock, MapPin, Pencil, Trash2, Briefcase, User, Truck, FileText, ExternalLink } from 'lucide-react';
import { parseLocalDateString } from '@/components/site-visits/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { SubcontractorProfileLink } from '@/components/profile/SubcontractorProfileLink';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface EventDetailSheetProps {
  event: {
    id: string;
    type: 'custom' | 'site_visit' | 'job_start' | 'diary' | 'delivery' | 'external_job_start' | 'external_time_log';
    title: string;
    time?: string;
    location?: string;
    data: any;
  } | null;
  onClose: () => void;
  onEdit?: (event: any) => void;
  onDelete?: (eventId: string) => void;
  userRole: 'builder' | 'subcontractor';
}

const eventTypeBadge: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
  custom: { label: 'Event', variant: 'secondary' },
  site_visit: { label: 'Site Visit', variant: 'default' },
  job_start: { label: 'Job Start', variant: 'default' },
  diary: { label: 'Site Diary', variant: 'outline' },
  delivery: { label: 'Delivery', variant: 'default' },
  external_job_start: { label: 'External job', variant: 'outline' },
  external_time_log: { label: 'External time', variant: 'outline' },
};

export default function EventDetailSheet({
  event,
  onClose,
  onEdit,
  onDelete,
  userRole,
}: EventDetailSheetProps) {
  const router = useRouter();
  
  if (!event) return null;

  const isEditable = event.type === 'custom' || event.type === 'delivery';
  const isExternal = event.type === 'external_job_start' || event.type === 'external_time_log';
  const badge = eventTypeBadge[event.type] || eventTypeBadge.custom;
  const data = event.data;

  // Get job ID for navigation
  const getJobId = (): string | null => {
    if (event.type === 'job_start') return data.id;
    if (event.type === 'site_visit') return data.job_id;
    if (event.type === 'diary') return data.job_id ?? null;
    if (event.type === 'external_job_start') return data.id;
    if (event.type === 'external_time_log') return data.external_job_id;
    if ((event.type === 'custom' || event.type === 'delivery') && data.job_id) return data.job_id;
    return null;
  };

  const jobId = getJobId();
  const jobPath = isExternal
    ? `/subcontractor/external-jobs/${jobId}`
    : userRole === 'builder'
      ? `/builder/jobs/${jobId}`
      : `/subcontractor/jobs/${jobId}`;

  // Truncate description for preview
  const truncateText = (text: string, maxLength: number = 150) => {
    if (!text || text.length <= maxLength) return text;
    return text.substring(0, maxLength).trim() + '...';
  };

  const getEventDate = () => {
    if (event.type === 'custom' || event.type === 'delivery') return data.event_date;
    if (event.type === 'site_visit') return data._pending ? data._displayDate : data.accepted_date;
    if (event.type === 'job_start') return data.start_date;
    if (event.type === 'diary') return data.entry_date;
    if (event.type === 'external_job_start') return data.start_date;
    if (event.type === 'external_time_log') return data.work_date;
    return null;
  };

  const eventDate = getEventDate();

  const detailRow = 'flex items-center gap-3 py-2.5 text-sm';

  return (
    <Sheet open={!!event} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col border-l sm:max-w-[420px] sm:px-0">
        <SheetHeader className="shrink-0 space-y-2 border-b border-border px-5 pr-12 pt-5 pb-4 sm:px-6 sm:pr-12">
          <div className="flex items-center gap-2">
            <Badge variant={badge.variant}>{badge.label}</Badge>
          </div>
          <SheetTitle className="text-left text-lg leading-tight">{event.title}</SheetTitle>
          <SheetDescription className="text-left text-muted-foreground">
            {eventDate && (event.type === 'site_visit'
              ? format(parseLocalDateString(eventDate), 'EEEE, MMMM d, yyyy')
              : format(new Date(eventDate), 'EEEE, MMMM d, yyyy'))}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="space-y-1">
            {/* Time */}
            {event.time && (
              <div className={detailRow}>
                <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>
                  {event.time.substring(0, 5)}
                  {data.end_time && ` – ${data.end_time.substring(0, 5)}`}
                </span>
              </div>
            )}

            {/* All day indicator */}
            {isEditable && data.all_day && (
              <div className={detailRow}>
                <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>All day</span>
              </div>
            )}

            {/* Delivery icon indicator */}
            {event.type === 'delivery' && (
              <div className={detailRow}>
                <Truck className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>Delivery</span>
              </div>
            )}

            {/* Location */}
            {event.location && (
              <div className={detailRow}>
                <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 wrap-break-word">{event.location}</span>
              </div>
            )}
          </div>

          {/* Type-specific details */}
          {event.type === 'site_visit' && (
            <>
              {data.job?.title && (
                <div className={detailRow}>
                  <Briefcase className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="font-medium">{data.job.title}</span>
                </div>
              )}
              {userRole === 'builder' && data.subcontractor && (
                <div className={detailRow}>
                  <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span>
                    {data.subcontractor.id ? (
                      <SubcontractorProfileLink
                        profileId={data.subcontractor.id}
                        displayName={data.subcontractor.full_name ?? 'Subcontractor'}
                        companyName={data.subcontractor.company_name}
                        className="text-sm"
                      />
                    ) : (
                      <>
                        {data.subcontractor.full_name}
                        {data.subcontractor.company_name && ` (${data.subcontractor.company_name})`}
                      </>
                    )}
                  </span>
                </div>
              )}
              {data.builder_notes && (
                <div className="mt-4 rounded-lg bg-muted p-4 text-sm">
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
                  <p>{data.builder_notes}</p>
                </div>
              )}
            </>
          )}

          {event.type === 'job_start' && (
            <>
              {data.trade_type && (
                <div className={detailRow}>
                  <Briefcase className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <Badge variant="outline" className="capitalize">
                    {data.trade_type.replace(/_/g, ' ')}
                  </Badge>
                </div>
              )}
              {data.accepted_subcontractor && (
                <div className={detailRow}>
                  <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span>
                    {data.accepted_subcontractor.id ? (
                      <SubcontractorProfileLink
                        profileId={data.accepted_subcontractor.id}
                        displayName={data.accepted_subcontractor.full_name ?? 'Subcontractor'}
                        companyName={data.accepted_subcontractor.company_name}
                        className="text-sm"
                      />
                    ) : (
                      <>
                        {data.accepted_subcontractor.full_name}
                        {data.accepted_subcontractor.company_name && ` (${data.accepted_subcontractor.company_name})`}
                      </>
                    )}
                  </span>
                </div>
              )}
              {data.description && (
                <div className="mt-4 rounded-lg bg-muted p-4 text-sm">
                  <p className="mb-1.5 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <FileText className="h-3.5 w-3.5" />
                    Job Scope
                  </p>
                  <p className="text-muted-foreground">{truncateText(data.description)}</p>
                </div>
              )}
            </>
          )}

          {event.type === 'diary' && (
            <>
              {data.job?.title && (
                <div className={detailRow}>
                  <Briefcase className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="font-medium">{data.job.title}</span>
                </div>
              )}
              {data.weather_conditions && (
                <div className="mt-4 rounded-lg bg-muted p-4 text-sm">
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Weather</p>
                  <p>{data.weather_conditions}</p>
                </div>
              )}
              {data.notes && (
                <div className="mt-4 rounded-lg bg-muted p-4 text-sm">
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
                  <p>{data.notes}</p>
                </div>
              )}
              {data.attendees && data.attendees.length > 0 && (
                <div className="mt-4 rounded-lg bg-muted p-4 text-sm">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    On Site ({data.attendees.length})
                  </p>
                  <div className="space-y-1.5">
                    {data.attendees.map((attendee: any) => (
                      <div key={attendee.id} className="text-sm">
                        {attendee.subcontractor?.full_name || attendee.name}
                        {(attendee.subcontractor?.company_name || attendee.company) && (
                          <span className="ml-1 text-muted-foreground">
                            ({attendee.subcontractor?.company_name || attendee.company})
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {event.type === 'external_job_start' && (
            <>
              {data.location && (
                <div className={detailRow}>
                  <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 wrap-break-word">{data.location}</span>
                </div>
              )}
              {data.client_name && (
                <div className={detailRow}>
                  <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span>{data.client_name}</span>
                </div>
              )}
              {data.trade_type && (
                <div className={detailRow}>
                  <Briefcase className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <Badge variant="outline" className="capitalize">
                    {String(data.trade_type).replace(/_/g, ' ')}
                  </Badge>
                </div>
              )}
            </>
          )}

          {event.type === 'external_time_log' && (
            <>
              <div className={detailRow}>
                <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{data.hours_worked}h worked</span>
              </div>
              {data.job_title && (
                <div className={detailRow}>
                  <Briefcase className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="font-medium">{data.job_title}</span>
                </div>
              )}
            </>
          )}

          {isEditable && data.description && (
            <div className="mt-4 rounded-lg bg-muted p-4 text-sm">
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Description</p>
              <p>{data.description}</p>
            </div>
          )}

          {isEditable && data.job && (
            <div className={detailRow}>
              <Briefcase className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0">Linked to: {data.job.title}</span>
            </div>
          )}
        </div>

        {/* Footer: View Job + Edit/Delete */}
        <div className="shrink-0 border-t border-border bg-background px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-3">
            {jobId && (
              <Button
                variant="default"
                className="w-full"
                onClick={() => {
                  onClose();
                  router.push(jobPath as Parameters<typeof router.push>[0]);
                }}
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                View Job
              </Button>
            )}
            {isEditable && (onEdit || onDelete) && (
              <div className="flex gap-2">
                {onEdit && (
                  <Button variant="outline" className="flex-1" onClick={() => onEdit(event)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Edit
                  </Button>
                )}
                {onDelete && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" size="icon" aria-label="Delete event">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Event</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete this event? This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => onDelete(event.id)}>
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
