import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useProjectReports } from '@/hooks/useProjectReports';
import { projectKeys } from '@/lib/query-keys';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { format, startOfMonth } from 'date-fns';
import {
  FileText, Plus, Share2, Eye, Loader2,
} from 'lucide-react';
import GenerateReportDialog from './GenerateReportDialog';

interface ProjectReportTabProps {
  projectId: string;
  projectName: string;
}

export default function ProjectReportTab({ projectId, projectName }: ProjectReportTabProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const { data: reports = [], isLoading: loading } = useProjectReports(projectId);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<Date>(startOfMonth(new Date()));

  const handleCopyShareLink = (token: string) => {
    const url = `${window.location.origin}/report/${token}`;
    navigator.clipboard.writeText(url);
    toast.success('Report link copied to clipboard');
  };

  const handlePublish = async (reportId: string) => {
    try {
      const { error } = await supabase
        .from('project_reports')
        .update({ status: 'published' })
        .eq('id', reportId);
      if (error) throw error;
      toast.success('Report published');
      queryClient.invalidateQueries({ queryKey: projectKeys.reports(projectId) });
    } catch (err) {
      toast.error('Failed to publish report');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-w-0 max-w-full space-y-4 overflow-x-hidden">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground min-w-0">
          Generate professional status reports to share with your clients.
        </p>
        <Button onClick={() => setGenerateOpen(true)} className="shrink-0 w-full sm:w-auto">
          <Plus className="h-4 w-4 mr-2" />
          Generate Report
        </Button>
      </div>

      {reports.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground mb-2">No reports yet</p>
            <p className="text-sm text-muted-foreground">
              Generate your first project status report to share with your client.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => {
            const data = report.report_data as any;
            return (
              <Card key={report.id} className="hover:shadow-md transition-shadow min-w-0">
                <CardContent className="p-4">
                  <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex min-w-0 flex-wrap items-center gap-2">
                        <FileText className="h-4 w-4 text-primary shrink-0" />
                        <h3 className="font-semibold text-sm min-w-0 truncate">
                          {format(new Date(report.report_month), 'MMMM yyyy')} Report
                        </h3>
                        <Badge
                          variant="outline"
                          className={
                            report.status === 'published'
                              ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400'
                          }
                        >
                          {report.status}
                        </Badge>
                        <Badge variant="outline" className="text-xs shrink-0">
                          {report.generated_type}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {data?.totalBudget != null && (
                          <span>Budget: ${Number(data.totalBudget).toLocaleString()}</span>
                        )}
                        {data?.totalSpent != null && (
                          <span>Spent: ${Number(data.totalSpent).toLocaleString()}</span>
                        )}
                        {data?.photoCount != null && (
                          <span>{data.photoCount} photos</span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {report.status === 'draft' && (
                        <Button size="sm" variant="outline" onClick={() => handlePublish(report.id)}>
                          Publish
                        </Button>
                      )}
                      {report.status === 'published' && report.share_token && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCopyShareLink(report.share_token!)}
                        >
                          <Share2 className="h-3.5 w-3.5 mr-1" />
                          Share
                        </Button>
                      )}
                      {report.share_token && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => window.open(`/report/${report.share_token}`, '_blank')}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {profile && (
        <GenerateReportDialog
          open={generateOpen}
          onOpenChange={setGenerateOpen}
          projectId={projectId}
          projectName={projectName}
          createdBy={profile.id}
          onGenerated={() =>
            queryClient.invalidateQueries({ queryKey: projectKeys.reports(projectId) })
          }
        />
      )}
    </div>
  );
}
