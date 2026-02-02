import { useState } from 'react';
import { format } from 'date-fns';
import { Calendar, User, Check, X, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SiteVisitRequest } from './SiteVisitStatus';

// Helper to format time slot string (e.g., "09:00-12:00" -> "9am - 12pm")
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

interface BuilderSiteVisitCardProps {
  request: SiteVisitRequest & {
    subcontractor?: {
      id: string;
      full_name: string;
      company_name: string | null;
    };
  };
  onAccept: (requestId: string, acceptedDate: string, notes: string) => Promise<void>;
  onReject: (requestId: string, notes: string) => Promise<void>;
  loading?: boolean;
}

export default function BuilderSiteVisitCard({
  request,
  onAccept,
  onReject,
  loading = false,
}: BuilderSiteVisitCardProps) {
  const [showAcceptDialog, setShowAcceptDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

  const handleAccept = async () => {
    if (!selectedDate) return;
    await onAccept(request.id, selectedDate, notes);
    setShowAcceptDialog(false);
    setSelectedDate(null);
    setNotes('');
  };

  const handleReject = async () => {
    await onReject(request.id, notes);
    setShowRejectDialog(false);
    setNotes('');
  };

  if (request.status !== 'pending') {
    return (
      <Card className="opacity-60">
        <CardContent className="pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center">
                <User className="h-5 w-5" />
              </div>
              <div>
                <p className="font-medium">{request.subcontractor?.full_name}</p>
                <p className="text-sm text-muted-foreground">
                  {request.status === 'accepted' 
                    ? `Visit: ${format(new Date(request.accepted_date!), 'MMM d, yyyy')}`
                    : 'Request rejected'}
                </p>
              </div>
            </div>
            <Badge variant={request.status === 'accepted' ? 'default' : 'secondary'}>
              {request.status === 'accepted' ? 'Confirmed' : 'Declined'}
            </Badge>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <User className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">{request.subcontractor?.full_name}</p>
                {request.subcontractor?.company_name && (
                  <p className="text-sm text-muted-foreground">{request.subcontractor.company_name}</p>
                )}
              </div>
            </div>
            <Badge variant="secondary" className="flex items-center gap-1 w-fit">
              <Clock className="h-3 w-3" />
              Pending
            </Badge>
          </div>

          <div className="mt-4">
            <p className="text-sm text-muted-foreground mb-2">Available dates & times:</p>
            <div className="flex flex-wrap gap-2">
              {request.proposed_dates.map((date) => {
                const timeSlot = request.time_slots?.[date];
                const timeDisplay = timeSlot ? formatTimeSlot(timeSlot) : null;
                return (
                  <Badge key={date} variant="outline" className="flex items-center gap-1 py-1.5">
                    <Calendar className="h-3 w-3" />
                    <span>{format(new Date(date), 'EEE, MMM d')}</span>
                    {timeDisplay && (
                      <span className="text-muted-foreground ml-1">({timeDisplay})</span>
                    )}
                  </Badge>
                );
              })}
            </div>
          </div>

          {request.subcontractor_notes && (
            <p className="text-sm text-muted-foreground mt-3 italic">
              "{request.subcontractor_notes}"
            </p>
          )}

          <div className="flex gap-2 mt-4">
            <Button 
              size="sm" 
              onClick={() => setShowAcceptDialog(true)}
              disabled={loading}
            >
              <Check className="h-4 w-4 mr-1" />
              Accept
            </Button>
            <Button 
              size="sm" 
              variant="outline"
              onClick={() => setShowRejectDialog(true)}
              disabled={loading}
            >
              <X className="h-4 w-4 mr-1" />
              Decline
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Accept Dialog */}
      <Dialog open={showAcceptDialog} onOpenChange={setShowAcceptDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Site Visit</DialogTitle>
            <DialogDescription>
              Select a date to confirm for {request.subcontractor?.full_name}'s site visit.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Select Visit Date & Time</Label>
              <div className="grid gap-2">
                {request.proposed_dates.map((date) => {
                  const timeSlot = request.time_slots?.[date];
                  const timeDisplay = timeSlot ? formatTimeSlot(timeSlot) : null;
                  return (
                    <Button
                      key={date}
                      variant={selectedDate === date ? 'default' : 'outline'}
                      className="justify-start text-left"
                      onClick={() => setSelectedDate(date)}
                    >
                      <Calendar className="h-4 w-4 mr-2 shrink-0" />
                      <span>{format(new Date(date), 'EEEE, MMMM d, yyyy')}</span>
                      {timeDisplay && (
                        <span className="ml-2 text-sm opacity-80">({timeDisplay})</span>
                      )}
                    </Button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="accept-notes">Notes (optional)</Label>
              <Textarea
                id="accept-notes"
                placeholder="Add any details about site access, meeting point, etc."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAcceptDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleAccept} disabled={!selectedDate || loading}>
              {loading ? 'Confirming...' : 'Confirm Visit'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decline Site Visit</DialogTitle>
            <DialogDescription>
              Are you sure you want to decline this site visit request?
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="space-y-2">
              <Label htmlFor="reject-notes">Reason (optional)</Label>
              <Textarea
                id="reject-notes"
                placeholder="Let them know why their request was declined..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleReject} disabled={loading}>
              {loading ? 'Declining...' : 'Decline Request'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
