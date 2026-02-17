"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, FileText, MapPin, Calendar, Users } from 'lucide-react';
import { TRADE_TYPE_LABELS, type TradeType } from '@/lib/types';
import { format } from 'date-fns';
import { logger } from '@/lib/logger';

interface Tender {
  id: string;
  title: string;
  description: string | null;
  trade_types: TradeType[];
  is_multi_trade: boolean;
  status: string;
  deadline: string | null;
  created_at: string;
  project_id: string | null;
  project?: { name: string } | null;
  response_count?: number;
}

export default function BuilderTenders() {
  const { profile } = useAuth();
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile) fetchTenders();
  }, [profile]);

  const fetchTenders = async () => {
    if (!profile) return;
    try {
      type TenderRow = Record<string, unknown> & {
        id: string;
        trade_types?: unknown;
        project?: { name: string } | null;
      };
      const { data, error } = (await (supabase as any)
        .from('tenders')
        .select(`
          *,
          project:builder_projects!tenders_project_id_fkey(name)
        `)
        .eq('builder_id', profile.id)
        .order('created_at', { ascending: false })) as { data: TenderRow[] | null; error: Error | null };

      if (error) throw error;

      // Fetch response counts
      const tenderIds = (data || []).map((t) => t.id);
      let responseCounts: Record<string, number> = {};
      if (tenderIds.length > 0) {
        const { data: responses } = (await (supabase as any)
          .from('tender_responses')
          .select('tender_id')
          .in('tender_id', tenderIds)) as { data: { tender_id: string }[] | null };
        if (responses) {
          for (const r of responses) {
            responseCounts[r.tender_id] = (responseCounts[r.tender_id] || 0) + 1;
          }
        }
      }

      setTenders(((data || []).map(t => ({
        ...t,
        trade_types: (t.trade_types ?? []) as TradeType[],
        response_count: responseCounts[t.id] ?? 0,
      })) as Tender[]));
    } catch (error) {
      logger.error('Error fetching tenders:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      case 'closed': return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400';
      case 'awarded': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Tenders</h1>
            <p className="text-muted-foreground">Send plans to subcontractors for rough pricing</p>
          </div>
          <Button asChild>
            <Link href="/builder/tender/post-tender">
              <Plus className="h-4 w-4 mr-2" />
              Post a Tender
            </Link>
          </Button>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-28 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : tenders.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-4">No tenders posted yet</p>
              <Button asChild>
                <Link href="/builder/tender/post-tender">Post Your First Tender</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {tenders.map(tender => (
              <Link key={tender.id} href={`/builder/tender/${tender.id}`}>
                <Card className="hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="p-6">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <h3 className="font-semibold text-lg text-foreground">{tender.title}</h3>
                          <span className={`text-xs px-2 py-1 rounded-full font-medium ${getStatusColor(tender.status)}`}>
                            {tender.status}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                          {tender.trade_types.length > 0 && (
                            <span className="font-medium">
                              {tender.is_multi_trade ? 'Multi-trade' : TRADE_TYPE_LABELS[tender.trade_types[0]] || tender.trade_types[0]}
                            </span>
                          )}
                          {tender.project && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {tender.project.name}
                            </span>
                          )}
                          {tender.deadline && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              Due {format(new Date(tender.deadline), 'MMM d, yyyy')}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {tender.response_count} response{tender.response_count !== 1 ? 's' : ''}
                          </span>
                        </div>
                        {tender.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2">{tender.description}</p>
                        )}
                      </div>
                      <span className="inline-flex h-9 items-center justify-center rounded-md border-2 border-primary bg-transparent px-4 text-sm font-medium">View Details</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
    </div>
  );
}
