import { useState, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { validateFile, FILE_VALIDATION_CONFIG } from '@/lib/fileValidation';
import { Image, Upload, X, Loader2 } from 'lucide-react';

interface PortfolioUploaderProps {
  profileId: string;
  images: string[];
  onImagesChange: (images: string[]) => void;
  maxImages?: number;
}

export default function PortfolioUploader({
  profileId,
  images,
  onImagesChange,
  maxImages = 9,
}: PortfolioUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    // Check limit
    if (images.length + files.length > maxImages) {
      toast({
        title: 'Too many images',
        description: `You can upload a maximum of ${maxImages} portfolio images`,
        variant: 'destructive',
      });
      return;
    }

    setUploading(true);
    const newUrls: string[] = [];

    try {
      for (const file of Array.from(files)) {
        // Validate file
        const validation = validateFile(file, 'images');
        if (!validation.valid) {
          toast({ title: 'Invalid file', description: validation.error, variant: 'destructive' });
          continue;
        }

        // Upload to storage
        const fileExt = file.name.split('.').pop();
        const fileName = `${profileId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('portfolio-images')
          .upload(fileName, file);

        if (uploadError) {
          console.error('Upload error:', uploadError);
          toast({ title: 'Upload failed', description: uploadError.message, variant: 'destructive' });
          continue;
        }

        // Get public URL
        const { data: urlData } = supabase.storage
          .from('portfolio-images')
          .getPublicUrl(fileName);

        if (urlData?.publicUrl) {
          newUrls.push(urlData.publicUrl);
        }
      }

      if (newUrls.length > 0) {
        const updatedImages = [...images, ...newUrls];
        onImagesChange(updatedImages);
        toast({ title: 'Success', description: `${newUrls.length} image(s) uploaded` });
      }
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveImage = async (urlToRemove: string) => {
    try {
      // Extract path from URL
      const urlParts = urlToRemove.split('/portfolio-images/');
      if (urlParts.length > 1) {
        const filePath = urlParts[1];
        await supabase.storage.from('portfolio-images').remove([filePath]);
      }

      const updatedImages = images.filter((url) => url !== urlToRemove);
      onImagesChange(updatedImages);
      toast({ title: 'Image removed' });
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Image className="h-5 w-5" /> Highlighted Work
        </CardTitle>
        <CardDescription>
          Showcase your best work to builders. Upload up to {maxImages} photos of completed projects.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Image Grid */}
        {images.length > 0 && (
          <div className="grid grid-cols-3 gap-3">
            {images.map((url, index) => (
              <div key={index} className="relative aspect-square group">
                <img
                  src={url}
                  alt={`Portfolio ${index + 1}`}
                  className="w-full h-full object-cover rounded-lg border border-border"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveImage(url)}
                  className="absolute top-1 right-1 p-1 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Upload Button */}
        {images.length < maxImages && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleFileSelect}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="w-full h-24 border-dashed"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="h-5 w-5 mr-2" />
                  Upload Photos ({images.length}/{maxImages})
                </>
              )}
            </Button>
            <p className="text-xs text-muted-foreground mt-2">
              JPG, PNG or WebP. Max {FILE_VALIDATION_CONFIG.images.maxSize / 1024 / 1024}MB per file.
            </p>
          </div>
        )}

        {images.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            No portfolio images yet. Upload photos of your best work to stand out to builders.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
