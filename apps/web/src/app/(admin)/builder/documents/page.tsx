'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent } from '@/components/ui/card';
import { FolderOpen, Loader2 } from 'lucide-react';
import { logger } from '@/lib/logger';
import type { ProjectDocument } from '@/lib/projectTypes';
import { toast } from 'sonner';
import { BuilderDocumentsAccordion, type ProjectWithJobs } from '@/components/documents/BuilderDocumentsAccordion';

export default function BuilderDocuments() {
  const { profile } = useAuth();
  const [projects, setProjects] = useState<ProjectWithJobs[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile) fetchProjects();
  }, [profile]);

  const fetchProjects = async () => {
    if (!profile) return;
    try {
      const { data: projectsData, error: pErr } = await supabase
        .from('builder_projects')
        .select('id, name, address, plans, schedules, photos')
        .eq('builder_id', profile.id)
        .order('name');

      if (pErr) throw pErr;

      const { data: jobsData, error: jErr } = await supabase
        .from('jobs')
        .select('id, title, trade_type, project_id')
        .eq('builder_id', profile.id)
        .in('status', ['in_progress', 'completed', 'open'])
        .not('project_id', 'is', null);

      if (jErr) throw jErr;

      const mapped: ProjectWithJobs[] = (projectsData || []).map(p => ({
        id: p.id,
        name: p.name,
        address: p.address || '',
        plans: (p.plans as unknown as ProjectDocument[]) || [],
        schedules: (p.schedules as unknown as ProjectDocument[]) || [],
        photos: (p.photos as unknown as ProjectDocument[]) || [],
        jobs: (jobsData || [])
          .filter((j: any) => j.project_id === p.id)
          .map((j: any) => ({ id: j.id, title: j.title, trade_type: j.trade_type })),
      }));

      setProjects(mapped);
    } catch (error) {
      logger.error('Error fetching builder projects for documents:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateProjectDocs = async (
    projectId: string,
    field: 'plans' | 'schedules' | 'photos',
    docs: ProjectDocument[],
  ) => {
    try {
      const { error } = await supabase
        .from('builder_projects')
        .update({ [field]: docs as any, updated_at: new Date().toISOString() })
        .eq('id', projectId);

      if (error) throw error;

      setProjects(prev =>
        prev.map(p => (p.id === projectId ? { ...p, [field]: docs } : p)),
      );
    } catch (error) {
      logger.error('Error updating project documents:', error);
      toast.error('Failed to save documents');
    }
  };

  return (
    <div className="min-w-0">
      <div className="mx-auto w-full max-w-6xl space-y-6 p-6">
        <div>
          <h1 className="text-2xl font-bold">Document Depository</h1>
          <p className="text-muted-foreground">
            Manage general project documents and job-specific files
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : projects.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <FolderOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
              <p className="text-muted-foreground">No projects yet.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Once you have projects, your document depositories will appear here.
              </p>
            </CardContent>
          </Card>
        ) : (
          <BuilderDocumentsAccordion
            projects={projects}
            onUpdateProjectDocs={updateProjectDocs}
          />
        )}
      </div>
    </div>
  );
}
