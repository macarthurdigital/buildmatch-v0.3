'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent } from '@/components/ui/card';
import { FolderOpen, ChevronRight, ChevronDown, Loader2, Briefcase, FileText } from 'lucide-react';
import { logger } from '@/lib/logger';
import { TRADE_TYPE_LABELS } from '@/lib/types';
import JobDepository from '@/components/jobs/JobDepository';
import ProjectDocumentSection from '@/components/projects/ProjectDocumentSection';
import type { ProjectDocument } from '@/lib/projectTypes';
import { toast } from 'sonner';

interface ProjectWithJobs {
  id: string;
  name: string;
  address: string;
  plans: ProjectDocument[];
  schedules: ProjectDocument[];
  photos: ProjectDocument[];
  jobs: {
    id: string;
    title: string;
    trade_type: string;
  }[];
}

type ExpandedSection = 'general' | 'jobs' | null;

export default function BuilderDocuments() {
  const { profile } = useAuth();
  const [projects, setProjects] = useState<ProjectWithJobs[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<ExpandedSection>(null);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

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

  const toggleProject = (id: string) => {
    setExpandedProjectId(prev => prev === id ? null : id);
    setExpandedSection(null);
    setExpandedJobId(null);
  };

  const toggleSection = (section: ExpandedSection) => {
    setExpandedSection(prev => prev === section ? null : section);
    setExpandedJobId(null);
  };

  const updateProjectDocs = async (projectId: string, field: 'plans' | 'schedules' | 'photos', docs: ProjectDocument[]) => {
    try {
      const { error } = await supabase
        .from('builder_projects')
        .update({ [field]: docs as any, updated_at: new Date().toISOString() })
        .eq('id', projectId);

      if (error) throw error;

      setProjects(prev => prev.map(p =>
        p.id === projectId ? { ...p, [field]: docs } : p
      ));
    } catch (error) {
      logger.error('Error updating project documents:', error);
      toast.error('Failed to save documents');
    }
  };

  return (
    <div className="n">
      <div className="mx-auto w-full max-w-6xl space-y-6 p-6">
        <div>
          <h1 className="text-2xl font-bold">Document Depository</h1>
          <p className="text-muted-foreground">
            Manage general project documents and job-specific files
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : projects.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <FolderOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No projects yet.</p>
              <p className="text-sm text-muted-foreground mt-1">
                Once you have projects, your document depositories will appear here.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {projects.map(project => (
              <div key={project.id}>
                {/* Project header */}
                <Card
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => toggleProject(project.id)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <FolderOpen className="h-5 w-5 text-primary" />
                        <div>
                          <h3 className="font-semibold">{project.name}</h3>
                          {project.address && (
                            <p className="text-xs text-muted-foreground">{project.address}</p>
                          )}
                        </div>
                      </div>
                      {expandedProjectId === project.id
                        ? <ChevronDown className="h-5 w-5 text-muted-foreground" />
                        : <ChevronRight className="h-5 w-5 text-muted-foreground" />}
                    </div>
                  </CardContent>
                </Card>

                {expandedProjectId === project.id && (
                  <div className="mt-2 ml-4 space-y-2">
                    {/* General Documents folder */}
                    <Card
                      className="cursor-pointer hover:shadow-sm transition-shadow"
                      onClick={() => toggleSection('general')}
                    >
                      <CardContent className="p-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" />
                            <h4 className="font-medium text-sm">General Documents</h4>
                            <span className="text-xs text-muted-foreground">
                              (Site plans, schedules, photos — shared across all jobs)
                            </span>
                          </div>
                          {expandedSection === 'general'
                            ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                        </div>
                      </CardContent>
                    </Card>

                    {expandedSection === 'general' && (
                      <div className="ml-4 space-y-4 mt-2">
                        <ProjectDocumentSection
                          type="plans"
                          documents={project.plans}
                          onDocumentsChange={(docs) => updateProjectDocs(project.id, 'plans', docs)}
                          projectId={project.id}
                        />
                        <ProjectDocumentSection
                          type="schedules"
                          documents={project.schedules}
                          onDocumentsChange={(docs) => updateProjectDocs(project.id, 'schedules', docs)}
                          projectId={project.id}
                        />
                        <ProjectDocumentSection
                          type="photos"
                          documents={project.photos}
                          onDocumentsChange={(docs) => updateProjectDocs(project.id, 'photos', docs)}
                          projectId={project.id}
                        />
                      </div>
                    )}

                    {/* Jobs folder */}
                    <Card
                      className="cursor-pointer hover:shadow-sm transition-shadow"
                      onClick={() => toggleSection('jobs')}
                    >
                      <CardContent className="p-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Briefcase className="h-4 w-4 text-primary" />
                            <h4 className="font-medium text-sm">Jobs</h4>
                            <span className="text-xs text-muted-foreground">
                              ({project.jobs.length} job{project.jobs.length !== 1 ? 's' : ''})
                            </span>
                          </div>
                          {expandedSection === 'jobs'
                            ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                        </div>
                      </CardContent>
                    </Card>

                    {expandedSection === 'jobs' && (
                      <div className="ml-4 space-y-2 mt-2">
                        {project.jobs.length === 0 ? (
                          <p className="text-sm text-muted-foreground ml-2">No jobs in this project yet</p>
                        ) : (
                          project.jobs.map(job => (
                            <div key={job.id}>
                              <Card
                                className="cursor-pointer hover:shadow-sm transition-shadow"
                                onClick={() => setExpandedJobId(prev => prev === job.id ? null : job.id)}
                              >
                                <CardContent className="p-3">
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <h4 className="font-medium text-sm">{job.title}</h4>
                                      <span className="text-xs text-muted-foreground">
                                        {TRADE_TYPE_LABELS[job.trade_type as keyof typeof TRADE_TYPE_LABELS] || job.trade_type}
                                      </span>
                                    </div>
                                    {expandedJobId === job.id
                                      ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                      : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                                  </div>
                                </CardContent>
                              </Card>
                              {expandedJobId === job.id && (
                                <div className="mt-2 ml-2">
                                  <JobDepository jobId={job.id} ownerType="builder" />
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
