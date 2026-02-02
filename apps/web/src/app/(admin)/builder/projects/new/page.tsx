'use client'
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, Upload, FileText, Image, Calendar, X, Loader2 } from 'lucide-react';
import { AUSTRALIAN_STATES } from '@/lib/types';
import { type ProjectDocument } from '@/lib/projectTypes';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { validateFile, getFileTypeDescription } from '@/lib/fileValidation';

export default function NewProject() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [uploadingType, setUploadingType] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    address: '',
    suburb: '',
    state: '',
    site_access_details: '',
  });

  const [documents, setDocuments] = useState<{
    plans: ProjectDocument[];
    schedules: ProjectDocument[];
    photos: ProjectDocument[];
  }>({
    plans: [],
    schedules: [],
    photos: [],
  });

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const uploadFile = async (file: File, type: 'plan' | 'schedule' | 'photo') => {
    if (!user) return null;

    const validation = validateFile(file, type === 'photo' ? 'images' : 'documents');
    if (!validation.valid) {
      toast.error(validation.error || 'Invalid file');
      return null;
    }

    const fileExt = file.name.split('.').pop();
    const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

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
      type,
      uploaded_at: new Date().toISOString(),
    } as ProjectDocument;
  };

  const handleFileUpload = async (files: FileList | null, type: 'plan' | 'schedule' | 'photo') => {
    if (!files || files.length === 0) return;

    setUploadingType(type);
    const typeKey = type === 'plan' ? 'plans' : type === 'schedule' ? 'schedules' : 'photos';

    try {
      const uploadPromises = Array.from(files).map((file) => uploadFile(file, type));
      const results = await Promise.all(uploadPromises);
      const successfulUploads = results.filter((r): r is ProjectDocument => r !== null);

      if (successfulUploads.length > 0) {
        setDocuments((prev) => ({
          ...prev,
          [typeKey]: [...prev[typeKey], ...successfulUploads],
        }));
        toast.success(`${successfulUploads.length} file(s) uploaded`);
      }
    } catch (error) {
      logger.error('Error uploading files:', error);
      toast.error('Failed to upload files');
    } finally {
      setUploadingType(null);
    }
  };

  const removeDocument = (type: 'plans' | 'schedules' | 'photos', id: string) => {
    setDocuments((prev) => ({
      ...prev,
      [type]: prev[type].filter((doc) => doc.id !== id),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    if (!formData.name || !formData.address || !formData.suburb || !formData.state) {
      toast.error('Please fill in all required fields');
      return;
    }

    setLoading(true);

    try {
      // Use type assertion since table was just created
      const insertData = {
        builder_id: profile.id,
        name: formData.name,
        address: formData.address,
        suburb: formData.suburb,
        state: formData.state,
        site_access_details: formData.site_access_details || null,
        plans: documents.plans,
        schedules: documents.schedules,
        photos: documents.photos,
      };

      const { data, error } = await supabase
        .from('builder_projects')
        .insert(insertData as any)
        .select()
        .single();

      if (error) throw error;

      toast.success('Project created successfully!');
      router.push(`/builder/projects/${data.id}` as Parameters<typeof router.push>[0]);
    } catch (error) {
      logger.error('Error creating project:', error);
      toast.error('Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  const DocumentList = ({ type, docs }: { type: 'plans' | 'schedules' | 'photos'; docs: ProjectDocument[] }) => (
    <div className="space-y-2">
      {docs.map((doc) => (
        <div key={doc.id} className="flex items-center justify-between p-2 bg-muted rounded-md">
          <div className="flex items-center gap-2 min-w-0">
            {type === 'photos' ? (
              <Image className="h-4 w-4 shrink-0 text-muted-foreground" />
            ) : type === 'schedules' ? (
              <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
            ) : (
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
            <span className="text-sm truncate">{doc.name}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => removeDocument(type, doc.id)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
    </div>
  );

  return (
    <PortalLayout type="builder">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push('/builder/projects' as Parameters<typeof router.push>[0])}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Create New Project</h1>
            <p className="text-muted-foreground">Set up a new construction site to group your jobs</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <Card>
            <CardHeader>
              <CardTitle>Project Details</CardTitle>
              <CardDescription>Enter the basic information about your construction project</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Project Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Richmond Townhouses, Smith Renovation"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">Street Address *</Label>
                <Input
                  id="address"
                  placeholder="e.g., 42 Smith Street"
                  value={formData.address}
                  onChange={(e) => handleInputChange('address', e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="suburb">Suburb *</Label>
                  <Input
                    id="suburb"
                    placeholder="e.g., Richmond"
                    value={formData.suburb}
                    onChange={(e) => handleInputChange('suburb', e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="state">State *</Label>
                  <Select value={formData.state} onValueChange={(v) => handleInputChange('state', v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select state" />
                    </SelectTrigger>
                    <SelectContent>
                      {AUSTRALIAN_STATES.map((state) => (
                        <SelectItem key={state} value={state}>
                          {state}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="site_access_details">Site Access Details</Label>
                <Textarea
                  id="site_access_details"
                  placeholder="Entry codes, parking instructions, safety requirements, etc."
                  value={formData.site_access_details}
                  onChange={(e) => handleInputChange('site_access_details', e.target.value)}
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Project Documents</CardTitle>
              <CardDescription>Upload plans, schedules, and photos for this project. These can be attached to job posts.</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="plans">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="plans">Plans ({documents.plans.length})</TabsTrigger>
                  <TabsTrigger value="schedules">Schedules ({documents.schedules.length})</TabsTrigger>
                  <TabsTrigger value="photos">Photos ({documents.photos.length})</TabsTrigger>
                </TabsList>

                <TabsContent value="plans" className="space-y-4 mt-4">
                  <div className="border-2 border-dashed rounded-lg p-6 text-center">
                    <FileText className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground mb-2">
                      Upload architectural plans, engineering drawings, etc.
                    </p>
                    <p className="text-xs text-muted-foreground mb-4">
                      {getFileTypeDescription('documents')}
                    </p>
                    <Button type="button" variant="outline" disabled={uploadingType === 'plan'} asChild>
                      <label className="cursor-pointer">
                        {uploadingType === 'plan' ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4 mr-2" />
                        )}
                        Upload Plans
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.doc,.docx,.dwg"
                          multiple
                          onChange={(e) => handleFileUpload(e.target.files, 'plan')}
                        />
                      </label>
                    </Button>
                  </div>
                  <DocumentList type="plans" docs={documents.plans} />
                </TabsContent>

                <TabsContent value="schedules" className="space-y-4 mt-4">
                  <div className="border-2 border-dashed rounded-lg p-6 text-center">
                    <Calendar className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground mb-2">
                      Upload project timelines, Gantt charts, schedules
                    </p>
                    <p className="text-xs text-muted-foreground mb-4">
                      {getFileTypeDescription('documents')}
                    </p>
                    <Button type="button" variant="outline" disabled={uploadingType === 'schedule'} asChild>
                      <label className="cursor-pointer">
                        {uploadingType === 'schedule' ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4 mr-2" />
                        )}
                        Upload Schedules
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.doc,.docx,.xlsx,.xls"
                          multiple
                          onChange={(e) => handleFileUpload(e.target.files, 'schedule')}
                        />
                      </label>
                    </Button>
                  </div>
                  <DocumentList type="schedules" docs={documents.schedules} />
                </TabsContent>

                <TabsContent value="photos" className="space-y-4 mt-4">
                  <div className="border-2 border-dashed rounded-lg p-6 text-center">
                    <Image className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground mb-2">
                      Upload site photos for reference
                    </p>
                    <p className="text-xs text-muted-foreground mb-4">
                      {getFileTypeDescription('images')}
                    </p>
                    <Button type="button" variant="outline" disabled={uploadingType === 'photo'} asChild>
                      <label className="cursor-pointer">
                        {uploadingType === 'photo' ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4 mr-2" />
                        )}
                        Upload Photos
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          multiple
                          onChange={(e) => handleFileUpload(e.target.files, 'photo')}
                        />
                      </label>
                    </Button>
                  </div>
                  <DocumentList type="photos" docs={documents.photos} />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-4 mt-6">
            <Button type="button" variant="outline" onClick={() => router.push('/builder/projects' as Parameters<typeof router.push>[0])}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Project'
              )}
            </Button>
          </div>
        </form>
      </div>
    </PortalLayout>
  );
}
