import { useState, useCallback, useRef, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useAuth } from "@/hooks/useAuth";
import { depotKeys } from "@/lib/query-keys";
import { useSignedUrlCached } from "@/hooks/useSignedUrlCached";

/** Depot tables exist in DB but are not in generated Supabase types; use untyped client for them. */
const depot = supabase as unknown as SupabaseClient;
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FolderOpen, FileText, Upload, FolderPlus, Trash2, ArrowLeft, Loader2, MoreHorizontal, File } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { format } from 'date-fns';
import { logger } from '@/lib/logger';
import { toast } from 'sonner';
import { validateFile } from '@/lib/fileValidation';

interface DepotFolder {
  id: string;
  job_id: string;
  name: string;
  parent_folder_id: string | null;
  created_by: string;
  owner_type: string;
  created_at: string;
}

interface DepotFile {
  id: string;
  job_id: string;
  folder_id: string | null;
  name: string;
  url: string;
  file_size: number | null;
  file_type: string | null;
  uploaded_by: string;
  owner_type: string;
  created_at: string;
}

interface JobDepositoryProps {
  jobId: string;
  ownerType: 'builder' | 'subcontractor';
}

function formatFileSize(bytes: number | null): string {
  if (!bytes) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const STORAGE_URL_PATTERN = /\/storage\/v1\/object\/public\//;
const STALE_TIME_MS = 60 * 1000;

function DepotFileLink({ file }: { file: DepotFile }) {
  const isStorageUrl = STORAGE_URL_PATTERN.test(file.url);
  const { signedUrl } = useSignedUrlCached(isStorageUrl ? file.url : null);
  const href = isStorageUrl ? (signedUrl ?? file.url) : file.url;
  const Icon = file.file_type?.startsWith("image/") ? File : FileText;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-w-0 items-center gap-2 hover:underline"
    >
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="truncate font-medium">{file.name}</span>
    </a>
  );
}

export default function JobDepository({ jobId, ownerType }: JobDepositoryProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState<{ id: string | null; name: string }[]>([{ id: null, name: 'Root' }]);
  const [uploading, setUploading] = useState(false);
  const [showNewFolderDialog, setShowNewFolderDialog] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'file' | 'folder'; id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const hasEnsuredDefaults = useRef(false);
  const [defaultsReady, setDefaultsReady] = useState(false);

  const DEFAULT_FOLDERS: Record<string, string[]> = {
    builder: [
      'Contracts & Agreements',
      'Invoices & Payments',
      'Plans & Drawings',
      'Safety & Compliance',
      'Client Reports',
    ],
    subcontractor: [
      'Contracts & Agreements',
      'Invoices & Payments',
      'Plans & Drawings',
      'Safety & Compliance',
      'Timesheets',
    ],
  };

  const ensureDefaultFolders = useCallback(async () => {
    if (!profile || hasEnsuredDefaults.current) return;
    hasEnsuredDefaults.current = true;
    try {
      const { data: existing } = await depot
        .from('job_depot_folders')
        .select('name')
        .eq('job_id', jobId)
        .eq('owner_type', ownerType)
        .is('parent_folder_id', null);

      const existingNames = new Set((existing || []).map(f => f.name));
      const defaults = DEFAULT_FOLDERS[ownerType] || [];
      const missing = defaults.filter(name => !existingNames.has(name));

      if (missing.length > 0) {
        const rows = missing.map(name => ({
          job_id: jobId,
          name,
          parent_folder_id: null,
          created_by: profile.id,
          owner_type: ownerType,
        }));
        await depot.from('job_depot_folders').insert(rows);
      }
    } catch (error) {
      logger.error('Error creating default folders:', error);
      hasEnsuredDefaults.current = false;
    }
  }, [jobId, ownerType, profile]);

  useEffect(() => {
    hasEnsuredDefaults.current = false;
    setDefaultsReady(false);
  }, [jobId, ownerType]);

  useEffect(() => {
    if (!profile?.id) return;
    let cancelled = false;
    ensureDefaultFolders().then(() => {
      if (!cancelled) setDefaultsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [ensureDefaultFolders, profile?.id]);

  const { data: contentsData, isLoading: loading } = useQuery({
    queryKey: depotKeys.contents(jobId, ownerType, currentFolderId),
    queryFn: async (): Promise<{ folders: DepotFolder[]; files: DepotFile[] }> => {
      let foldersQuery = depot
        .from("job_depot_folders")
        .select("*")
        .eq("job_id", jobId)
        .eq("owner_type", ownerType)
        .order("name");
      let filesQuery = depot
        .from("job_depot_files")
        .select("*")
        .eq("job_id", jobId)
        .eq("owner_type", ownerType)
        .order("name");
      if (currentFolderId) {
        foldersQuery = foldersQuery.eq("parent_folder_id", currentFolderId);
        filesQuery = filesQuery.eq("folder_id", currentFolderId);
      } else {
        foldersQuery = foldersQuery.is("parent_folder_id", null);
        filesQuery = filesQuery.is("folder_id", null);
      }
      const [foldersRes, filesRes] = await Promise.all([foldersQuery, filesQuery]);
      const rawFolders = (foldersRes.data || []) as DepotFolder[];
      const rawFiles = (filesRes.data || []) as DepotFile[];
      const folderKey = (f: DepotFolder) => `${f.parent_folder_id ?? "root"}-${f.name}`;
      const seen = new Set<string>();
      const uniqueFolders = rawFolders.filter((f) => {
        const k = folderKey(f);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      return { folders: uniqueFolders, files: rawFiles };
    },
    enabled: !!jobId && defaultsReady,
    staleTime: STALE_TIME_MS,
  });

  const folders = contentsData?.folders ?? [];
  const files = contentsData?.files ?? [];

  const invalidateContents = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: depotKeys.contents(jobId, ownerType, currentFolderId) });
  }, [queryClient, jobId, ownerType, currentFolderId]);

  const navigateToFolder = (folderId: string, folderName: string) => {
    setCurrentFolderId(folderId);
    setFolderPath(prev => [...prev, { id: folderId, name: folderName }]);
  };

  const navigateBack = (targetIndex: number) => {
    const newPath = folderPath.slice(0, targetIndex + 1);
    setFolderPath(newPath);
    setCurrentFolderId(newPath[newPath.length - 1].id);
  };

  const handleCreateFolder = async () => {
    if (!profile || !newFolderName.trim()) return;
    setCreatingFolder(true);
    try {
      const { error } = await depot.from('job_depot_folders').insert({
        job_id: jobId,
        name: newFolderName.trim(),
        parent_folder_id: currentFolderId,
        created_by: profile.id,
        owner_type: ownerType,
      });
      if (error) throw error;
      toast.success('Folder created');
      setNewFolderName('');
      setShowNewFolderDialog(false);
      invalidateContents();
    } catch (error) {
      logger.error('Error creating folder:', error);
      toast.error('Failed to create folder');
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!profile || !e.target.files?.length) return;
    const fileList = Array.from(e.target.files);

    for (const file of fileList) {
      const validation = validateFile(file, 'documents');
      if (!validation.valid) {
        toast.error(validation.error || 'Invalid file');
        return;
      }
    }

    setUploading(true);
    try {
      for (const file of fileList) {
        const filePath = `${profile.user_id}/${jobId}/${Date.now()}-${file.name}`;
        const { error: uploadError } = await supabase.storage
          .from('job-depot-files')
          .upload(filePath, file);
        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from('job-depot-files')
          .getPublicUrl(filePath);

        const { error: dbError } = await depot.from('job_depot_files').insert({
          job_id: jobId,
          folder_id: currentFolderId,
          name: file.name,
          url: urlData.publicUrl,
          file_size: file.size,
          file_type: file.type,
          uploaded_by: profile.id,
          owner_type: ownerType,
        });
        if (dbError) throw dbError;
      }
      toast.success(`${fileList.length} file(s) uploaded`);
      invalidateContents();
    } catch (error) {
      logger.error('Error uploading files:', error);
      toast.error('Failed to upload files');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'folder') {
        const { error } = await depot.from('job_depot_folders').delete().eq('id', deleteTarget.id);
        if (error) throw error;
      } else {
        const { error } = await depot.from('job_depot_files').delete().eq('id', deleteTarget.id);
        if (error) throw error;
      }
      toast.success(`${deleteTarget.type === 'folder' ? 'Folder' : 'File'} deleted`);
      setDeleteTarget(null);
      invalidateContents();
    } catch (error) {
      logger.error('Error deleting:', error);
      toast.error('Failed to delete');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Card className="min-w-0">
        <CardHeader>
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <FolderOpen className="h-5 w-5" />
                Document Depository
              </CardTitle>
              <CardDescription>
                Manage files and folders for this job
              </CardDescription>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowNewFolderDialog(true)}
              >
                <FolderPlus className="h-4 w-4 mr-1" />
                New Folder
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={() => document.getElementById(`depot-upload-${ownerType}`)?.click()}
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4 mr-1" />
                )}
                Upload Files
              </Button>
              <input
                id={`depot-upload-${ownerType}`}
                type="file"
                multiple
                className="hidden"
                onChange={handleUploadFiles}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Breadcrumb navigation */}
          {folderPath.length > 1 && (
            <div className="flex items-center gap-1 mb-3 text-sm">
              {folderPath.map((crumb, index) => (
                <span key={index} className="flex items-center gap-1">
                  {index > 0 && <span className="text-muted-foreground">/</span>}
                  <button
                    onClick={() => navigateBack(index)}
                    className={`hover:underline ${index === folderPath.length - 1 ? 'font-medium text-foreground' : 'text-muted-foreground'}`}
                  >
                    {crumb.name}
                  </button>
                </span>
              ))}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : folders.length === 0 && files.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No files or folders yet. Create a folder or upload files to get started.
            </p>
          ) : (
            <div className="min-w-0 overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-0 w-[40%] sm:w-[40%]">Name</TableHead>
                    <TableHead className="hidden sm:table-cell">Type</TableHead>
                    <TableHead className="hidden sm:table-cell">Size</TableHead>
                    <TableHead className="hidden sm:table-cell">Created At</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {folders.map(folder => (
                    <TableRow
                      key={folder.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => navigateToFolder(folder.id, folder.name)}
                    >
                      <TableCell className="min-w-0">
                        <div className="flex min-w-0 items-center gap-2">
                          <FolderOpen className="h-4 w-4 shrink-0 text-accent-foreground" />
                          <span className="truncate font-medium">{folder.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground sm:table-cell">Folder</TableCell>
                      <TableCell className="hidden text-muted-foreground sm:table-cell">-</TableCell>
                      <TableCell className="hidden text-muted-foreground text-sm sm:table-cell">
                        {format(new Date(folder.created_at), 'dd/MM/yy h:mm a')}
                      </TableCell>
                      <TableCell className="w-10">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
                            <Button variant="ghost" size="sm" className="h-7 w-7 shrink-0 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={e => {
                                e.stopPropagation();
                                setDeleteTarget({ type: 'folder', id: folder.id, name: folder.name });
                              }}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete Folder
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                  {files.map(file => (
                      <TableRow key={file.id}>
                        <TableCell className="min-w-0">
                          <DepotFileLink file={file} />
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground sm:table-cell">File</TableCell>
                        <TableCell className="hidden text-muted-foreground sm:table-cell">
                          {formatFileSize(file.file_size)}
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground text-sm sm:table-cell">
                          {format(new Date(file.created_at), 'dd/MM/yy h:mm a')}
                        </TableCell>
                        <TableCell className="w-10">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-7 w-7 shrink-0 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() => setDeleteTarget({ type: 'file', id: file.id, name: file.name })}
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete File
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* New Folder Dialog */}
      <Dialog open={showNewFolderDialog} onOpenChange={setShowNewFolderDialog}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>New Folder</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Folder name"
            value={newFolderName}
            onChange={e => setNewFolderName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleCreateFolder()}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewFolderDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateFolder} disabled={creatingFolder || !newFolderName.trim()}>
              {creatingFolder && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.type === 'folder' ? 'Folder' : 'File'}</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{deleteTarget?.name}&quot;?
              {deleteTarget?.type === 'folder' && ' All files and subfolders within will also be deleted.'}
              {' '}This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
