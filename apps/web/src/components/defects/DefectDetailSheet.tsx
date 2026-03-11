import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { format } from 'date-fns';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { MapPin, Calendar, User, AlertTriangle, Send, Briefcase, CheckCircle2, Upload, X, Paperclip } from 'lucide-react';
import { createNotification } from '@/lib/notifications';
import DefectVersionHistory from './DefectVersionHistory';
import { validateFile } from '@/lib/fileValidation';
import { useSignedUrlCached } from '@/hooks/useSignedUrlCached';

interface Defect {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  photos: string[];
  builder_notes: string | null;
  resolution_notes: string | null;
  created_at: string;
  resolved_at: string | null;
  assigned_to: string | null;
  created_by: string;
  pin_x: number;
  pin_y: number;
  pin_page?: number | null;
  plan_image_url: string;
  job_id: string | null;
  published_at: string | null;
  
}

interface DefectDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defect: Defect | null;
  isBuilder: boolean;
  assigneeName?: string;
  creatorName?: string;
  onUpdated: () => void;
  jobs?: { id: string; title: string }[];
}

const priorityBadge: Record<string, string> = {
  low: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  high: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  critical: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

const statusBadge: Record<string, string> = {
  open: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  in_progress: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  resolved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  closed: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400',
};

export default function DefectDetailSheet({
  open,
  onOpenChange,
  defect,
  isBuilder,
  assigneeName,
  creatorName,
  onUpdated,
  jobs = [],
}: DefectDetailSheetProps) {
  const [status, setStatus] = useState(defect?.status || 'open');
  const [resolutionNotes, setResolutionNotes] = useState(defect?.resolution_notes || '');
  const [builderNotes, setBuilderNotes] = useState(defect?.builder_notes || '');
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [planFullscreen, setPlanFullscreen] = useState(false);
  const [planThumbAspectRatio, setPlanThumbAspectRatio] = useState<number | null>(null);
  const [selectedJobId, setSelectedJobId] = useState(defect?.job_id || '');
  const [fixEvidenceFiles, setFixEvidenceFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const { signedUrl: resolvedPlanUrl } = useSignedUrlCached(defect?.plan_image_url);
  const planDisplayUrl = resolvedPlanUrl ?? defect?.plan_image_url ?? '';
  // Sync state when defect prop changes
  useEffect(() => {
    if (defect) {
      setStatus(defect.status);
      setResolutionNotes(defect.resolution_notes || '');
      setBuilderNotes(defect.builder_notes || '');
      setSelectedJobId(defect.job_id || '');
    }
    setFixEvidenceFiles([]);
    setPlanFullscreen(false);
    setPlanThumbAspectRatio(null);
  }, [defect?.id, defect?.status, defect?.resolution_notes, defect?.builder_notes, defect?.job_id, defect?.plan_image_url]);

  // Reset fullscreen when sheet closes so it never persists when reopening
  useEffect(() => {
    if (!open) setPlanFullscreen(false);
  }, [open]);

  // Close fullscreen on Escape
  useEffect(() => {
    if (!planFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPlanFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [planFullscreen]);

  const handleEvidenceFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const valid: File[] = [];
    for (const file of files) {
      const validation = validateFile(file, 'attachments');
      if (!validation.valid) {
        toast.error(validation.error);
        continue;
      }
      valid.push(file);
    }
    setFixEvidenceFiles(prev => [...prev, ...valid]);
    e.target.value = '';
  };

  const removeEvidenceFile = (index: number) => {
    setFixEvidenceFiles(prev => prev.filter((_, i) => i !== index));
  };

  const uploadEvidenceFiles = async (): Promise<string[]> => {
    if (fixEvidenceFiles.length === 0) return [];
    const urls: string[] = [];
    for (const file of fixEvidenceFiles) {
      const ext = file.name.split('.').pop();
      const path = `defect-evidence/${defect!.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from('milestone-photos').upload(path, file);
      if (error) throw error;
      const { data: urlData } = supabase.storage.from('milestone-photos').getPublicUrl(path);
      urls.push(urlData.publicUrl);
    }
    return urls;
  };

  if (!defect) return null;

  const buildChangeSummary = () => {
    const changes: string[] = [];
    if (status !== defect.status) changes.push(`Status → ${status.replace('_', ' ')}`);
    if (isBuilder && builderNotes.trim() !== (defect.builder_notes || '')) changes.push('Updated builder notes');
    if (!isBuilder && resolutionNotes.trim() !== (defect.resolution_notes || '')) changes.push('Updated resolution notes');
    return changes.length > 0 ? changes.join(', ') : 'Saved (no changes)';
  };

  const createVersionSnapshot = async (changeSummary: string, overrides?: Record<string, any>) => {
    // Get current version count
    const { count } = await supabase
      .from('defect_versions')
      .select('*', { count: 'exact', head: true })
      .eq('defect_id', defect.id);

    const versionNumber = (count || 0) + 1;

    await supabase.from('defect_versions').insert({
      defect_id: defect.id,
      version_number: versionNumber,
      changed_by: defect.created_by,
      change_summary: changeSummary,
      status: overrides?.status || status,
      priority: defect.priority,
      title: defect.title,
      description: defect.description,
      builder_notes: overrides?.builder_notes !== undefined ? overrides.builder_notes : (builderNotes.trim() || null),
      resolution_notes: overrides?.resolution_notes !== undefined ? overrides.resolution_notes : (resolutionNotes.trim() || null),
      assigned_to: defect.assigned_to,
      job_id: overrides?.job_id || defect.job_id,
      photos: defect.photos,
      published_at: overrides?.published_at || defect.published_at,
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const statusToSave = status === 'fix_attempted' ? 'in_progress' : status;
      const updates: Record<string, any> = { status: statusToSave };

      // Upload evidence files if fix attempted
      let evidenceUrls: string[] = [];
      if (!isBuilder && status === 'fix_attempted' && fixEvidenceFiles.length > 0) {
        setUploading(true);
        evidenceUrls = await uploadEvidenceFiles();
        setUploading(false);
        // Append new evidence to existing photos
        const existingPhotos = defect.photos || [];
        updates.photos = [...existingPhotos, ...evidenceUrls];
      }

      if (isBuilder) {
        updates.builder_notes = builderNotes.trim() || null;
        if (status === 'resolved') {
          updates.resolved_at = new Date().toISOString();
          updates.resolved_by = defect.created_by;
        }
      } else {
        updates.resolution_notes = resolutionNotes.trim() || null;
      }
      const { error } = await supabase
        .from('project_defects')
        .update(updates)
        .eq('id', defect.id);
      if (error) throw error;

      // Create version snapshot
      const changeSummary = status === 'fix_attempted'
        ? 'Subcontractor marked fix attempted'
        : buildChangeSummary();
      await createVersionSnapshot(changeSummary, { status: statusToSave });

      // If sub marked fix attempted, notify the builder
      if (!isBuilder && status === 'fix_attempted') {
        try {
          const { data: job } = await supabase
            .from('jobs')
            .select('builder_id, title, profiles!jobs_builder_id_fkey(user_id)')
            .eq('id', defect.job_id!)
            .maybeSingle();

          if (job?.profiles?.user_id) {
            await createNotification({
              userId: job.profiles.user_id,
              type: 'job_updated',
              title: 'Defect Fix Attempted',
              message: `The subcontractor has attempted to fix the defect "${defect.title}" on "${job.title}". Please review and mark as resolved if satisfactory.`,
              link: `/builder/jobs/${defect.job_id}`,
              jobId: defect.job_id!,
            });
          }
        } catch (notifErr) {
          logger.error('Error sending fix attempted notification:', notifErr);
        }
      }

      toast.success(status === 'fix_attempted' ? 'Fix attempt submitted — builder notified' : 'Defect updated');
      await onUpdated();
      onOpenChange(false);
    } catch (err) {
      logger.error('Error updating defect:', err);
      toast.error('Failed to update defect');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedJobId) {
      toast.error('Select a job first');
      return;
    }
    setPublishing(true);
    try {
      const publishedAt = new Date().toISOString();
      const { error } = await supabase
        .from('project_defects')
        .update({
          job_id: selectedJobId,
          published_at: publishedAt,
        })
        .eq('id', defect.id);
      if (error) throw error;

      // Create version snapshot for the publish action
      const jobTitle = jobs.find((j) => j.id === selectedJobId)?.title || 'job';
      await createVersionSnapshot(`Published to ${jobTitle}`, {
        job_id: selectedJobId,
        published_at: publishedAt,
      });

      // Notify the subcontractor assigned to this job
      try {
        const { data: acceptedBid } = await supabase
          .from('bids')
          .select('subcontractor_id, profiles!bids_subcontractor_id_fkey(user_id)')
          .eq('job_id', selectedJobId)
          .eq('status', 'accepted')
          .maybeSingle();

        if (acceptedBid?.profiles?.user_id) {
          await createNotification({
            userId: acceptedBid.profiles.user_id,
            type: 'job_updated',
            title: 'New Defect Published',
            message: `A defect "${defect.title}" has been published on "${jobTitle}". Please review and address it.`,
            link: `/subcontractor/jobs/${selectedJobId}`,
            jobId: selectedJobId,
          });
        }
      } catch (notifErr) {
        logger.error('Error sending defect notification:', notifErr);
      }

      toast.success('Defect published to job');
      await onUpdated();
      onOpenChange(false);
    } catch (err) {
      logger.error('Error publishing defect:', err);
      toast.error('Failed to publish defect');
    } finally {
      setPublishing(false);
    }
  };

  const handleMarkResolved = async () => {
    setResolving(true);
    try {
      const resolvedAt = new Date().toISOString();
      const { error } = await supabase
        .from('project_defects')
        .update({
          status: 'resolved',
          resolved_at: resolvedAt,
          resolved_by: defect.created_by,
          builder_notes: builderNotes.trim() || defect.builder_notes,
        })
        .eq('id', defect.id);
      if (error) throw error;

      await createVersionSnapshot('Marked as resolved/fixed by builder', {
        status: 'resolved',
        builder_notes: builderNotes.trim() || defect.builder_notes,
        published_at: defect.published_at || resolvedAt,
      });

      // Notify subcontractor if published to a job
      if (defect.job_id) {
        try {
          const resolvedJobTitle = jobs?.find((j) => j.id === defect.job_id)?.title || 'your job';
          const { data: acceptedBid } = await supabase
            .from('bids')
            .select('subcontractor_id, profiles!bids_subcontractor_id_fkey(user_id)')
            .eq('job_id', defect.job_id)
            .eq('status', 'accepted')
            .maybeSingle();

          if (acceptedBid?.profiles?.user_id) {
            await createNotification({
              userId: acceptedBid.profiles.user_id,
              type: 'job_updated',
              title: 'Defect Resolved',
              message: `The defect "${defect.title}" on "${resolvedJobTitle}" has been marked as resolved by the builder.`,
              link: `/subcontractor/jobs/${defect.job_id}`,
              jobId: defect.job_id,
            });
          }
        } catch (notifErr) {
          logger.error('Error sending defect resolved notification:', notifErr);
        }
      }

      toast.success('Defect marked as resolved');
      setStatus('resolved');
      await onUpdated();
      onOpenChange(false);
    } catch (err) {
      logger.error('Error resolving defect:', err);
      toast.error('Failed to mark defect as resolved');
    } finally {
      setResolving(false);
    }
  };

  const statusOptions = isBuilder
    ? ['open', 'in_progress', 'resolved']
    : ['in_progress', 'fix_attempted'];

  const isPublished = !!defect.published_at;
  const publishedJobTitle = defect.job_id
    ? jobs.find((j) => j.id === defect.job_id)?.title
    : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex h-full flex-col border-l sm:max-w-lg sm:px-0">
        <SheetHeader className="shrink-0 border-b border-border px-5 pr-12 pt-5 pb-4 sm:px-6 sm:pr-12">
          <SheetTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            {defect.title}
          </SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="space-y-4">
          {/* Prominent Mark Fixed CTA for builders */}
          {isBuilder && defect.status !== 'resolved' && (
            <div className="rounded-lg border-2 border-green-500/30 bg-green-50 dark:bg-green-900/10 p-3 flex items-center justify-between gap-3">
              <div className="text-sm">
                <p className="font-medium text-green-800 dark:text-green-300">Ready to close this defect?</p>
              </div>
              <Button
                onClick={handleMarkResolved}
                disabled={resolving}
                className="bg-green-600 hover:bg-green-700 text-white shrink-0"
              >
                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                {resolving ? 'Resolving...' : 'Mark Fixed'}
              </Button>
            </div>
          )}

          <div className="flex gap-2 flex-wrap">
            <Badge className={priorityBadge[defect.priority]}>{defect.priority}</Badge>
            <Badge className={statusBadge[defect.status]}>{defect.status.replace('_', ' ')}</Badge>
            {isPublished && (
              <Badge variant="outline" className="border-primary text-primary text-[10px]">
                <Send className="h-3 w-3 mr-1" />
                Published
              </Badge>
            )}
          </div>

          {defect.description && (
            <div>
              <Label className="text-muted-foreground text-xs">Description</Label>
              <p className="text-sm mt-0.5">{defect.description}</p>
            </div>
          )}

          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {format(new Date(defect.created_at), 'MMM d, yyyy')}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              Pin ({Math.round(defect.pin_x)}%, {Math.round(defect.pin_y)}%)
              {defect.pin_page != null && defect.pin_page > 1 && (
                <span className="text-muted-foreground">· Page {defect.pin_page}</span>
              )}
            </span>
          </div>

          {creatorName && (
            <div className="flex items-center gap-1.5 text-sm">
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">Logged by:</span>
              <span>{creatorName}</span>
            </div>
          )}

          {assigneeName && (
            <div className="flex items-center gap-1.5 text-sm">
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">Assigned to:</span>
              <span>{assigneeName}</span>
            </div>
          )}

          {/* Published job info */}
          {isPublished && publishedJobTitle && (
            <div className="flex items-center gap-1.5 text-sm">
              <Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">Published to:</span>
              <span className="font-medium">{publishedJobTitle}</span>
            </div>
          )}

          {defect.builder_notes && !isBuilder && (
            <div className="rounded-lg bg-muted/50 p-3">
              <Label className="text-xs text-muted-foreground">Notes from Builder</Label>
              <p className="text-sm mt-0.5">{defect.builder_notes}</p>
            </div>
          )}

          {/* Plan image with defect pin location */}
          {planDisplayUrl && (
            <div>
              <Label className="text-xs text-muted-foreground">Defect Location on Plan</Label>
              <div
                className="relative mt-1 flex items-center justify-center rounded-lg border overflow-hidden cursor-pointer hover:ring-2 hover:ring-primary transition-all max-h-56 bg-muted/30"
                onClick={() => setPlanFullscreen(true)}
                title="Click to view full size"
              >
                <div
                  className="relative w-full max-h-56 flex items-center justify-center"
                  style={{ aspectRatio: planThumbAspectRatio ?? 1 }}
                >
                  <img
                    src={planDisplayUrl}
                    alt="Plan"
                    className="w-full h-full max-h-56 object-cover"
                    onLoad={(e) => {
                      const { naturalWidth, naturalHeight } = e.currentTarget;
                      if (naturalWidth && naturalHeight) {
                        setPlanThumbAspectRatio(naturalWidth / naturalHeight);
                      }
                    }}
                  />
                  {planThumbAspectRatio != null && (
                    <div
                      className="absolute w-6 h-6 -ml-3 -mt-3 flex items-center justify-center cursor-default"
                      style={{ left: `${defect.pin_x}%`, top: `${defect.pin_y}%` }}
                      onClick={(e) => e.stopPropagation()}
                      role="presentation"
                    >
                      <MapPin className="h-6 w-6 text-destructive drop-shadow-md" />
                    </div>
                  )}
                </div>
                <div className="absolute bottom-2 right-2 bg-background/80 backdrop-blur-sm text-xs px-2 py-1 rounded-md border">
                  Click to enlarge
                </div>
              </div>
            </div>
          )}

          {/* Fullscreen plan overlay - rendered inside sheet so backdrop click doesn't close sheet */}
          {planFullscreen && planDisplayUrl && (
            <>
              {/* Backdrop: close on pointer down so it's reliable and doesn't bubble to Radix */}
              <div
                className="fixed inset-0 z-[9999] bg-black/60"
                aria-hidden
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setPlanFullscreen(false);
                }}
              />
              <div
                className="fixed inset-0 z-[10000] bg-background flex flex-col pointer-events-none"
                aria-modal
                aria-label="Plan full size view"
              >
                <div className="flex items-center justify-between p-3 border-b border-border bg-background shrink-0 pointer-events-auto">
                  <h3 className="text-sm font-medium truncate">{defect.title} — Plan View</h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPlanFullscreen(false);
                    }}
                  >
                    Close
                  </Button>
                </div>
                <div
                  className="flex-1 min-h-0 overflow-auto p-4 pointer-events-auto"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <div className="relative inline-block min-w-full">
                    <img
                      src={planDisplayUrl}
                      alt="Full Plan Document"
                      className="w-full h-auto"
                    />
                    <div
                      className="absolute w-10 h-10 -ml-5 -mt-5 flex items-center justify-center pointer-events-none"
                      style={{ left: `${defect.pin_x}%`, top: `${defect.pin_y}%` }}
                    >
                      <MapPin className="h-10 w-10 text-destructive drop-shadow-lg" />
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {defect.photos && defect.photos.length > 0 && (
            <div>
              <Label className="text-xs text-muted-foreground">Evidence Photos</Label>
              <div className="grid grid-cols-3 gap-2 mt-1">
                {defect.photos.map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                    <img src={url} alt="" className="w-full h-20 object-cover rounded border" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {defect.resolution_notes && isBuilder && (
            <div className="rounded-lg bg-green-50 dark:bg-green-900/10 p-3">
              <Label className="text-xs text-muted-foreground">Subcontractor Resolution Notes</Label>
              <p className="text-sm mt-0.5">{defect.resolution_notes}</p>
            </div>
          )}

          <hr className="border-border" />

          {/* Publish to Job section (builder only) */}
          {isBuilder && jobs.length > 0 && (
            <div className="rounded-lg border border-border p-3 space-y-2">
              <Label className="text-xs font-medium flex items-center gap-1.5">
                <Send className="h-3.5 w-3.5" />
                Publish to Job
              </Label>
              <Select value={selectedJobId || undefined} onValueChange={setSelectedJobId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a job..." />
                </SelectTrigger>
                <SelectContent>
                  {jobs.filter((j) => j.id).map((j) => (
                    <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handlePublish}
                disabled={publishing || !selectedJobId}
              >
                <Send className="h-3.5 w-3.5 mr-1.5" />
                {publishing ? 'Publishing...' : isPublished ? 'Update & Republish' : 'Publish to Subcontractor'}
              </Button>
            </div>
          )}

          <div className="space-y-2">
            <Label>Update Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {statusOptions.map((s) => (
                  <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isBuilder && (
            <div className="space-y-2">
              <Label>Notes for Subcontractor</Label>
              <Textarea
                value={builderNotes}
                onChange={(e) => setBuilderNotes(e.target.value)}
                rows={2}
                placeholder="Add instructions..."
              />
            </div>
          )}

          {!isBuilder && (
            <div className="space-y-3">
              <div className="space-y-2">
                <Label>Resolution Notes</Label>
                <Textarea
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  rows={2}
                  placeholder="Describe what was done to fix this defect..."
                />
              </div>

              {/* Evidence upload for fix attempts */}
              {status === 'fix_attempted' && (
                <div className="rounded-lg border border-border p-3 space-y-2">
                  <Label className="text-xs font-medium flex items-center gap-1.5">
                    <Paperclip className="h-3.5 w-3.5" />
                    Upload Evidence (Photos / Documents)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Attach photos or documents to evidence the fix before submitting.
                  </p>
                  <div>
                    <input
                      type="file"
                      multiple
                      accept="image/*,.pdf,.doc,.docx"
                      onChange={handleEvidenceFileSelect}
                      className="hidden"
                      id="fix-evidence-upload"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById('fix-evidence-upload')?.click()}
                      type="button"
                    >
                      <Upload className="h-3.5 w-3.5 mr-1.5" />
                      Choose Files
                    </Button>
                  </div>
                  {fixEvidenceFiles.length > 0 && (
                    <div className="space-y-1.5">
                      {fixEvidenceFiles.map((file, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs bg-muted/50 rounded px-2 py-1.5">
                          <Paperclip className="h-3 w-3 text-muted-foreground shrink-0" />
                          <span className="truncate flex-1">{file.name}</span>
                          <span className="text-muted-foreground shrink-0">
                            {(file.size / 1024).toFixed(0)}KB
                          </span>
                          <button
                            onClick={() => removeEvidenceFile(i)}
                            className="text-muted-foreground hover:text-destructive shrink-0"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {status === 'fix_attempted' && (
                <p className="text-xs text-muted-foreground">
                  The builder will be notified and can mark this as resolved once verified.
                </p>
              )}
            </div>
          )}

          <div className="flex gap-2">
            <Button onClick={handleSave} disabled={saving || uploading} variant={!isBuilder && status === 'fix_attempted' ? 'default' : 'outline'} className="flex-1">
              {uploading ? 'Uploading evidence...' : saving ? 'Saving...' : !isBuilder && status === 'fix_attempted' ? 'Submit Fix Attempt' : 'Save Changes'}
            </Button>
          </div>

          <hr className="border-border" />

          {/* Version History / Audit Trail */}
          <DefectVersionHistory
            defectId={defect.id}
            publishedOnly={!isBuilder}
          />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
