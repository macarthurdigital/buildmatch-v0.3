import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { validateFile } from '@/lib/fileValidation';
import { createNotification } from '@/lib/notifications';
import { Upload, X } from 'lucide-react';

interface Subcontractor {
  id: string;
  full_name: string;
  company_name: string | null;
}

interface DefectCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  planImageUrl: string;
  pinX: number;
  pinY: number;
  pinPage?: number;
  subcontractors: Subcontractor[];
  jobs: { id: string; title: string }[];
  createdBy: string;
  onCreated: () => void;
}

export default function DefectCreateDialog({
  open,
  onOpenChange,
  projectId,
  planImageUrl,
  pinX,
  pinY,
  pinPage = 1,
  subcontractors,
  jobs,
  createdBy,
  onCreated,
}: DefectCreateDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<string>('medium');
  const [assignedTo, setAssignedTo] = useState<string>('');
  const [jobId, setJobId] = useState<string>('');
  const [builderNotes, setBuilderNotes] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    setUploading(true);
    const uploaded: string[] = [];
    for (const file of Array.from(files)) {
      const validation = validateFile(file, 'images');
      if (!validation.valid) {
        toast.error(validation.error);
        continue;
      }
      const path = `${createdBy}/${Date.now()}-${file.name}`;
      const { error } = await supabase.storage
        .from('defect-photos')
        .upload(path, file);
      if (error) {
        toast.error(`Failed to upload ${file.name}`);
        continue;
      }
      const { data: urlData } = supabase.storage
        .from('defect-photos')
        .getPublicUrl(path);
      uploaded.push(urlData.publicUrl);
    }
    setPhotos((prev) => [...prev, ...uploaded]);
    setUploading(false);
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      toast.error('Please enter a defect title');
      return;
    }
    setSubmitting(true);
    try {
      const publishedAt = jobId ? new Date().toISOString() : null;
      const { data: insertedDefect, error } = await supabase
        .from('project_defects')
        .insert({
        project_id: projectId,
        job_id: jobId || null,
        created_by: createdBy,
        assigned_to: assignedTo || null,
        plan_image_url: planImageUrl,
        pin_x: pinX,
        pin_y: pinY,
        pin_page: pinPage ?? 1,
        title: title.trim(),
        description: description.trim() || null,
        photos,
        priority: priority as any,
        builder_notes: builderNotes.trim() || null,
        published_at: publishedAt,
      })
      .select('id')
      .single();
      if (error) throw error;

      if (jobId) {
        try {
          const { data: acceptedBid } = await supabase
            .from('bids')
            .select('profiles!bids_subcontractor_id_fkey(user_id)')
            .eq('job_id', jobId)
            .eq('status', 'accepted')
            .maybeSingle();

          const jobTitle = jobs.find((job) => job.id === jobId)?.title || 'job';
          if (acceptedBid?.profiles?.user_id) {
            await createNotification({
              userId: acceptedBid.profiles.user_id,
              type: 'job_updated',
              title: 'New Defect Published',
              message: `A defect "${title.trim()}" has been published on "${jobTitle}". Please review and address it.`,
              link: `/subcontractor/jobs/${jobId}`,
              jobId,
            });
          }
        } catch (notificationError) {
          logger.error('Error sending defect notification:', notificationError);
        }
      }

      toast.success('Defect logged successfully');
      onCreated();
      onOpenChange(false);
      // Reset
      setTitle('');
      setDescription('');
      setPriority('medium');
      setAssignedTo('');
      setJobId('');
      setBuilderNotes('');
      setPhotos([]);
    } catch (err) {
      logger.error('Error creating defect:', err);
      toast.error('Failed to log defect');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Log Defect</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Title *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Crack in bathroom tile"
            />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed description of the defect..."
              rows={3}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Assign to Job</Label>
              <Select value={jobId || undefined} onValueChange={(v) => setJobId(v === '__none__' ? '' : v)}>
                <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {jobs.filter((j) => j.id).map((j) => (
                    <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Assign to Subcontractor</Label>
            <Select value={assignedTo || undefined} onValueChange={(v) => setAssignedTo(v === '__none__' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Select subcontractor" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Unassigned</SelectItem>
                {subcontractors.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.full_name}{s.company_name ? ` (${s.company_name})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Notes for Subcontractor</Label>
            <Textarea
              value={builderNotes}
              onChange={(e) => setBuilderNotes(e.target.value)}
              placeholder="Instructions or notes for the subbie..."
              rows={2}
            />
          </div>
          <div>
            <Label>Evidence Photos</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {photos.map((url, i) => (
                <div key={i} className="relative w-16 h-16 rounded border overflow-hidden">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button
                    className="absolute top-0 right-0 bg-destructive text-destructive-foreground rounded-bl p-0.5"
                    onClick={() => setPhotos((p) => p.filter((_, idx) => idx !== i))}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <label className="w-16 h-16 rounded border-2 border-dashed border-muted-foreground/30 flex items-center justify-center cursor-pointer hover:border-primary transition-colors">
                <Upload className="h-5 w-5 text-muted-foreground" />
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handlePhotoUpload}
                  disabled={uploading}
                />
              </label>
            </div>
            {uploading && <p className="text-xs text-muted-foreground mt-1">Uploading...</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={submitting || !title.trim()}>
            {submitting ? 'Saving...' : 'Log Defect'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
