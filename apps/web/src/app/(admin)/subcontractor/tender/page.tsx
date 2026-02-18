"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import PageHeader from "@/components/portal/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, MapPin, Calendar } from "lucide-react";
import { type TradeType, TRADE_TYPE_LABELS } from "@/lib/types";
import { format } from 'date-fns';
import { logger } from '@/lib/logger';

interface TenderWithDetails {
  id: string;
  title: string;
  description: string | null;
  trade_types: TradeType[];
  is_multi_trade: boolean;
  status: string;
  deadline: string | null;
  created_at: string;
  suburb: string | null;
  state: string | null;
  builder_name: string | null;
  builder_company: string | null;
  has_responded: boolean;
}

export default function SubcontractorTenders() {
  const { profile } = useAuth();
  const [tenders, setTenders] = useState<TenderWithDetails[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile) fetchTenders();
  }, [profile]);

  const fetchTenders = async () => {
    if (!profile) return;
    try {
      // Get tenders I'm invited to
      const { data: invites, error: invErr } = await (supabase as any)
        .from('tender_invites')
        .select('tender_id')
        .eq('subcontractor_id', profile.id);

      if (invErr) throw invErr;
      const tenderIds = (invites || []).map((i: any) => i.tender_id);

      if (tenderIds.length === 0) {
        setTenders([]);
        setLoading(false);
        return;
      }

      // Fetch tender details with builder info
      const { data, error } = await (supabase as any)
        .from('tenders')
        .select('*, builder:profiles!tenders_builder_id_fkey(full_name, company_name)')
        .in('id', tenderIds)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Check which tenders I've already responded to
      const { data: responses } = await (supabase as any)
        .from('tender_responses')
        .select('tender_id')
        .eq('subcontractor_id', profile.id)
        .in('tender_id', tenderIds);

      const respondedSet = new Set((responses || []).map((r: any) => r.tender_id));

      setTenders((data || []).map((t: any) => ({
        id: t.id,
        title: t.title,
        description: t.description,
        trade_types: (t.trade_types || []) as TradeType[],
        is_multi_trade: t.is_multi_trade,
        status: t.status,
        deadline: t.deadline,
        created_at: t.created_at,
        suburb: t.suburb,
        state: t.state,
        builder_name: (t.builder as any)?.full_name || null,
        builder_company: (t.builder as any)?.company_name || null,
        has_responded: respondedSet.has(t.id),
      })));
    } catch (error) {
      logger.error('Error fetching subcontractor tenders:', error);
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
      <PageHeader
        title="Tenders"
        description="Quote requests from builders you've been invited to"
      />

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
              <p className="text-muted-foreground">No tender invitations yet</p>
              <p className="text-sm text-muted-foreground mt-1">When a builder invites you to quote on a project, it will appear here.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {tenders.map(tender => (
              <Link key={tender.id} href={`/subcontractor/tender/${tender.id}`}>
                <Card className="hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="p-6">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <h3 className="font-semibold text-lg text-foreground">{tender.title}</h3>
                          <span className={`text-xs px-2 py-1 rounded-full font-medium ${getStatusColor(tender.status)}`}>
                            {tender.status}
                          </span>
                          {tender.has_responded && (
                            <span className="text-xs px-2 py-1 rounded-full font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
                              Responded
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                          {tender.trade_types.length > 0 && (
                            <span className="font-medium">
                              {tender.is_multi_trade ? 'Multi-trade' : TRADE_TYPE_LABELS[tender.trade_types[0]] || tender.trade_types[0]}
                            </span>
                          )}
                          {(tender.builder_company || tender.builder_name) && (
                            <span>
                              {tender.builder_company || tender.builder_name}
                            </span>
                          )}
                          {(tender.suburb || tender.state) && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {[tender.suburb, tender.state].filter(Boolean).join(', ')}
                            </span>
                          )}
                          {tender.deadline && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              Due {format(new Date(tender.deadline), 'MMM d, yyyy')}
                            </span>
                          )}
                        </div>
                        {tender.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2">{tender.description}</p>
                        )}
                      </div>
                      <Button variant="outline" size="sm">
                        {tender.has_responded ? 'View' : 'View & Quote'}
                      </Button>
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
