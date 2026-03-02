import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useJobDefects } from '@/hooks/useJobDefects';
import { jobKeys } from '@/lib/query-keys';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import DefectDetailSheet from './DefectDetailSheet';
import FeatureGate from '@/components/portal/FeatureGate';
import type { ProjectDefectRow } from '@/hooks/useProjectDefects';

const priorityBadge: Record<string, string> = {
  low: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  high: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  critical: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

const statusBadge: Record<string, string> = {
  open: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  in_progress: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  resolved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  closed: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400',
};

interface JobDefectsSectionProps {
  jobId: string;
}

export default function JobDefectsSection({ jobId }: JobDefectsSectionProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const { data: defects = [], isLoading } = useJobDefects(jobId);
  const [selectedDefect, setSelectedDefect] = useState<ProjectDefectRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Keep selectedDefect in sync when defects update from cache
  useEffect(() => {
    setSelectedDefect((prev) =>
      prev ? defects.find((d) => d.id === prev.id) ?? null : null
    );
  }, [defects]);

  const activeDefects = defects.filter((d) => d.status === 'open' || d.status === 'in_progress');

  if (isLoading || defects.length === 0) return null;

  return (
    <FeatureGate feature="defects">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Defects ({activeDefects.length} active)
          </CardTitle>
          <CardDescription>
            Defects assigned to this job from the project
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {defects.map((d) => (
            <div
              key={d.id}
              className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-accent/50 transition-colors"
              onClick={() => { setSelectedDefect(d); setDetailOpen(true); }}
            >
              <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm truncate">{d.title}</p>
                <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                  <span>{format(new Date(d.created_at), 'MMM d')}</span>
                  {d.assigned_to && d.assignee_name && (
                    <span>→ {d.assignee_name}</span>
                  )}
                </div>
              </div>
              <Badge className={`${priorityBadge[d.priority]} text-[10px]`}>{d.priority}</Badge>
              <Badge className={`${statusBadge[d.status]} text-[10px]`}>{d.status.replace('_', ' ')}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      <DefectDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        defect={selectedDefect}
        isBuilder={true}
        assigneeName={selectedDefect?.assignee_name ?? undefined}
        creatorName={selectedDefect?.creator_name ?? undefined}
        onUpdated={() =>
          queryClient.invalidateQueries({ queryKey: jobKeys.defects(jobId) })
        }
        jobs={[]}
      />
    </FeatureGate>
  );
}
