"use client";

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useAuthHeaders } from '@/hooks/useAuthHeaders';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from '@/components/ui/table';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { TRADE_TYPE_LABELS, type TradeType } from '@/lib/types';
import { format } from 'date-fns';
import { ArrowLeft, FileText, Users, Calendar, ExternalLink, Loader2, MapPin, Clock, Shield, Eye, DollarSign, Check, X, ListOrdered } from 'lucide-react';
import ShareableLinkGenerator from '@/components/invites/ShareableLinkGenerator';
import { SubcontractorProfileLink } from '@/components/profile/SubcontractorProfileLink';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const PRICING_LABELS: Record<string, string> = {
  lump_sum: 'Lump Sum',
  cost_plus: 'Cost Plus',
  schedule_of_rates: 'Schedule of Rates',
  rough_budget: 'Rough Budget Estimate',
  design_construct: 'Design & Construct',
};

interface TenderResponse {
  id: string;
  subcontractor_id: string;
  rough_estimate: number | null;
  notes: string | null;
  total_amount: number | null;
  status: string;
  created_at: string;
  subcontractor?: { full_name: string; company_name: string | null };
  line_items?: any[];
}

interface ScopeItem {
  id: string;
  item_name: string;
  quantity: number | null;
  uom: string | null;
  description: string | null;
  order_index: number;
}

interface ClaimedSubcontractor {
  id: string;
  profile_id: string | null;
  claimed_at: string;
  profile?: { full_name: string | null; company_name: string | null } | null;
}

export default function TenderDetail() {
  const params = useParams();
  const id = params?.id as string | undefined;
  const { profile } = useAuth();
  const { getHeaders } = useAuthHeaders();
  const [tender, setTender] = useState<any>(null);
  const [responses, setResponses] = useState<TenderResponse[]>([]);
  const [scopeItems, setScopeItems] = useState<ScopeItem[]>([]);
  const [invitedSubs, setInvitedSubs] = useState<any[]>([]);
  const [claimedSubs, setClaimedSubs] = useState<ClaimedSubcontractor[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedResponseId, setSelectedResponseId] = useState<string | null>(null);

  const fetchTender = useCallback(async () => {
    if (!id || !profile) return;
    try {
      const [tenderRes, responsesRes, invitesRes, scopeRes] = await Promise.all([
        (supabase as any)
          .from('tenders')
          .select('*, project:builder_projects!tenders_project_id_fkey(name)')
          .eq('id', id)
          .single(),
        (supabase as any)
          .from('tender_responses')
          .select('*, subcontractor:profiles!tender_responses_subcontractor_id_fkey(full_name, company_name)')
          .eq('tender_id', id)
          .order('created_at', { ascending: false }),
        (supabase as any)
          .from('tender_invites')
          .select('*, subcontractor:profiles!tender_invites_subcontractor_id_fkey(full_name, company_name)')
          .eq('tender_id', id),
        (supabase as any)
          .from('tender_scope_items')
          .select('*')
          .eq('tender_id', id)
          .order('order_index'),
      ]);

      if (tenderRes.error) throw tenderRes.error;
      const tenderData = tenderRes.data as Record<string, unknown> & { trade_types?: unknown };
      setTender({ ...tenderData, trade_types: (tenderData.trade_types ?? []) as TradeType[] });
      setScopeItems((scopeRes.data || []) as ScopeItem[]);
      const invitedSubsData = (invitesRes.data || []) as any[];
      setInvitedSubs(invitedSubsData);

      const { data: shareInvites, error: shareInvitesError } = await (supabase as any)
        .from('shareable_invites')
        .select('id')
        .eq('invite_type', 'tender')
        .eq('tender_id', id);

      if (shareInvitesError) throw shareInvitesError;

      const shareInviteIds = (shareInvites || []).map((invite: { id: string }) => invite.id);
      if (shareInviteIds.length > 0) {
        const { data: claimRows, error: claimError } = await (supabase as any)
          .from('shareable_invite_claims')
          .select('id, profile_id, claimed_at, profile:profiles!shareable_invite_claims_profile_id_fkey(full_name, company_name)')
          .in('invite_id', shareInviteIds)
          .order('claimed_at', { ascending: false });

        if (claimError) throw claimError;

        const invitedProfileIds = new Set(
          invitedSubsData
            .map((invite: { subcontractor_id?: string | null }) => invite.subcontractor_id)
            .filter(Boolean),
        );

        setClaimedSubs(
          ((claimRows || []) as ClaimedSubcontractor[]).filter(
            (claim) => !claim.profile_id || !invitedProfileIds.has(claim.profile_id),
          ),
        );
      } else {
        setClaimedSubs([]);
      }

      // Fetch line items for each response
      const responsesData = responsesRes.data || [];
      const responsesWithItems: TenderResponse[] = [];
      for (const resp of responsesData) {
        const { data: lineItems } = await (supabase as any)
          .from('tender_response_line_items')
          .select('*')
          .eq('response_id', resp.id)
          .order('order_index');
        responsesWithItems.push({ ...resp, line_items: lineItems || [] } as TenderResponse);
      }
      setResponses(responsesWithItems);

      // Auto-select first response
      if (responsesWithItems.length > 0 && !selectedResponseId) {
        setSelectedResponseId(responsesWithItems[0].id);
      }
    } catch (error) {
      logger.error('Error fetching tender:', error);
      toast.error('Failed to load tender');
    } finally {
      setLoading(false);
    }
  }, [id, profile]);

  useEffect(() => { fetchTender(); }, [fetchTender]);

  const handleAcceptDecline = async (responseId: string, action: 'accepted' | 'declined') => {
    try {
      const headers = await getHeaders();
      const res = await fetch(`/api/tender-responses/${responseId}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: action }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Failed to ${action === 'accepted' ? 'accept' : 'decline'} response`);
      }

      setResponses(prev =>
        prev.map(response =>
          response.id === responseId ? { ...response, status: action } : response,
        ),
      );
      toast.success(`Response ${action}`);
      fetchTender();
    } catch (error) {
      const message = error instanceof Error ? error.message : `Failed to ${action === 'accepted' ? 'accept' : 'decline'} response`;
      toast.error(message);
    }
  };

  const handleCloseTender = async () => {
    if (!id) return;
    const { error } = await (supabase as any).from('tenders').update({ status: 'closed' }).eq('id', id);
    if (error) { toast.error('Failed to close tender'); return; }
    toast.success('Tender closed');
    fetchTender();
  };

  const selectedResponse = responses.find(r => r.id === selectedResponseId);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!tender) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Tender not found</p>
        <Button variant="link" asChild>
          <Link href="/builder/tender">Back to Tenders</Link>
        </Button>
      </div>
    );
  }

  const statusBadge = (status: string) => {
    if (status === 'accepted') return <Badge className="bg-green-600 text-white">Accepted</Badge>;
    if (status === 'declined') return <Badge variant="destructive">Declined</Badge>;
    return <Badge variant="secondary">Pending</Badge>;
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto mt-20">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/builder/tender">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-foreground">{tender.title}</h1>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <Badge variant={tender.status === 'open' ? 'default' : 'secondary'}>{tender.status}</Badge>
              {tender.is_multi_trade ? (
                <span className="text-sm text-muted-foreground">Multi-trade</span>
              ) : (
                <span className="text-sm text-muted-foreground">
                  {(tender.trade_types as TradeType[]).map(t => TRADE_TYPE_LABELS[t] || t).join(', ')}
                </span>
              )}
              {tender.deadline && (
                <span className="text-sm text-muted-foreground inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  Due {format(new Date(tender.deadline), 'MMM d, yyyy')}{tender.deadline_time ? ` at ${tender.deadline_time.substring(0, 5)}` : ''}
                </span>
              )}
            </div>
          </div>
          {tender.status === 'open' && (
            <Button variant="outline" onClick={handleCloseTender}>Close Tender</Button>
          )}
        </div>

        {tender.description && (
          <Card>
            <CardContent className="pt-6">
              <p className="text-foreground whitespace-pre-wrap">{tender.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Details grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tender.suburb && (
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 text-sm font-medium mb-1"><MapPin className="h-4 w-4" /> Location</div>
                <p className="text-sm text-muted-foreground">{tender.suburb}{tender.postcode ? ` ${tender.postcode}` : ''}{tender.state ? `, ${tender.state}` : ''}</p>
              </CardContent>
            </Card>
          )}
          {(tender.estimated_start_date || tender.estimated_duration) && (
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 text-sm font-medium mb-1"><Clock className="h-4 w-4" /> Timing</div>
                {tender.estimated_start_date && <p className="text-sm text-muted-foreground">Start: {format(new Date(tender.estimated_start_date), 'MMM d, yyyy')}</p>}
                {tender.estimated_duration && <p className="text-sm text-muted-foreground">Duration: {tender.estimated_duration}</p>}
              </CardContent>
            </Card>
          )}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-sm font-medium mb-1"><DollarSign className="h-4 w-4" /> Pricing</div>
              <p className="text-sm text-muted-foreground">{PRICING_LABELS[tender.pricing_type] || tender.pricing_type}</p>
              {tender.payment_terms && <p className="text-sm text-muted-foreground">Payment: {tender.payment_terms} days</p>}
            </CardContent>
          </Card>
          {(tender.site_visit_required || tender.nda_required) && (
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 text-sm font-medium mb-1"><Shield className="h-4 w-4" /> Requirements</div>
                {tender.site_visit_required && <Badge variant="outline" className="mr-1 mb-1">Site Visit Required</Badge>}
                {tender.nda_required && <Badge variant="outline" className="mr-1 mb-1">NDA Required</Badge>}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Scope items defined by builder */}
        {scopeItems.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg"><ListOrdered className="h-5 w-5" /> Scope of Work</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">#</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead className="w-24">Qty</TableHead>
                    <TableHead className="w-20">UOM</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {scopeItems.map((si, idx) => (
                    <TableRow key={si.id}>
                      <TableCell className="text-muted-foreground">{idx + 1}.</TableCell>
                      <TableCell className="font-medium">{si.item_name}</TableCell>
                      <TableCell>{si.quantity ?? '—'}</TableCell>
                      <TableCell>{si.uom || '—'}</TableCell>
                      <TableCell className="text-muted-foreground">{si.description || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Document visibility note */}
        {tender.documents_visibility === 'after_interest' && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
            <Eye className="h-4 w-4" /> Documents are only visible to subcontractors after they express interest.
          </div>
        )}

        {/* Attached files */}
        {((tender.plans?.length || 0) > 0 || (tender.schedules?.length || 0) > 0) && (
          <Card>
            <CardHeader><CardTitle className="text-lg">Attached Documents</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {(tender.plans || []).map((url: string, i: number) => (
                <a key={`p-${i}`} href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                  <FileText className="h-4 w-4" /> Plan {i + 1} <ExternalLink className="h-3 w-3" />
                </a>
              ))}
              {(tender.schedules || []).map((url: string, i: number) => (
                <a key={`s-${i}`} href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                  <FileText className="h-4 w-4" /> Schedule {i + 1} <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Invited subcontractors */}
        {invitedSubs.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Invited ({invitedSubs.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {invitedSubs.map((inv: any) => (
                  <div key={inv.id} className="flex items-center gap-2 text-sm p-2 border rounded-lg">
                    {inv.subcontractor_id ? (
                      <SubcontractorProfileLink
                        profileId={inv.subcontractor_id}
                        displayName={inv.subcontractor?.full_name || 'Unknown'}
                        companyName={inv.subcontractor?.company_name}
                      />
                    ) : (
                      <>
                        <span className="font-medium">{inv.subcontractor?.full_name || 'Unknown'}</span>
                        {inv.subcontractor?.company_name && <span className="text-muted-foreground">· {inv.subcontractor.company_name}</span>}
                      </>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {claimedSubs.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Share Link Claims ({claimedSubs.length})</CardTitle>
              <CardDescription>
                Subcontractors who accessed this tender through the off-platform invite link.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {claimedSubs.map((claim) => (
                  <div key={claim.id} className="flex items-center justify-between gap-3 rounded-lg border p-2 text-sm">
                    <div>
                      {claim.profile_id ? (
                        <SubcontractorProfileLink
                          profileId={claim.profile_id}
                          displayName={claim.profile?.full_name || 'Unknown'}
                          companyName={claim.profile?.company_name || null}
                        />
                      ) : (
                        <span className="font-medium">{claim.profile?.full_name || 'Unknown'}</span>
                      )}
                    </div>
                    <span className="text-muted-foreground">
                      Claimed {format(new Date(claim.claimed_at), 'MMM d, yyyy')}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Off-platform invite link */}
        {tender.status === 'open' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ExternalLink className="h-5 w-5" />
                Invite Off-Platform Subcontractors
              </CardTitle>
              <CardDescription>
                Share this link with subbies not yet on BuildMatch. They'll be prompted to sign up, and once approved they'll automatically get access to this tender.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ShareableLinkGenerator inviteType="tender" tenderId={tender.id} />
            </CardContent>
          </Card>
        )}

        {/* Responses — split view like the reference image */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Responses ({responses.length})
            </CardTitle>
            <CardDescription>Click a response to view their line-item breakdown</CardDescription>
          </CardHeader>
          <CardContent>
            {responses.length === 0 ? (
              <p className="text-center text-muted-foreground py-6">No responses yet. Share the invite link to get pricing.</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Left sidebar — list of responses */}
                <div className="lg:col-span-1 space-y-1 lg:border-r lg:pr-4">
                  <Accordion type="single" collapsible defaultValue={responses[0]?.id}>
                    {responses.map(r => (
                      <AccordionItem key={r.id} value={r.id} className="border-none">
                        <AccordionTrigger
                          className="py-2 px-3 rounded-lg hover:bg-muted/50 data-[state=open]:bg-muted/50 text-sm"
                          onClick={() => setSelectedResponseId(r.id)}
                        >
                          <div className="flex items-center justify-between w-full pr-2">
                            <div className="text-left">
                              {r.subcontractor_id ? (
                                <p className="font-medium">
                                  <SubcontractorProfileLink
                                    profileId={r.subcontractor_id}
                                    displayName={r.subcontractor?.full_name || 'Unknown'}
                                    companyName={r.subcontractor?.company_name}
                                  />
                                </p>
                              ) : (
                                <>
                                  <p className="font-medium">{r.subcontractor?.full_name || 'Unknown'}</p>
                                  {r.subcontractor?.company_name && (
                                    <p className="text-xs text-muted-foreground">{r.subcontractor.company_name}</p>
                                  )}
                                </>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {statusBadge(r.status)}
                            </div>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="px-3 pb-2">
                          <div className="text-sm space-y-1">
                            <p className="text-muted-foreground">
                              Received: {format(new Date(r.created_at), 'MMM d, yyyy')}
                            </p>
                            {(r.total_amount || r.rough_estimate) && (
                              <p className="font-bold text-foreground">
                                ${(r.total_amount || r.rough_estimate || 0).toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                              </p>
                            )}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>

                {/* Right detail — selected response */}
                <div className="lg:col-span-2">
                  {selectedResponse ? (
                    <div className="space-y-4">
                      {/* Response header */}
                      <div className="flex items-center justify-between">
                        <div>
                          {selectedResponse.subcontractor_id ? (
                            <h3 className="font-bold text-lg">
                              <SubcontractorProfileLink
                                profileId={selectedResponse.subcontractor_id}
                                displayName={selectedResponse.subcontractor?.full_name ?? 'Unknown'}
                                companyName={selectedResponse.subcontractor?.company_name}
                              />
                            </h3>
                          ) : (
                            <>
                              <h3 className="font-bold text-lg">{selectedResponse.subcontractor?.full_name}</h3>
                              {selectedResponse.subcontractor?.company_name && (
                                <p className="text-sm text-muted-foreground">{selectedResponse.subcontractor.company_name}</p>
                              )}
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {statusBadge(selectedResponse.status)}
                          {selectedResponse.status === 'pending' && (
                            <>
                              <Button size="sm" onClick={() => handleAcceptDecline(selectedResponse.id, 'accepted')}>
                                <Check className="h-4 w-4 mr-1" /> Accept
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => handleAcceptDecline(selectedResponse.id, 'declined')}>
                                <X className="h-4 w-4 mr-1" /> Decline
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Line items table */}
                      {selectedResponse.line_items && selectedResponse.line_items.length > 0 ? (
                        <div className="border rounded-lg overflow-hidden">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead className="w-8">#</TableHead>
                                <TableHead>Item</TableHead>
                                <TableHead className="w-24">Quantity</TableHead>
                                <TableHead className="w-20">UOM</TableHead>
                                <TableHead className="w-28 text-right">Cost (ex.)</TableHead>
                                <TableHead className="w-28 text-right">Total (ex.)</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {selectedResponse.line_items.map((li: any, idx: number) => (
                                <TableRow key={li.id} className={li.is_additional ? 'bg-muted/30' : ''}>
                                  <TableCell className="text-muted-foreground">{idx + 1}.</TableCell>
                                  <TableCell>
                                    <span className="font-medium">{li.item_name}</span>
                                    {li.is_additional && <Badge variant="outline" className="ml-2 text-xs">Additional</Badge>}
                                  </TableCell>
                                  <TableCell>{li.quantity != null ? Number(li.quantity).toLocaleString() : '—'}</TableCell>
                                  <TableCell>{li.uom || '—'}</TableCell>
                                  <TableCell className="text-right">${Number(li.unit_cost).toLocaleString('en-AU', { minimumFractionDigits: 2 })}</TableCell>
                                  <TableCell className="text-right font-medium">${Number(li.total).toLocaleString('en-AU', { minimumFractionDigits: 2 })}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                            <TableFooter>
                              <TableRow>
                                <TableCell colSpan={5} className="text-right font-bold">Total (ex. GST)</TableCell>
                                <TableCell className="text-right font-bold text-lg">
                                  ${(selectedResponse.total_amount || selectedResponse.rough_estimate || 0).toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                                </TableCell>
                              </TableRow>
                            </TableFooter>
                          </Table>
                        </div>
                      ) : (
                        /* Rough estimate only */
                        selectedResponse.rough_estimate && (
                          <div className="p-4 border rounded-lg">
                            <p className="text-sm text-muted-foreground">Rough Estimate</p>
                            <p className="text-2xl font-bold">${selectedResponse.rough_estimate.toLocaleString('en-AU', { minimumFractionDigits: 2 })}</p>
                          </div>
                        )
                      )}

                      {/* Notes */}
                      {selectedResponse.notes && (
                        <div className="p-4 border rounded-lg">
                          <p className="text-sm font-medium mb-1">Notes / Assumptions</p>
                          <p className="text-sm text-muted-foreground whitespace-pre-wrap">{selectedResponse.notes}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-center py-8">Select a response to view details</p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
    </div>
  );
}
