import { useState, useEffect } from 'react';
import { format, startOfWeek, endOfWeek, addDays } from 'date-fns';
import { Calendar as CalendarIcon, Share2, Link, Mail, FileText, Copy, Check, Loader2, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { sendEmail } from '@/lib/email';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';

interface ShareSiteDiaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ProjectOption {
  id: string;
  name: string;
}

export default function ShareSiteDiaryDialog({
  open,
  onOpenChange,
}: ShareSiteDiaryDialogProps) {
  const { profile } = useAuth();
  const { toast } = useToast();
  
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [startDate, setStartDate] = useState<Date | undefined>(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [endDate, setEndDate] = useState<Date | undefined>(endOfWeek(new Date(), { weekStartsOn: 1 }));
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [shareLink, setShareLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // Fetch builder's projects
  useEffect(() => {
    if (!profile?.id || !open) return;

    const fetchProjects = async () => {
      const { data } = await supabase
        .from('builder_projects')
        .select('id, name')
        .eq('builder_id', profile.id)
        .eq('status', 'active')
        .order('name');

      setProjects(data || []);
      if (data?.length === 1) {
        setSelectedProjectId(data[0].id);
      }
    };

    fetchProjects();
  }, [profile?.id, open]);

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setShareLink('');
      setCopied(false);
      setClientName('');
      setClientEmail('');
    }
  }, [open]);

  // Clear share link when dates or project change so PDF downloads use correct dates
  useEffect(() => {
    setShareLink('');
    setCopied(false);
  }, [startDate, endDate, selectedProjectId]);

  const handleQuickSelect = (option: string) => {
    const today = new Date();
    switch (option) {
      case 'this-week':
        setStartDate(startOfWeek(today, { weekStartsOn: 1 }));
        setEndDate(endOfWeek(today, { weekStartsOn: 1 }));
        break;
      case 'last-week':
        const lastWeekStart = addDays(startOfWeek(today, { weekStartsOn: 1 }), -7);
        setStartDate(lastWeekStart);
        setEndDate(addDays(lastWeekStart, 6));
        break;
      case 'last-7-days':
        setStartDate(addDays(today, -6));
        setEndDate(today);
        break;
      case 'last-14-days':
        setStartDate(addDays(today, -13));
        setEndDate(today);
        break;
      case 'last-30-days':
        setStartDate(addDays(today, -29));
        setEndDate(today);
        break;
    }
  };

  const handleGenerateLink = async () => {
    if (!selectedProjectId || !startDate || !endDate || !profile?.id) {
      toast({
        title: 'Missing information',
        description: 'Please select a project and date range',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('site_diary_shares')
        .insert({
          project_id: selectedProjectId,
          builder_id: profile.id,
          start_date: format(startDate, 'yyyy-MM-dd'),
          end_date: format(endDate, 'yyyy-MM-dd'),
          client_name: clientName || null,
          client_email: clientEmail || null,
        })
        .select('share_token')
        .single();

      if (error) throw error;

      const shareUrl = `${window.location.origin}/site-diary/${data.share_token}`;
      setShareLink(shareUrl);

      toast({ title: 'Share link generated!' });
    } catch (error: any) {
      console.error('Error generating share link:', error);
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      toast({ title: 'Link copied to clipboard!' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: 'Failed to copy',
        description: 'Please copy the link manually',
        variant: 'destructive',
      });
    }
  };

  const handleSendEmail = async () => {
    if (!clientEmail) {
      toast({
        title: 'Email required',
        description: 'Please enter a client email address',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      const projectName = projects.find(p => p.id === selectedProjectId)?.name || 'Project';
      const dateRange = `${format(startDate!, 'MMM d')} - ${format(endDate!, 'MMM d, yyyy')}`;

      await sendEmail({
        type: 'site_diary_report',
        to: clientEmail,
        subject: `Site Diary Report: ${projectName} (${dateRange})`,
        html: `
            <h1>Site Diary Report</h1>
            <p>Hi${clientName ? ` ${clientName}` : ''},</p>
            <p>Please find the site diary report for <strong>${projectName}</strong> for the period ${dateRange}.</p>
            <p><a href="${shareLink}" style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 6px;">View Site Diary</a></p>
            <p>Or copy this link: ${shareLink}</p>
            <p>Best regards,<br/>${profile?.full_name || 'Builder'}</p>
          `,
        name: clientName || undefined,
      });

      toast({ title: 'Email sent successfully!' });
    } catch (error: any) {
      console.error('Error sending email:', error);
      toast({
        title: 'Email failed',
        description: error.message || 'Failed to send email',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!selectedProjectId || !startDate || !endDate || !profile?.id) {
      toast({
        title: 'Missing information',
        description: 'Please select a project and date range',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      // Create a share link if we don't have one already
      let shareUrl = shareLink;
      
      if (!shareUrl) {
        const { data, error } = await supabase
          .from('site_diary_shares')
          .insert({
            project_id: selectedProjectId,
            builder_id: profile.id,
            start_date: format(startDate, 'yyyy-MM-dd'),
            end_date: format(endDate, 'yyyy-MM-dd'),
            client_name: clientName || null,
            client_email: clientEmail || null,
          })
          .select('share_token')
          .single();

        if (error) throw error;
        shareUrl = `${window.location.origin}/site-diary/${data.share_token}`;
        setShareLink(shareUrl);
      }

      // Open the share link in a new tab - user can download PDF from there
      window.open(shareUrl, '_blank');
      
      toast({ 
        title: 'Site diary opened!',
        description: 'Click "Download PDF" on the page to download.',
      });
    } catch (error: any) {
      console.error('Error generating PDF:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to generate PDF',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5" />
            Share Site Diary
          </DialogTitle>
          <DialogDescription>
            Share site diary entries with your client for a specific date range.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Project Selection */}
          <div className="space-y-2">
            <Label>Project</Label>
            <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Quick Date Select */}
          <div className="space-y-2">
            <Label>Quick Select</Label>
            <div className="flex flex-wrap gap-2">
              {[
                { value: 'this-week', label: 'This Week' },
                { value: 'last-week', label: 'Last Week' },
                { value: 'last-7-days', label: 'Last 7 Days' },
                { value: 'last-14-days', label: 'Last 14 Days' },
                { value: 'last-30-days', label: 'Last 30 Days' },
              ].map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickSelect(option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'w-full justify-start text-left font-normal',
                      !startDate && 'text-muted-foreground'
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, 'PPP') : 'Select date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={setStartDate}
                    initialFocus
                    className="p-3 pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label>End Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'w-full justify-start text-left font-normal',
                      !endDate && 'text-muted-foreground'
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, 'PPP') : 'Select date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={setEndDate}
                    disabled={(date) => startDate ? date < startDate : false}
                    initialFocus
                    className="p-3 pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Client Details (Optional) */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="client-name">Client Name (optional)</Label>
              <Input
                id="client-name"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Client name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="client-email">Client Email (for sending)</Label>
              <Input
                id="client-email"
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="client@example.com"
              />
            </div>
          </div>

          {/* Generate Link / Download Buttons */}
          {!shareLink && (
            <div className="flex gap-2">
              <Button
                onClick={handleGenerateLink}
                disabled={!selectedProjectId || !startDate || !endDate || loading}
                className="flex-1"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Link className="h-4 w-4 mr-2" />
                    Generate Share Link
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={handleDownloadPdf}
                disabled={!selectedProjectId || !startDate || !endDate || loading}
              >
                <Download className="h-4 w-4 mr-2" />
                Download PDF
              </Button>
            </div>
          )}

          {/* Share Options */}
          {shareLink && (
            <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
              <div className="space-y-2">
                <Label>Share Link</Label>
                <div className="flex gap-2">
                  <Input value={shareLink} readOnly className="text-sm" />
                  <Button variant="outline" size="icon" onClick={handleCopyLink}>
                    {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => window.open(shareLink, '_blank')}
                >
                  <FileText className="h-4 w-4 mr-2" />
                  Preview
                </Button>
                <Button
                  variant="outline"
                  onClick={handleDownloadPdf}
                  disabled={loading}
                >
                  <Download className="h-4 w-4 mr-2" />
                  PDF
                </Button>
                <Button
                  className="flex-1"
                  onClick={handleSendEmail}
                  disabled={!clientEmail || loading}
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Mail className="h-4 w-4 mr-2" />
                  )}
                  Send Email
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
