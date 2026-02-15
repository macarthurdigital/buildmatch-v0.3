'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Briefcase, FolderOpen, ChevronRight, Loader2 } from 'lucide-react';
import { TRADE_TYPE_LABELS } from '@/lib/types';
import { logger } from '@/lib/logger';
import JobDepository from '@/components/jobs/JobDepository';

interface AcceptedJob {
  id: string;
  title: string;
  trade_type: string;
  builder_name: string;
  company_name: string | null;
}

export default function SubcontractorDocuments() {
  const { profile } = useAuth();
  const [jobs, setJobs] = useState<AcceptedJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  useEffect(() => {
    if (profile) fetchAcceptedJobs();
  }, [profile]);

  const fetchAcceptedJobs = async () => {
    if (!profile) return;
    try {
      const { data, error } = await supabase
        .from('bids')
        .select('job_id, job:jobs!inner(id, title, trade_type, status, builder:profiles!jobs_builder_id_fkey(full_name, company_name))')
        .eq('subcontractor_id', profile.id)
        .eq('status', 'accepted')
        .in('job.status', ['in_progress', 'completed']);

      if (error) throw error;

      const mapped = (data || []).map((b: any) => ({
        id: b.job.id,
        title: b.job.title,
        trade_type: b.job.trade_type,
        builder_name: b.job.builder?.full_name || 'Unknown',
        company_name: b.job.builder?.company_name || null,
      }));
      setJobs(mapped);
    } catch (error) {
      logger.error('Error fetching accepted jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PortalLayout type="subcontractor">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Document Depository</h1>
          <p className="text-muted-foreground">
            Manage your documents for each job
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : jobs.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <FolderOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No active jobs with documents yet.</p>
              <p className="text-sm text-muted-foreground mt-1">
                Once you have accepted jobs, your document depositories will appear here.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => (
              <div key={job.id}>
                <Card
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setExpandedJobId(expandedJobId === job.id ? null : job.id)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">{job.title}</h3>
                        <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                          <span>{TRADE_TYPE_LABELS[job.trade_type as keyof typeof TRADE_TYPE_LABELS] || job.trade_type}</span>
                          <span>•</span>
                          <span>{job.company_name || job.builder_name}</span>
                        </div>
                      </div>
                      <ChevronRight className={`h-5 w-5 text-muted-foreground transition-transform ${expandedJobId === job.id ? 'rotate-90' : ''}`} />
                    </div>
                  </CardContent>
                </Card>
                {expandedJobId === job.id && (
                  <div className="mt-2 ml-2">
                    <JobDepository jobId={job.id} ownerType="subcontractor" />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
