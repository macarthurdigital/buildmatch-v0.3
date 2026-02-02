'use client'
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  ArrowLeft, Plus, MapPin, FolderOpen, Briefcase, ChevronRight, Building2 
} from 'lucide-react';
import { type BuilderProject, type ProjectDocument } from '@/lib/projectTypes';
import { type Job, TRADE_TYPE_LABELS, type JobStatus } from '@/lib/types';
import { format } from 'date-fns';
import { logger } from '@/lib/logger';
import { toast } from 'sonner';
import ProjectDocumentSection from '@/components/projects/ProjectDocumentSection';

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const router = useRouter();
  const [project, setProject] = useState<BuilderProject | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile && id) {
      fetchProjectData();
    }
  }, [profile, id]);

  const fetchProjectData = async () => {
    if (!profile || !id) return;

    try {
      // Fetch project
      const { data: projectData, error: projectError } = await supabase
        .from('builder_projects')
        .select('*')
        .eq('id', id)
        .eq('builder_id', profile.id)
        .single();

      if (projectError) throw projectError;

      setProject({
        ...projectData,
        status: projectData.status as 'active' | 'completed' | 'archived',
        plans: (Array.isArray(projectData.plans) ? projectData.plans : []) as unknown as ProjectDocument[],
        schedules: (Array.isArray(projectData.schedules) ? projectData.schedules : []) as unknown as ProjectDocument[],
        photos: (Array.isArray(projectData.photos) ? projectData.photos : []) as unknown as ProjectDocument[],
      } as BuilderProject);

      // Fetch jobs for this project
      const { data: jobsData, error: jobsError } = await supabase
        .from('jobs')
        .select('*')
        .eq('project_id', id)
        .order('created_at', { ascending: false });

      if (jobsError) throw jobsError;
      setJobs(jobsData as Job[]);
    } catch (error) {
      logger.error('Error fetching project:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadgeClasses = (status: JobStatus) => {
    switch (status) {
      case 'open':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      case 'in_progress':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      case 'completed':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400';
      case 'cancelled':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const updateProjectDocuments = async (
    type: 'plans' | 'schedules' | 'photos',
    documents: ProjectDocument[]
  ) => {
    if (!project) return;

    try {
      const { error } = await supabase
        .from('builder_projects')
        .update({ [type]: documents as any })
        .eq('id', project.id);

      if (error) throw error;

      setProject((prev) => (prev ? { ...prev, [type]: documents } : null));
    } catch (error) {
      logger.error('Error updating documents:', error);
      toast.error('Failed to update documents');
    }
  };

  if (loading) {
    return (
      <PortalLayout type="builder">
        <div className="space-y-6">
          <div className="h-8 w-48 bg-muted animate-pulse rounded" />
          <div className="h-64 bg-muted animate-pulse rounded-lg" />
        </div>
      </PortalLayout>
    );
  }

  if (!project) {
    return (
      <PortalLayout type="builder">
        <div className="text-center py-12">
          <Building2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-xl font-semibold mb-2">Project not found</h2>
          <p className="text-muted-foreground mb-4">This project doesn't exist or you don't have access to it.</p>
          <Button onClick={() => router.push('/builder/projects' as Parameters<typeof router.push>[0])}>Back to Projects</Button>
        </div>
      </PortalLayout>
    );
  }

  const activeJobs = jobs.filter((j) => j.status === 'open' || j.status === 'in_progress');
  const completedJobs = jobs.filter((j) => j.status === 'completed');

  return (
    <PortalLayout type="builder">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <Button variant="ghost" size="icon" onClick={() => router.push('/builder/projects' as Parameters<typeof router.push>[0])}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-3">
                <FolderOpen className="h-6 w-6 text-primary" />
                <h1 className="text-2xl font-bold text-foreground">{project.name}</h1>
                <Badge variant="default" className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                  {project.status}
                </Badge>
              </div>
              <div className="flex items-center gap-2 mt-2 text-muted-foreground">
                <MapPin className="h-4 w-4" />
                <span>{project.address}, {project.suburb}, {project.state}</span>
              </div>
            </div>
          </div>
          <Link href={`/builder/post-job?project=${project.id}`}>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Post Job to Project
            </Button>
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{jobs.length}</div>
              <p className="text-sm text-muted-foreground">Total Jobs</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{activeJobs.length}</div>
              <p className="text-sm text-muted-foreground">Active Jobs</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{completedJobs.length}</div>
              <p className="text-sm text-muted-foreground">Completed</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">
                {project.plans.length + project.schedules.length + project.photos.length}
              </div>
              <p className="text-sm text-muted-foreground">Documents</p>
            </CardContent>
          </Card>
        </div>

        {/* Site Access Details */}
        {project.site_access_details && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Site Access Details</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground whitespace-pre-wrap">{project.site_access_details}</p>
            </CardContent>
          </Card>
        )}

        {/* Tabs for Jobs and Documents */}
        <Tabs defaultValue="jobs">
          <TabsList>
            <TabsTrigger value="jobs">Jobs ({jobs.length})</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
          </TabsList>

          <TabsContent value="jobs" className="mt-6">
            {jobs.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground mb-4">No jobs posted for this project yet</p>
                  <Link href={`/builder/post-job?project=${project.id}`}>
                    <Button>Post Your First Job</Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {jobs.map((job) => (
                  <Link key={job.id} href={`/builder/jobs/${job.id}`}>
                    <Card className="hover:shadow-md transition-shadow cursor-pointer">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex items-center gap-3 mb-1">
                              <h3 className="font-semibold truncate">{job.title}</h3>
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusBadgeClasses(job.status)}`}>
                                {job.status.replace('_', ' ')}
                              </span>
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span>{TRADE_TYPE_LABELS[job.trade_type]}</span>
                              {job.start_date && (
                                <span>{format(new Date(job.start_date), 'MMM d, yyyy')}</span>
                              )}
                            </div>
                          </div>
                          <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="documents" className="mt-6">
            <div className="grid gap-6 md:grid-cols-3">
              <ProjectDocumentSection
                type="plans"
                documents={project.plans}
                onDocumentsChange={(docs) => updateProjectDocuments('plans', docs)}
                projectId={project.id}
              />
              <ProjectDocumentSection
                type="schedules"
                documents={project.schedules}
                onDocumentsChange={(docs) => updateProjectDocuments('schedules', docs)}
                projectId={project.id}
              />
              <ProjectDocumentSection
                type="photos"
                documents={project.photos}
                onDocumentsChange={(docs) => updateProjectDocuments('photos', docs)}
                projectId={project.id}
              />
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </PortalLayout>
  );
}
