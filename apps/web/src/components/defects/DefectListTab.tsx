import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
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
import { logger } from '@/lib/logger';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { AlertTriangle, Crosshair } from 'lucide-react';
import DefectPinDropper from './DefectPinDropper';
import DefectCreateDialog from './DefectCreateDialog';
import DefectDetailSheet from './DefectDetailSheet';
import { ProjectDocument } from '@/lib/projectTypes';

interface DefectListTabProps {
  projectId: string;
  plans: ProjectDocument[];
  jobs: { id: string; title: string }[];
}

interface Defect {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  photos: string[];
  builder_notes: string | null;
  resolution_notes: string | null;
  created_at: string;
  resolved_at: string | null;
  assigned_to: string | null;
  created_by: string;
  plan_image_url: string;
  pin_x: number;
  pin_y: number;
  job_id: string | null;
  published_at: string | null;
}

interface Subcontractor {
  id: string;
  full_name: string;
  company_name: string | null;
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
  const [defects, setDefects] = useState<Defect[]>([]);
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [profileMap, setProfileMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  // Plan selection & pin mode
  const [selectedPlanUrl, setSelectedPlanUrl] = useState<string>(plans[0]?.url || '');
  const [isDropMode, setIsDropMode] = useState(false);
  const [pendingPin, setPendingPin] = useState<{ x: number; y: number } | null>(null);

  // Detail sheet
  const [selectedDefect, setSelectedDefect] = useState<Defect | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Filter
  const [statusFilter, setStatusFilter] = useState<string>('active');

  const fetchDefects = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('project_defects')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const newDefects = (data || []) as Defect[];
      setDefects(newDefects);

      // Keep selectedDefect in sync with fresh data
      setSelectedDefect((prev) => {
        if (!prev) return null;
        return newDefects.find((d) => d.id === prev.id) || null;
      });

      // Collect profile IDs for name lookup
      const ids = new Set<string>();
      (data || []).forEach((d: any) => {
        if (d.created_by) ids.add(d.created_by);
        if (d.assigned_to) ids.add(d.assigned_to);
      });
      if (ids.size > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', Array.from(ids));
        const map: Record<string, string> = {};
        (profiles || []).forEach((p: any) => { map[p.id] = p.full_name; });
        setProfileMap(map);
      }
    } catch (err) {
      logger.error('Error fetching defects:', err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const fetchSubcontractors = useCallback(async () => {
    // Get subbies with accepted bids on jobs in this project
    try {
      const { data: jobIds } = await supabase
        .from('jobs')
        .select('id')
        .eq('project_id', projectId);
      if (!jobIds?.length) return;

      const { data: bids } = await supabase
        .from('bids')
        .select('subcontractor_id')
        .in('job_id', jobIds.map((j: any) => j.id))
        .eq('status', 'accepted');
      if (!bids?.length) return;

      const subIds = [...new Set(bids.map((b: any) => b.subcontractor_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, company_name')
        .in('id', subIds);
      setSubcontractors((profiles || []) as Subcontractor[]);
    } catch (err) {
      logger.error('Error fetching subcontractors:', err);
    }
  }, [projectId]);

  useEffect(() => {
    fetchDefects();
    fetchSubcontractors();
  }, [fetchDefects, fetchSubcontractors]);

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
        <Select value={selectedPlanUrl} onValueChange={(v) => { setSelectedPlanUrl(v); setIsDropMode(false); }}>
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
          onPinDrop={(x, y) => {
            setPendingPin({ x, y });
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
                  {d.assigned_to && profileMap[d.assigned_to] && (
                    <span>→ {profileMap[d.assigned_to]}</span>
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
          subcontractors={subcontractors}
          jobs={jobs}
          createdBy={profile.id}
          onCreated={fetchDefects}
        />
      )}

      {/* Detail sheet */}
      <DefectDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        defect={selectedDefect}
        isBuilder={true}
        assigneeName={selectedDefect?.assigned_to ? profileMap[selectedDefect.assigned_to] : undefined}
        creatorName={selectedDefect?.created_by ? profileMap[selectedDefect.created_by] : undefined}
        onUpdated={fetchDefects}
        jobs={jobs}
      />
    </div>
  );
}
