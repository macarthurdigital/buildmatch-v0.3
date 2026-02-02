import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { validateFile, getFileTypeDescription } from '@/lib/fileValidation';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Upload, X, Image as ImageIcon, Loader2 } from 'lucide-react';
import type { JobMilestone } from './MilestoneList';

interface MilestoneCompleteDialogProps {
  milestone: JobMilestone | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: (milestone: JobMilestone, photoUrls: string[]) => Promise<void>;
}

export default function MilestoneCompleteDialog({
  milestone,
  open,
  onOpenChange,
  onComplete
}: MilestoneCompleteDialogProps) {
  const { profile } = useAuth();
  const [photos, setPhotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter(file => {
      // Use centralized file validation
      const result = validateFile(file, 'images');
      if (!result.valid) {
        toast({
          title: 'Invalid file',
          description: result.error,
          variant: 'destructive'
        });
        return false;
      }
      return true;
    });

    if (photos.length + validFiles.length > 10) {
      toast({
        title: 'Too many photos',
        description: 'Maximum 10 photos allowed per milestone',
        variant: 'destructive'
      });
      return;
    }

    setPhotos(prev => [...prev, ...validFiles]);
    
    // Create previews
    validFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => {
        setPreviews(prev => [...prev, e.target?.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
    setPreviews(prev => prev.filter((_, i) => i !== index));
  };

  const uploadPhotos = async (): Promise<string[]> => {
    if (!profile || photos.length === 0) return [];

    const uploadedUrls: string[] = [];
    
    for (const photo of photos) {
      const fileExt = photo.name.split('.').pop();
      const fileName = `${profile.user_id}/${milestone?.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('milestone-photos')
        .upload(fileName, photo);
      
      if (uploadError) {
        console.error('Upload error:', uploadError);
        throw new Error(`Failed to upload ${photo.name}`);
      }
      
      const { data: urlData } = supabase.storage
        .from('milestone-photos')
        .getPublicUrl(fileName);
      
      uploadedUrls.push(urlData.publicUrl);
    }
    
    return uploadedUrls;
  };

  const handleSubmit = async () => {
    if (!milestone) return;
    
    setSubmitting(true);
    setUploading(photos.length > 0);
    
    try {
      const photoUrls = await uploadPhotos();
      await onComplete(milestone, photoUrls);
      
      // Reset state
      setPhotos([]);
      setPreviews([]);
      onOpenChange(false);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to submit milestone',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
      setUploading(false);
    }
  };

  const handleClose = () => {
    if (!submitting) {
      setPhotos([]);
      setPreviews([]);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Mark Milestone Complete</DialogTitle>
          <DialogDescription>
            Submit "{milestone?.title}" for builder review. Upload progress photos to document your work.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-4 bg-muted/50 rounded-lg">
            <div className="flex justify-between items-center">
              <span className="font-medium">{milestone?.title}</span>
              <span className="text-lg font-bold text-primary">
                ${milestone?.amount.toLocaleString()}
              </span>
            </div>
            {milestone?.description && (
              <p className="text-sm text-muted-foreground mt-1">{milestone.description}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Progress Photos (Optional)</Label>
            <p className="text-sm text-muted-foreground">
              Upload photos of the completed work to help the builder review your milestone.
            </p>
            
            <div className="flex items-center gap-2">
              <Input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                disabled={submitting || photos.length >= 10}
                className="flex-1"
                id="photo-upload"
              />
              <Label 
                htmlFor="photo-upload" 
                className="cursor-pointer p-2 border rounded-md hover:bg-muted"
              >
                <Upload className="h-5 w-5" />
              </Label>
            </div>
            <p className="text-xs text-muted-foreground">
              Max 10 photos. {getFileTypeDescription('images')}
            </p>
          </div>

          {previews.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {previews.map((preview, index) => (
                <div key={index} className="relative group">
                  <img
                    src={preview}
                    alt={`Progress photo ${index + 1}`}
                    className="w-full h-24 object-cover rounded-lg border"
                  />
                  <button
                    type="button"
                    onClick={() => removePhoto(index)}
                    disabled={submitting}
                    className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {photos.length === 0 && (
            <div className="border-2 border-dashed rounded-lg p-6 text-center text-muted-foreground">
              <ImageIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No photos selected</p>
              <p className="text-xs">Photos help builders verify work quality</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {uploading ? 'Uploading...' : 'Submitting...'}
              </>
            ) : (
              'Submit for Review'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
