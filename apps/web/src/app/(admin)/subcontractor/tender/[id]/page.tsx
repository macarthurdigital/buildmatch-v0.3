"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import PageHeader from "@/components/portal/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { toast } from "sonner";
import { logger } from "@/lib/logger";
import { type TradeType, TRADE_TYPE_LABELS } from "@/lib/types";
import { format } from 'date-fns';
import { ArrowLeft, FileText, ExternalLink, Loader2, Send, Calendar, CheckCircle, MapPin, Clock, DollarSign, Shield, Eye, Lock, Plus, Trash2 } from 'lucide-react';

const PRICING_LABELS: Record<string, string> = {
  lump_sum: 'Lump Sum',
  cost_plus: 'Cost Plus',
  schedule_of_rates: 'Schedule of Rates',
  rough_budget: 'Rough Budget Estimate',
  design_construct: 'Design & Construct',
};

interface ScopeItem {
  id: string;
  item_name: string;
  quantity: number | null;
  uom: string | null;
  description: string | null;
  order_index: number;
}

interface LineItem {
  scope_item_id: string | null;
  item_name: string;
  quantity: string;
  uom: string;
  unit_cost: string;
  is_additional: boolean;
}

export default function SubcontractorTenderDetail() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const [tender, setTender] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [existingResponse, setExistingResponse] = useState<any>(null);
  const [scopeItems, setScopeItems] = useState<ScopeItem[]>([]);
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [roughEstimate, setRoughEstimate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ndaAccepted, setNdaAccepted] = useState(false);

  useEffect(() => {
    if (id && profile) fetchData();
  }, [id, profile]);

  const fetchData = async () => {
    if (!id || !profile) return;
    try {
      const [tenderRes, responseRes, scopeRes] = await Promise.all([
        (supabase as any).from('tenders').select('*').eq('id', id).single(),
        (supabase as any).from('tender_responses').select('*').eq('tender_id', id).eq('subcontractor_id', profile.id).maybeSingle(),
        (supabase as any).from('tender_scope_items').select('*').eq('tender_id', id).order('order_index'),
      ]);

      if (tenderRes.error) throw tenderRes.error;
      setTender({ ...tenderRes.data, trade_types: (tenderRes.data as any).trade_types as TradeType[] });
      setScopeItems((scopeRes.data || []) as unknown as ScopeItem[]);

      if (responseRes.data) {
        setExistingResponse(responseRes.data);
        setNotes((responseRes.data as any).notes || '');
        setRoughEstimate((responseRes.data as any).rough_estimate?.toString() || '');

        // Load existing line items
        const { data: existingLineItems } = await (supabase as any)
          .from('tender_response_line_items')
          .select('*')
          .eq('response_id', responseRes.data.id)
          .order('order_index');

        if (existingLineItems && existingLineItems.length > 0) {
          setLineItems(existingLineItems.map((li: any) => ({
            scope_item_id: li.scope_item_id,
            item_name: li.item_name,
            quantity: li.quantity?.toString() || '',
            uom: li.uom || '',
            unit_cost: li.unit_cost?.toString() || '',
            is_additional: li.is_additional,
          })));
        } else {
          initLineItemsFromScope((scopeRes.data || []) as unknown as ScopeItem[]);
        }
      } else {
        initLineItemsFromScope((scopeRes.data || []) as unknown as ScopeItem[]);
      }
    } catch (error) {
      logger.error('Error fetching tender:', error);
      toast.error('Failed to load tender');
    } finally {
      setLoading(false);
    }
  };

  const initLineItemsFromScope = (items: ScopeItem[]) => {
    if (items.length > 0) {
      setLineItems(items.map(si => ({
        scope_item_id: si.id,
        item_name: si.item_name,
        quantity: si.quantity?.toString() || '',
        uom: si.uom || '',
        unit_cost: '',
        is_additional: false,
      })));
    }
  };

  const addAdditionalItem = () => {
    setLineItems(prev => [...prev, {
      scope_item_id: null,
      item_name: '',
      quantity: '',
      uom: '',
      unit_cost: '',
      is_additional: true,
    }]);
  };

  const updateLineItem = (idx: number, field: keyof LineItem, value: string) => {
    setLineItems(prev => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  };

  const removeAdditionalItem = (idx: number) => {
    setLineItems(prev => prev.filter((_, i) => i !== idx));
  };

  const calculateTotal = (item: LineItem) => {
    const qty = parseFloat(item.quantity) || 0;
    const cost = parseFloat(item.unit_cost) || 0;
    return qty * cost;
  };

  const grandTotal = lineItems.reduce((sum, item) => sum + calculateTotal(item), 0);
  const hasEditableAdditionalItems = lineItems.some(li => li.is_additional && li.item_name.trim());
  const parsedRoughEstimate = parseFloat(roughEstimate);
  const roughEstimateValue = Number.isFinite(parsedRoughEstimate) ? parsedRoughEstimate : null;

  const handleSubmit = async () => {
    if (!id || !profile) return;
    setSubmitting(true);
    try {
      const hasLineItems = scopeItems.length > 0 || hasEditableAdditionalItems;
      const totalAmount = hasLineItems ? grandTotal : roughEstimateValue;
      const responseEstimate = hasLineItems ? grandTotal : roughEstimateValue;

      const payload = {
        tender_id: id,
        subcontractor_id: profile.id,
        rough_estimate: responseEstimate,
        notes: notes.trim() || null,
        total_amount: totalAmount,
      };

      let responseId: string;

      if (existingResponse) {
        const { error } = await (supabase as any).from('tender_responses').update(payload).eq('id', existingResponse.id);
        if (error) throw error;
        responseId = existingResponse.id;

        // Delete old line items
        await (supabase as any).from('tender_response_line_items').delete().eq('response_id', responseId);
      } else {
        const { data, error } = await (supabase as any).from('tender_responses').insert(payload).select('id').single();
        if (error) throw error;
        responseId = data.id;
      }

      // Insert line items
      if (hasLineItems) {
        const validItems = lineItems
          .filter(li => li.item_name.trim() && (parseFloat(li.unit_cost) > 0 || !li.is_additional))
          .map((li, idx) => ({
            response_id: responseId,
            scope_item_id: li.scope_item_id || null,
            item_name: li.item_name.trim(),
            quantity: li.quantity ? parseFloat(li.quantity) : null,
            uom: li.uom.trim() || null,
            unit_cost: parseFloat(li.unit_cost) || 0,
            total: calculateTotal(li),
            is_additional: li.is_additional,
            order_index: idx,
          }));

        if (validItems.length > 0) {
          const { error: liErr } = await (supabase as any).from('tender_response_line_items').insert(validItems as any);
          if (liErr) throw liErr;
        }
      }

      toast.success(existingResponse ? 'Response updated' : 'Response submitted');
      fetchData();
    } catch (error: any) {
      logger.error('Error submitting response:', error);
      toast.error(error.message || 'Failed to submit response');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  if (!tender) {
    return (
      <div className="space-y-6">
        <div className="py-12 text-center text-muted-foreground">
          Tender not found or you don&apos;t have access.
        </div>
      </div>
    );
  }

  const docsLocked = tender.nda_required && !ndaAccepted && !existingResponse;
  const hasScopeItems = scopeItems.length > 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={tender.title}
        actions={
          <Link href="/subcontractor/tender">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <Badge variant={tender.status === "open" ? "default" : "secondary"}>
          {tender.status}
        </Badge>
        {tender.is_multi_trade ? (
          <span className="text-muted-foreground text-sm">Multi-trade</span>
        ) : (
          <span className="text-muted-foreground text-sm">
            {(tender.trade_types as TradeType[])
              .map((t) => TRADE_TYPE_LABELS[t] || t)
              .join(", ")}
          </span>
        )}
        {tender.deadline && (
          <span className="text-muted-foreground inline-flex items-center gap-1 text-sm">
            <Calendar className="h-3 w-3" />
            Due {format(new Date(tender.deadline), "MMM d, yyyy")}
            {tender.deadline_time
              ? ` at ${tender.deadline_time.substring(0, 5)}`
              : ""}
          </span>
        )}
      </div>

        {tender.description && (
          <Card>
            <CardContent className="pt-6">
              <p className="whitespace-pre-wrap">{tender.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Details grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

        {/* NDA acceptance */}
        {tender.nda_required && !ndaAccepted && !existingResponse && (
          <Card className="border-amber-500/50 bg-amber-500/5">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <Lock className="h-5 w-5 text-amber-600 mt-0.5" />
                <div className="space-y-3">
                  <div>
                    <p className="font-medium">Non-Disclosure Agreement Required</p>
                    <p className="text-sm text-muted-foreground">You must agree to the NDA before accessing full tender documents.</p>
                  </div>
                  <Button onClick={() => setNdaAccepted(true)}>I Agree to the NDA</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Documents */}
        {((tender.plans?.length > 0 || tender.schedules?.length > 0)) && (
          <Card>
            <CardHeader><CardTitle className="text-lg">Documents</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {docsLocked ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Lock className="h-4 w-4" /> Accept the NDA above to access documents.
                </div>
              ) : tender.documents_visibility === 'after_interest' && !existingResponse ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Eye className="h-4 w-4" /> Submit a response to access full documents.
                </div>
              ) : (
                <>
                  {(tender.plans || []).map((url: string, i: number) => (
                    <a key={`plan-${i}`} href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                      <FileText className="h-4 w-4" /> Plan {i + 1} <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                  {(tender.schedules || []).map((url: string, i: number) => (
                    <a key={`sched-${i}`} href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                      <FileText className="h-4 w-4" /> Schedule {i + 1} <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Response form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {existingResponse ? <CheckCircle className="h-5 w-5 text-primary" /> : <Send className="h-5 w-5" />}
              {existingResponse ? 'Your Response (submitted)' : 'Submit Your Quote'}
            </CardTitle>
            {existingResponse?.status && existingResponse.status !== 'pending' && (
              <Badge variant={existingResponse.status === 'accepted' ? 'default' : 'destructive'} className="w-fit">
                {existingResponse.status === 'accepted' ? 'Accepted' : 'Declined'}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {tender.status !== 'open' && !existingResponse ? (
              <p className="text-muted-foreground">This tender is closed and no longer accepting responses.</p>
            ) : (
              <>
                {/* Line items table */}
                {(hasScopeItems || lineItems.length > 0) && (
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-8">#</TableHead>
                          <TableHead>Item</TableHead>
                          <TableHead className="w-24">Qty</TableHead>
                          <TableHead className="w-20">UOM</TableHead>
                          <TableHead className="w-28">Cost (ex.)</TableHead>
                          <TableHead className="w-28 text-right">Total (ex.)</TableHead>
                          <TableHead className="w-10"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {lineItems.map((item, idx) => (
                          <TableRow key={idx} className={item.is_additional ? 'bg-muted/30' : ''}>
                            <TableCell className="text-muted-foreground text-sm">{idx + 1}.</TableCell>
                            <TableCell>
                              {item.is_additional ? (
                                <Input
                                  value={item.item_name}
                                  onChange={e => updateLineItem(idx, 'item_name', e.target.value)}
                                  placeholder="Item name"
                                  className="h-8 text-sm"
                                />
                              ) : (
                                <span className="text-sm font-medium">{item.item_name}</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {item.is_additional ? (
                                <Input
                                  type="number"
                                  value={item.quantity}
                                  onChange={e => updateLineItem(idx, 'quantity', e.target.value)}
                                  className="h-8 text-sm"
                                />
                              ) : (
                                <span className="text-sm">{item.quantity || '—'}</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {item.is_additional ? (
                                <Input
                                  value={item.uom}
                                  onChange={e => updateLineItem(idx, 'uom', e.target.value)}
                                  className="h-8 text-sm"
                                  placeholder="lm"
                                />
                              ) : (
                                <span className="text-sm">{item.uom || '—'}</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="relative">
                                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                                <Input
                                  type="number"
                                  value={item.unit_cost}
                                  onChange={e => updateLineItem(idx, 'unit_cost', e.target.value)}
                                  className="h-8 text-sm pl-6"
                                  placeholder="0.00"
                                />
                              </div>
                            </TableCell>
                            <TableCell className="text-right font-medium text-sm">
                              ${calculateTotal(item).toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                            </TableCell>
                            <TableCell>
                              {item.is_additional && (
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeAdditionalItem(idx)}>
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                      <TableFooter>
                        <TableRow>
                          <TableCell colSpan={5} className="text-right font-bold">Total (ex. GST)</TableCell>
                          <TableCell className="text-right font-bold text-lg">
                            ${grandTotal.toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell />
                        </TableRow>
                      </TableFooter>
                    </Table>
                  </div>
                )}

                {/* Add additional item button */}
                <Button type="button" variant="outline" size="sm" onClick={addAdditionalItem}>
                  <Plus className="h-4 w-4 mr-2" /> Add Additional Item / Suggestion
                </Button>

                {/* Rough estimate fallback for tenders without scope items */}
                {!hasScopeItems && !hasEditableAdditionalItems && (
                  <div className="space-y-2">
                    <Label htmlFor="roughEstimate">Rough Estimate ($)</Label>
                    <Input
                      id="roughEstimate"
                      type="number"
                      value={roughEstimate}
                      onChange={e => setRoughEstimate(e.target.value)}
                      placeholder="e.g. 50000"
                      min="0"
                      step="0.01"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="notes">Notes / Assumptions</Label>
                  <Textarea
                    id="notes"
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Any assumptions, exclusions, or notes about your estimate..."
                    rows={4}
                  />
                </div>
                <Button onClick={handleSubmit} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                  {existingResponse ? 'Update Response' : 'Submit Response'}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
    </div>
  );
}
