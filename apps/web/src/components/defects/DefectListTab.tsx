import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useProjectDefects } from '@/hooks/useProjectDefects';
import { useProjectSubcontractors } from '@/hooks/useProjectSubcontractors';
import { projectKeys } from '@/lib/query-keys';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { format } from 'date-fns';
import { AlertTriangle, Crosshair } from 'lucide-react';
import DefectPinDropper from './DefectPinDropper';
import DefectCreateDialog from './DefectCreateDialog';
import DefectDetailSheet from './DefectDetailSheet';
import type { ProjectDocument } from '@/lib/projectTypes';
import type { ProjectDefectRow } from '@/hooks/useProjectDefects';

interface DefectListTabProps {
  projectId: string;
  plans: ProjectDocument[];
  jobs: { id: string; title: string }[];
}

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

export default function DefectListTab({ projectId, plans, jobs }: DefectListTabProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const { data: defects = [], isLoading: loading } = useProjectDefects(projectId);
  const { data: subcontractors = [] } = useProjectSubcontractors(
    projectId,
    jobs.map((j) => j.id),
  );

  // Plan selection & pin mode
  const [selectedPlanUrl, setSelectedPlanUrl] = useState<string>(plans[0]?.url || '');
  const [currentPdfPage, setCurrentPdfPage] = useState(1);
  const [isDropMode, setIsDropMode] = useState(false);
  const [pendingPin, setPendingPin] = useState<{ x: number; y: number; page?: number } | null>(null);

  // Detail sheet
  const [selectedDefect, setSelectedDefect] = useState<ProjectDefectRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Filter
  const [statusFilter, setStatusFilter] = useState<string>('active');

  // Keep selectedDefect in sync when defects update from cache
  useEffect(() => {
    setSelectedDefect((prev) =>
      prev ? defects.find((d) => d.id === prev.id) ?? null : null
    );
  }, [defects]);

  const filteredDefects = defects.filter((d) => {
    if (statusFilter === 'active') return d.status === 'open' || d.status === 'in_progress';
    if (statusFilter === 'resolved') return d.status === 'resolved' || d.status === 'closed';
    return true;
  });

  const pinsForCurrentPlan = filteredDefects
    .filter((d) => d.plan_image_url === selectedPlanUrl)
    .map((d) => ({
      id: d.id,
      pin_x: d.pin_x,
      pin_y: d.pin_y,
      title: d.title,
      status: d.status as any,
      priority: d.priority as any,
      page: d.pin_page ?? 1,
    }));

  if (plans.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground mb-2">Upload project plans first</p>
          <p className="text-sm text-muted-foreground">
            Go to the Documents tab and upload plans to start logging defects.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <Select value={selectedPlanUrl} onValueChange={(v) => { setSelectedPlanUrl(v); setCurrentPdfPage(1); setIsDropMode(false); }}>
          <SelectTrigger className="w-[240px]">
            <SelectValue placeholder="Select plan" />
          </SelectTrigger>
          <SelectContent>
            {plans.map((p) => (
              <SelectItem key={p.id} value={p.url}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
            <SelectItem value="all">All</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex-1" />

        <Button
          variant={isDropMode ? 'default' : 'outline'}
          onClick={() => setIsDropMode(!isDropMode)}
        >
          <Crosshair className="h-4 w-4 mr-2" />
          {isDropMode ? 'Cancel Pin Mode' : 'Drop Pin'}
        </Button>
      </div>

      {/* Plan with pins */}
      {selectedPlanUrl ? (
        <DefectPinDropper
          imageUrl={selectedPlanUrl}
          pins={pinsForCurrentPlan}
          isDropMode={isDropMode}
          selectedPage={selectedPlanUrl.toLowerCase().endsWith('.pdf') ? currentPdfPage : undefined}
          onPageChange={selectedPlanUrl.toLowerCase().endsWith('.pdf') ? setCurrentPdfPage : undefined}
          onPinDrop={(x, y, page) => {
            setPendingPin({ x, y, page });
            setIsDropMode(false);
          }}
          onPinClick={(pin) => {
            const defect = defects.find((d) => d.id === pin.id);
            if (defect) {
              setSelectedDefect(defect);
              setDetailOpen(true);
            }
          }}
        />
      ) : null}

      {/* Defect list */}
      <div className="space-y-2">
        <h3 className="text-sm font-medium text-muted-foreground">
          {filteredDefects.length} defect{filteredDefects.length !== 1 ? 's' : ''}
        </h3>
        {filteredDefects.map((d) => (
          <Card
            key={d.id}
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => { setSelectedDefect(d); setDetailOpen(true); }}
          >
            <CardContent className="p-3 flex items-center gap-3">
              <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm truncate">{d.title}</p>
                <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                  <span>{format(new Date(d.created_at), 'MMM d')}</span>
                  {d.pin_page != null && d.pin_page > 1 && (
                    <span>Page {d.pin_page}</span>
                  )}
                  {d.assigned_to && d.assignee_name && (
                    <span>→ {d.assignee_name}</span>
                  )}
                </div>
              </div>
              <Badge className={`${priorityBadge[d.priority]} text-[10px]`}>{d.priority}</Badge>
              <Badge className={`${statusBadge[d.status]} text-[10px]`}>{d.status.replace('_', ' ')}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create dialog */}
      {pendingPin && profile && (
        <DefectCreateDialog
          open={!!pendingPin}
          onOpenChange={(open) => { if (!open) setPendingPin(null); }}
          projectId={projectId}
          planImageUrl={selectedPlanUrl}
          pinX={pendingPin.x}
          pinY={pendingPin.y}
          pinPage={pendingPin.page ?? 1}
          subcontractors={subcontractors}
          jobs={jobs}
          createdBy={profile.id}
          onCreated={() =>
            queryClient.invalidateQueries({ queryKey: projectKeys.defects(projectId) })
          }
        />
      )}

      {/* Detail sheet */}
      <DefectDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        defect={selectedDefect}
        isBuilder={true}
        assigneeName={selectedDefect?.assignee_name ?? undefined}
        creatorName={selectedDefect?.creator_name ?? undefined}
        onUpdated={() =>
          queryClient.invalidateQueries({ queryKey: projectKeys.defects(projectId) })
        }
        jobs={jobs}
      />
    </div>
  );
}
