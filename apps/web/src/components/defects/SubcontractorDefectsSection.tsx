import { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Clock, ChevronDown, ChevronUp, FileText, MapPin, X } from 'lucide-react';
import { format } from 'date-fns';
import { logger } from '@/lib/logger';
import DefectDetailSheet from './DefectDetailSheet';
import DefectVersionHistory from './DefectVersionHistory';
import { PdfPlanViewer } from './PdfPlanViewer';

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
  pin_x: number;
  pin_y: number;
  plan_image_url: string;
  job_id: string | null;
  published_at: string | null;
  
}

interface SubcontractorDefectsSectionProps {
  jobId: string;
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

export default function SubcontractorDefectsSection({ jobId }: SubcontractorDefectsSectionProps) {
  const [defects, setDefects] = useState<Defect[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDefect, setSelectedDefect] = useState<Defect | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [planViewDefect, setPlanViewDefect] = useState<Defect | null>(null);

  const fetchDefects = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('project_defects')
        .select('*')
        .eq('job_id', jobId)
        .not('published_at', 'is', null)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setDefects((data || []) as Defect[]);
    } catch (err) {
      logger.error('Error fetching defects for job:', err);
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    fetchDefects();
  }, [fetchDefects]);

  if (loading) return null;
  if (defects.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          Defects ({defects.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {defects.map((d) => (
          <div key={d.id} className="rounded-lg border border-border overflow-hidden">
            <div
              className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => { setSelectedDefect(d); setDetailOpen(true); }}
            >
              <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm truncate">{d.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {format(new Date(d.created_at), 'MMM d, yyyy')}
                </p>
              </div>
              <Badge className={`${priorityBadge[d.priority]} text-[10px]`}>{d.priority}</Badge>
              <Badge className={`${statusBadge[d.status]} text-[10px]`}>{d.status.replace('_', ' ')}</Badge>
              {d.plan_image_url && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPlanViewDefect(d);
                  }}
                >
                  <FileText className="h-3.5 w-3.5 mr-1" />
                  Plan
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedId(expandedId === d.id ? null : d.id);
                }}
              >
                {expandedId === d.id ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </Button>
            </div>

            {/* Inline version history */}
            {expandedId === d.id && (
              <div className="border-t border-border p-3 bg-muted/20">
                <DefectVersionHistory defectId={d.id} publishedOnly />
              </div>
            )}
          </div>
        ))}

        <DefectDetailSheet
          open={detailOpen}
          onOpenChange={setDetailOpen}
          defect={selectedDefect}
          isBuilder={false}
          onUpdated={fetchDefects}
        />

        {/* Fullscreen plan viewer - portal to body so fixed is truly full viewport */}
        {planViewDefect && typeof document !== 'undefined' && createPortal(
          <div
            className="fixed inset-0 z-[100] bg-background flex flex-col"
            onClick={() => setPlanViewDefect(null)}
          >
            <div className="flex items-center justify-between p-3 border-b border-border bg-background shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                <h3 className="text-sm font-medium truncate">{planViewDefect.title}</h3>
                <Badge className={`${priorityBadge[planViewDefect.priority]} text-[10px] shrink-0`}>
                  {planViewDefect.priority}
                </Badge>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPlanViewDefect(null)}
              >
                <X className="h-4 w-4 mr-1" />
                Close
              </Button>
            </div>
            <div
              className="flex-1 min-h-0 overflow-auto p-4 flex justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              {planViewDefect.plan_image_url.toLowerCase().endsWith(".pdf") ? (
                <PdfPlanViewer
                  pdfUrl={planViewDefect.plan_image_url}
                  pins={[{ id: planViewDefect.id, x: planViewDefect.pin_x, y: planViewDefect.pin_y }]}
                  onPinClick={() => { setSelectedDefect(planViewDefect); setDetailOpen(true); }}
                  className="w-full min-w-0"
                />
              ) : (
                <div className="relative inline-block min-w-0 w-full">
                  <img
                    src={planViewDefect.plan_image_url}
                    alt="Full Plan Document"
                    className="w-full h-auto block"
                  />
                  <div
                    className="absolute w-10 h-10 -ml-5 -mt-5 flex items-center justify-center"
                    style={{ left: `${planViewDefect.pin_x}%`, top: `${planViewDefect.pin_y}%` }}
                  >
                    <MapPin className="h-10 w-10 text-destructive drop-shadow-lg" />
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
      </CardContent>
    </Card>
  );
}
