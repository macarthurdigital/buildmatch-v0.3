import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Upload, X, FileText, Image, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { validateFile, getFileTypeDescription } from '@/lib/fileValidation';

interface EvidenceUploaderProps {
  userId: string;
  uploadedUrls: string[];
  onUrlsChange: (urls: string[]) => void;
  disabled?: boolean;
  maxFiles?: number;
}

export default function EvidenceUploader({
  userId,
  uploadedUrls,
  onUrlsChange,
  disabled = false,
  maxFiles = 5,
}: EvidenceUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (uploadedUrls.length + files.length > maxFiles) {
      toast.error(`Maximum ${maxFiles} files allowed`);
      return;
    }

    setUploading(true);
    const newUrls: string[] = [];

    try {
      for (const file of Array.from(files)) {
        const validation = validateFile(file, 'documents');
        if (!validation.valid) {
          toast.error(validation.error);
          continue;
        }

        const fileExt = file.name.split('.').pop()?.toLowerCase() || 'file';
        const fileName = `${userId}/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('job-attachments')
          .upload(fileName, file);

        if (uploadError) {
          console.error('Upload error:', uploadError);
          toast.error(`Failed to upload ${file.name}`);
          continue;
        }

        const { data: { publicUrl } } = supabase.storage
          .from('job-attachments')
          .getPublicUrl(fileName);

        newUrls.push(publicUrl);
      }

      if (newUrls.length > 0) {
        onUrlsChange([...uploadedUrls, ...newUrls]);
        toast.success(`${newUrls.length} file(s) uploaded`);
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload files');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const removeFile = (index: number) => {
    const newUrls = [...uploadedUrls];
    newUrls.splice(index, 1);
    onUrlsChange(newUrls);
  };

  const getFileIcon = (url: string) => {
    const ext = url.split('.').pop()?.toLowerCase();
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext || '')) {
      return <Image className="h-4 w-4" />;
    }
    return <FileText className="h-4 w-4" />;
  };

  const getFileName = (url: string) => {
    const parts = url.split('/');
    const fullName = parts[parts.length - 1];
    // Remove the timestamp prefix
    const nameParts = fullName.split('_');
    if (nameParts.length > 1) {
      return nameParts.slice(1).join('_');
    }
    return fullName;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">Supporting Evidence</p>
        <span className="text-xs text-muted-foreground">
          {uploadedUrls.length}/{maxFiles} files
        </span>
      </div>

      {/* Uploaded files list */}
      {uploadedUrls.length > 0 && (
        <div className="space-y-2">
          {uploadedUrls.map((url, index) => (
            <div
              key={index}
              className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg"
            >
              {getFileIcon(url)}
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-primary hover:underline truncate flex-1"
              >
                {getFileName(url)}
              </a>
              {!disabled && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0"
                  onClick={() => removeFile(index)}
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Upload button */}
      {!disabled && uploadedUrls.length < maxFiles && (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
            multiple
            onChange={handleFileSelect}
            className="hidden"
            disabled={uploading}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="w-full"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Upload Documents
              </>
            )}
          </Button>
          <p className="text-xs text-muted-foreground mt-1.5 text-center">
            {getFileTypeDescription('documents')}
          </p>
        </div>
      )}
    </div>
  );
}
