import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Upload, FileText, Image, Calendar, ExternalLink, X, Loader2 } from 'lucide-react';
import { ProjectDocument } from '@/lib/projectTypes';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { validateFile, getFileTypeDescription } from '@/lib/fileValidation';

interface ProjectDocumentSectionProps {
  type: 'plans' | 'schedules' | 'photos';
  documents: ProjectDocument[];
  onDocumentsChange: (documents: ProjectDocument[]) => void;
  projectId: string;
}

const sectionConfig = {
  plans: {
    title: 'Plans',
    description: 'Architectural plans, engineering drawings, etc.',
    icon: FileText,
    accept: '.pdf,.doc,.docx,.dwg',
    category: 'documents' as const,
    uploadType: 'plan' as const,
  },
  schedules: {
    title: 'Schedules',
    description: 'Project timelines, Gantt charts, schedules',
    icon: Calendar,
    accept: '.pdf,.doc,.docx,.xlsx,.xls',
    category: 'documents' as const,
    uploadType: 'schedule' as const,
  },
  photos: {
    title: 'Photos',
    description: 'Site photos for reference',
    icon: Image,
    accept: 'image/*',
    category: 'images' as const,
    uploadType: 'photo' as const,
  },
};

export default function ProjectDocumentSection({
  type,
  documents,
  onDocumentsChange,
  projectId,
}: ProjectDocumentSectionProps) {
  const { user } = useAuth();
  const [uploading, setUploading] = useState(false);
  const config = sectionConfig[type];
  const Icon = config.icon;

  const uploadFile = async (file: File): Promise<ProjectDocument | null> => {
    if (!user) return null;

    const validation = validateFile(file, config.category);
    if (!validation.valid) {
      toast.error(validation.error || 'Invalid file');
      return null;
    }

    const fileExt = file.name.split('.').pop();
    const fileName = `${user.id}/${projectId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

    const { data, error } = await supabase.storage
      .from('project-documents')
      .upload(fileName, file);

    if (error) {
      logger.error('Error uploading file:', error);
      toast.error('Failed to upload file');
      return null;
    }

    const { data: urlData } = supabase.storage
      .from('project-documents')
      .getPublicUrl(data.path);

    return {
      id: crypto.randomUUID(),
      name: file.name,
      url: urlData.publicUrl,
      type: config.uploadType,
      uploaded_at: new Date().toISOString(),
    };
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setUploading(true);

    try {
      const uploadPromises = Array.from(files).map((file) => uploadFile(file));
      const results = await Promise.all(uploadPromises);
      const successfulUploads = results.filter((r): r is ProjectDocument => r !== null);

      if (successfulUploads.length > 0) {
        const updatedDocs = [...documents, ...successfulUploads];
        onDocumentsChange(updatedDocs);
        toast.success(`${successfulUploads.length} file(s) uploaded`);
      }
    } catch (error) {
      logger.error('Error uploading files:', error);
      toast.error('Failed to upload files');
    } finally {
      setUploading(false);
    }
  };

  const removeDocument = (id: string) => {
    const updatedDocs = documents.filter((doc) => doc.id !== id);
    onDocumentsChange(updatedDocs);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Icon className="h-5 w-5" />
          {config.title}
        </CardTitle>
        <CardDescription>{documents.length} document(s)</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Upload button */}
        <div className="border-2 border-dashed rounded-lg p-4 text-center">
          <p className="text-xs text-muted-foreground mb-3">
            {getFileTypeDescription(config.category)}
          </p>
          <Button variant="outline" size="sm" disabled={uploading} asChild>
            <label className="cursor-pointer">
              {uploading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 mr-2" />
              )}
              Upload {config.title}
              <input
                type="file"
                className="hidden"
                accept={config.accept}
                multiple
                onChange={(e) => handleFileUpload(e.target.files)}
              />
            </label>
          </Button>
        </div>

        {/* Document list */}
        <div className="space-y-2">
          {documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">No {type} uploaded</p>
          ) : (
            documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors group"
              >
                <Icon className="h-5 w-5 text-muted-foreground shrink-0" />
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm truncate flex-1 hover:underline"
                >
                  {doc.name}
                </a>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1 hover:bg-muted rounded"
                  >
                    <ExternalLink className="h-4 w-4 text-muted-foreground" />
                  </a>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => removeDocument(doc.id)}
                  >
                    <X className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
