import { useState, useEffect, useRef, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { projectKeys } from "@/lib/query-keys";
import { useAuth } from "@/hooks/useAuth";
import { useSignedUrlCached } from "@/hooks/useSignedUrlCached";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FileText, Image, Calendar, ExternalLink, FolderOpen, X, Loader2, Receipt, FileCheck, Upload, RotateCw } from 'lucide-react';
import { format } from 'date-fns';
import { logger } from '@/lib/logger';
import { toast } from "sonner";
import { validateFile } from '@/lib/fileValidation';

const STORAGE_URL_PATTERN = /\/storage\/v1\/object\/public\//;
const STALE_TIME_MS = 60 * 1000;

interface JobDocumentAssignment {
  id: string;
  job_id: string;
  document_id: string;
  document_name: string;
  document_url: string;
  document_type: string;
  assigned_at: string;
}

interface JobDocumentsSectionProps {
  jobId: string;
  isBuilder: boolean;
  onRefresh?: () => void;
}

const typeConfig: Record<string, { icon: typeof FileText; label: string; color: string }> = {
  plan: { icon: FileText, label: 'Plan', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' },
  schedule: { icon: Calendar, label: 'Schedule', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400' },
  photo: { icon: Image, label: 'Photo', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400' },
  invoice: { icon: Receipt, label: 'Invoice', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400' },
  contract: { icon: FileCheck, label: 'Contract', color: 'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-400' },
};

const tabDefinitions = [
  { key: 'plan', label: 'Plans', icon: FileText },
  { key: 'photo', label: 'Photos', icon: Image },
  { key: 'schedule', label: 'Schedules', icon: Calendar },
  { key: 'contract', label: 'Contracts', icon: FileCheck },
  { key: 'invoice', label: 'Invoices', icon: Receipt },
];

function DocumentLink({
  url,
  className,
  children,
}: {
  url: string;
  className?: string;
  children: ReactNode;
}) {
  const isStorageUrl = STORAGE_URL_PATTERN.test(url);
  const { signedUrl } = useSignedUrlCached(isStorageUrl ? url : null);
  const href = isStorageUrl ? (signedUrl ?? url) : url;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

function DocumentList({
  documents,
  isBuilder,
  removing,
  onRemove,
}: {
  documents: JobDocumentAssignment[];
  isBuilder: boolean;
  removing: string | null;
  onRemove: (doc: JobDocumentAssignment) => void;
}) {
  if (documents.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">
        No documents in this category
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {documents.map(doc => {
        const config = typeConfig[doc.document_type] || typeConfig.plan;
        const Icon = config.icon;

        return (
          <div
            key={doc.id}
            className="flex items-center gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors group"
          >
            <Icon className="h-5 w-5 text-muted-foreground shrink-0" />
            <div className="flex-1 min-w-0">
              <DocumentLink
                url={doc.document_url}
                className="text-sm font-medium truncate block hover:underline"
              >
                {doc.document_name}
              </DocumentLink>
              <p className="text-xs text-muted-foreground">
                Added {format(new Date(doc.assigned_at), 'dd MMM yyyy, h:mm a')}
              </p>
            </div>
            <DocumentLink
              url={doc.document_url}
              className="p-1 hover:bg-muted rounded shrink-0"
            >
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </DocumentLink>
            {isBuilder && doc.document_type !== 'contract' && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                disabled={removing === doc.id}
                onClick={() => onRemove(doc)}
              >
                {removing === doc.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <X className="h-4 w-4 text-destructive" />
                )}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function JobDocumentsSection({ jobId, isBuilder, onRefresh }: JobDocumentsSectionProps) {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  const [removing, setRemoving] = useState<string | null>(null);
  const [deleteConfirmDoc, setDeleteConfirmDoc] = useState<JobDocumentAssignment | null>(null);
  const [activeTab, setActiveTab] = useState('plan');
  const [uploading, setUploading] = useState(false);
  const [revisionDialogOpen, setRevisionDialogOpen] = useState(false);
  const [revisionTargetId, setRevisionTargetId] = useState<string | null>(null);
  const [revisionFile, setRevisionFile] = useState<File | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const revisionInputRef = useRef<HTMLInputElement>(null);

  const { data: documents = [], isLoading: loading } = useQuery({
    queryKey: projectKeys.jobDocumentAssignments(jobId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('job_document_assignments')
        .select('*')
        .eq('job_id', jobId)
        .order('assigned_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!jobId,
    staleTime: STALE_TIME_MS,
  });

  // Sync active tab to first category with documents when job or data changes
  useEffect(() => {
    if (documents.length === 0) return;
    const firstWithDocs = tabDefinitions.find(t =>
      documents.some(d => d.document_type === t.key)
    )?.key ?? 'plan';
    setActiveTab(firstWithDocs);
  }, [jobId, documents]);

  const handleRemove = async (assignmentId: string) => {
    setRemoving(assignmentId);
    try {
      const { error } = await supabase
        .from('job_document_assignments')
        .delete()
        .eq('id', assignmentId);

      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: projectKeys.jobDocumentAssignments(jobId) });
      toast.success('Document removed from job');
      onRefresh?.();
    } catch (error) {
      logger.error('Error removing document assignment:', error);
      toast.error('Failed to remove document');
    } finally {
      setRemoving(null);
    }
  };

  const uploadFileToStorage = async (file: File): Promise<string | null> => {
    if (!user) return null;
    const validation = validateFile(file, 'documents');
    if (!validation.valid) {
      toast.error(validation.error ?? 'Invalid file');
      return null;
    }
    const ext = file.name.split('.').pop() ?? 'pdf';
    const path = `${user.id}/job-${jobId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { data, error } = await supabase.storage
      .from('project-documents')
      .upload(path, file);
    if (error) {
      logger.error('Error uploading file:', error);
      toast.error('Failed to upload file');
      return null;
    }
    const { data: urlData } = supabase.storage
      .from('project-documents')
      .getPublicUrl(data.path);
    return urlData.publicUrl;
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length || !profile) return;
    const docType = activeTab === 'contract' ? 'plan' : activeTab;
    setUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const url = await uploadFileToStorage(file);
        if (url) {
          const { error } = await supabase.from('job_document_assignments').insert({
            job_id: jobId,
            document_id: crypto.randomUUID(),
            document_name: file.name,
            document_url: url,
            document_type: docType,
            assigned_by: profile.id,
          });
          if (error) throw error;
          toast.success(`"${file.name}" added`);
        }
      }
      queryClient.invalidateQueries({ queryKey: projectKeys.jobDocumentAssignments(jobId) });
      onRefresh?.();
    } catch (err) {
      logger.error('Error adding document:', err);
      toast.error('Failed to add document');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const openRevisionDialog = () => {
    setRevisionTargetId(documents[0]?.id ?? null);
    setRevisionFile(null);
    revisionInputRef.current?.click();
  };

  const handleRevisionFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setRevisionFile(file);
      setRevisionDialogOpen(true);
    }
    e.target.value = '';
  };

  const submitRevision = async () => {
    if (!revisionFile || !revisionTargetId || !profile) return;
    const target = documents.find((d) => d.id === revisionTargetId);
    if (!target) return;
    setUploading(true);
    try {
      const url = await uploadFileToStorage(revisionFile);
      if (!url) return;
      const { error } = await supabase
        .from('job_document_assignments')
        .update({ document_name: revisionFile.name, document_url: url })
        .eq('id', revisionTargetId);
      if (error) throw error;
      toast.success('Revision uploaded');
      queryClient.invalidateQueries({ queryKey: projectKeys.jobDocumentAssignments(jobId) });
      onRefresh?.();
      setRevisionDialogOpen(false);
      setRevisionFile(null);
      setRevisionTargetId(null);
    } catch (err) {
      logger.error('Error uploading revision:', err);
      toast.error('Failed to upload revision');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-6 flex items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  // Group documents by type
  const grouped: Record<string, JobDocumentAssignment[]> = {};
  for (const tab of tabDefinitions) {
    grouped[tab.key] = documents.filter(d => d.document_type === tab.key);
  }

  return (
    <>
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <FolderOpen className="h-5 w-5" />
              Project Documents{documents.length > 0 ? ` (${documents.length})` : ''}
            </CardTitle>
            <CardDescription>
              Documents and files for this job
            </CardDescription>
          </div>
          {isBuilder && (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="default"
                size="sm"
                disabled={uploading}
                onClick={() => uploadInputRef.current?.click()}
              >
                <Upload className="h-4 w-4 shrink-0" />
                Upload
              </Button>
              <input
                ref={uploadInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.dwg,.jpg,.jpeg,.png,.webp,.gif,.xlsx,.xls"
                multiple
                onChange={handleUpload}
              />
              {documents.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={uploading}
                  onClick={openRevisionDialog}
                >
                  <RotateCw className="h-4 w-4 shrink-0" />
                  New Revision
                </Button>
              )}
              <input
                ref={revisionInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.dwg,.jpg,.jpeg,.png,.webp,.gif,.xlsx,.xls"
                onChange={handleRevisionFileSelect}
              />
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          {/* Mobile: dropdown */}
          <div className="w-full sm:hidden">
            <Select value={activeTab} onValueChange={setActiveTab}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                {tabDefinitions.map(tab => {
                  const count = grouped[tab.key].length;
                  return (
                    <SelectItem key={tab.key} value={tab.key}>
                      {tab.label}
                      {count > 0 ? ` (${count})` : ''}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          {/* Desktop: tab list */}
          <TabsList className="mt-3 hidden w-full grid-cols-5 sm:mt-0 sm:grid">
            {tabDefinitions.map(tab => {
              const count = grouped[tab.key].length;
              const Icon = tab.icon;
              return (
                <TabsTrigger key={tab.key} value={tab.key} className="text-xs gap-1">
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                  {count > 0 && (
                    <Badge variant="secondary" className="ml-1 h-4 min-w-4 px-1 text-[10px]">
                      {count}
                    </Badge>
                  )}
                </TabsTrigger>
              );
            })}
          </TabsList>
          {tabDefinitions.map(tab => (
            <TabsContent key={tab.key} value={tab.key} className="mt-3">
              <DocumentList
                documents={grouped[tab.key]}
                isBuilder={isBuilder}
                removing={removing}
                onRemove={setDeleteConfirmDoc}
              />
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>

      <AlertDialog open={!!deleteConfirmDoc} onOpenChange={(open) => { if (!open) setDeleteConfirmDoc(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Document</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove &quot;{deleteConfirmDoc?.document_name}&quot; from this job? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteConfirmDoc) {
                  handleRemove(deleteConfirmDoc.id);
                  setDeleteConfirmDoc(null);
                }
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={revisionDialogOpen} onOpenChange={setRevisionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New revision</DialogTitle>
            <DialogDescription>
              Replace an existing document with an updated file. Select which document to replace.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <label className="text-sm font-medium">Replace document</label>
            <Select
              value={revisionTargetId ?? ''}
              onValueChange={(v) => setRevisionTargetId(v || null)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select document" />
              </SelectTrigger>
              <SelectContent>
                {documents.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.document_name} ({typeConfig[d.document_type]?.label ?? d.document_type})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {revisionFile && (
              <p className="text-sm text-muted-foreground">
                New file: {revisionFile.name}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevisionDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={submitRevision}
              disabled={!revisionFile || !revisionTargetId || uploading}
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Upload revision'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
