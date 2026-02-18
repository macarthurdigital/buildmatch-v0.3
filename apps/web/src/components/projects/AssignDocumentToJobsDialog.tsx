"use client";

import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { ProjectDocument } from '@/lib/projectTypes';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Loader2, Briefcase } from 'lucide-react';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';

interface AssignDocumentToJobsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: ProjectDocument;
  projectId: string;
}

interface ProjectJob {
  id: string;
  title: string;
  status: string;
  trade_type: string;
}

export default function AssignDocumentToJobsDialog({
  open,
  onOpenChange,
  document,
  projectId,
}: AssignDocumentToJobsDialogProps) {
  const { profile } = useAuth();
  const [jobs, setJobs] = useState<ProjectJob[]>([]);
  const [assignedJobIds, setAssignedJobIds] = useState<Set<string>>(new Set());
  const [selectedJobIds, setSelectedJobIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && profile) {
      fetchJobsAndAssignments();
    }
  }, [open, profile, projectId, document.id]);

  const fetchJobsAndAssignments = async () => {
    setLoading(true);
    try {
      // Fetch jobs for this project
      const { data: jobsData, error: jobsError } = await supabase
        .from('jobs')
        .select('id, title, status, trade_type')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (jobsError) throw jobsError;
      setJobs(jobsData || []);

      // Fetch existing assignments for this document
      const { data: assignments, error: assignError } = await supabase
        .from('job_document_assignments')
        .select('job_id')
        .eq('document_id', document.id);

      if (assignError) throw assignError;

      const assigned = new Set((assignments || []).map(a => a.job_id));
      setAssignedJobIds(assigned);
      setSelectedJobIds(new Set(assigned));
    } catch (error) {
      logger.error('Error fetching jobs for document assignment:', error);
      toast.error('Failed to load jobs');
    } finally {
      setLoading(false);
    }
  };

  const toggleJob = (jobId: string) => {
    setSelectedJobIds(prev => {
      const next = new Set(prev);
      if (next.has(jobId)) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);

    try {
      // Determine what to add and remove
      const toAdd = [...selectedJobIds].filter(id => !assignedJobIds.has(id));
      const toRemove = [...assignedJobIds].filter(id => !selectedJobIds.has(id));

      // Remove unselected assignments
      if (toRemove.length > 0) {
        const { error: removeError } = await supabase
          .from('job_document_assignments')
          .delete()
          .eq('document_id', document.id)
          .in('job_id', toRemove);

        if (removeError) throw removeError;
      }

      // Add new assignments
      if (toAdd.length > 0) {
        const inserts = toAdd.map(jobId => ({
          job_id: jobId,
          document_id: document.id,
          document_name: document.name,
          document_url: document.url,
          document_type: document.type,
          assigned_by: profile.id,
        }));

        const { error: insertError } = await supabase
          .from('job_document_assignments')
          .insert(inserts);

        if (insertError) throw insertError;
      }

      const changeCount = toAdd.length + toRemove.length;
      if (changeCount > 0) {
        toast.success(`Document assignments updated`);
      }
      onOpenChange(false);
    } catch (error) {
      logger.error('Error saving document assignments:', error);
      toast.error('Failed to update assignments');
    } finally {
      setSaving(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      case 'in_progress': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      case 'completed': return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign to Jobs</DialogTitle>
          <DialogDescription>
            Select which jobs should have access to "{document.name}"
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="text-center py-8">
            <Briefcase className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No jobs in this project yet</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {jobs.map(job => (
              <label
                key={job.id}
                className="flex items-center gap-3 p-3 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
              >
                <Checkbox
                  checked={selectedJobIds.has(job.id)}
                  onCheckedChange={() => toggleJob(job.id)}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{job.title}</p>
                </div>
                <Badge variant="secondary" className={`text-xs ${getStatusColor(job.status)}`}>
                  {job.status.replace('_', ' ')}
                </Badge>
              </label>
            ))}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || loading}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
