import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Clock, User, ArrowRight } from 'lucide-react';
import { logger } from '@/lib/logger';

interface DefectVersion {
  id: string;
  version_number: number;
  changed_by: string;
  change_summary: string;
  status: string;
  priority: string;
  title: string;
  builder_notes: string | null;
  resolution_notes: string | null;
  published_at: string | null;
  created_at: string;
}

interface DefectVersionHistoryProps {
  defectId: string;
  /** If true, only show versions that were published */
  publishedOnly?: boolean;
}

const statusColors: Record<string, string> = {
  open: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  in_progress: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  resolved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  closed: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400',
};

export default function DefectVersionHistory({ defectId, publishedOnly = false }: DefectVersionHistoryProps) {
  const [versions, setVersions] = useState<DefectVersion[]>([]);
  const [profileMap, setProfileMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const fetchVersions = useCallback(async () => {
    try {
      let query = supabase
        .from('defect_versions')
        .select('*')
        .eq('defect_id', defectId)
        .order('created_at', { ascending: false });

      if (publishedOnly) {
        query = query.not('published_at', 'is', null);
      }

      const { data, error } = await query;
      if (error) throw error;

      const versionData = (data || []) as DefectVersion[];
      setVersions(versionData);

      // Fetch profile names
      const ids = new Set<string>();
      versionData.forEach((v) => ids.add(v.changed_by));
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
      logger.error('Error fetching defect versions:', err);
    } finally {
      setLoading(false);
    }
  }, [defectId, publishedOnly]);

  useEffect(() => {
    fetchVersions();
  }, [fetchVersions]);

  if (loading) return <p className="text-xs text-muted-foreground">Loading history...</p>;
  if (versions.length === 0) return <p className="text-xs text-muted-foreground">No version history yet.</p>;

  return (
    <div className="space-y-0">
      <p className="text-xs font-medium text-muted-foreground mb-2">
        Version History ({versions.length})
      </p>
      <div className="relative border-l-2 border-border ml-2 space-y-3">
        {versions.map((v, i) => (
          <div key={v.id} className="relative pl-5">
            {/* Timeline dot */}
            <div className={`absolute -left-[7px] top-1.5 w-3 h-3 rounded-full border-2 border-background ${i === 0 ? 'bg-primary' : 'bg-muted-foreground/40'}`} />

            <div className="rounded-lg border border-border p-2.5 space-y-1.5">
              {/* Header: version number + time */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">
                  v{v.version_number}
                </span>
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {format(new Date(v.created_at), 'MMM d, yyyy h:mm a')}
                </span>
              </div>

              {/* Change summary */}
              <p className="text-xs">{v.change_summary}</p>

              {/* Changed by + status */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <User className="h-3 w-3" />
                  {profileMap[v.changed_by] || 'Unknown'}
                </span>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
                <Badge className={`${statusColors[v.status] || ''} text-[10px]`}>
                  {v.status.replace('_', ' ')}
                </Badge>
              </div>

              {/* Notes if present */}
              {v.builder_notes && (
                <p className="text-[10px] text-muted-foreground italic">Builder: {v.builder_notes}</p>
              )}
              {v.resolution_notes && (
                <p className="text-[10px] text-muted-foreground italic">Resolution: {v.resolution_notes}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
