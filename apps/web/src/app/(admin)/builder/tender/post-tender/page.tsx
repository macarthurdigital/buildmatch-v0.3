'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { validateFile } from '@/lib/fileValidation';
import { TRADE_TYPE_LABELS } from '@/lib/types';
import type { TradeType } from '@/lib/types';
import type { BuilderProject } from '@/lib/projectTypes';
import { SubcontractorProfileLink } from '@/components/profile/SubcontractorProfileLink';
import { Upload, X, Loader2, FileText, Plus, Users, MapPin, Clock, Shield, Eye, Lock, ListOrdered, Trash2 } from 'lucide-react';

const PRICING_TYPES = [
  { value: 'lump_sum', label: 'Lump Sum' },
  { value: 'cost_plus', label: 'Cost Plus' },
  { value: 'schedule_of_rates', label: 'Schedule of Rates' },
  { value: 'rough_budget', label: 'Rough Budget Estimate' },
  { value: 'design_construct', label: 'Design & Construct' },
];

const PAYMENT_TERMS = [
  { value: '7', label: '7 days' },
  { value: '14', label: '14 days' },
  { value: '30', label: '30 days' },
  { value: '30+', label: '30+ days (details required)' },
];

const AU_STATES = ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'];

interface PreferredContact {
  id: string;
  subcontractor_id: string;
  profile: { id: string; full_name: string; company_name: string | null };
}

export default function PostTender() {
  const router = useRouter();
  const { profile } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  // Basic details
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isMultiTrade, setIsMultiTrade] = useState(false);
  const [selectedTrades, setSelectedTrades] = useState<TradeType[]>([]);
  const [customTrades, setCustomTrades] = useState<string[]>([]);
  const [newCustomTrade, setNewCustomTrade] = useState('');

  // Project link
  const [projects, setProjects] = useState<BuilderProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');

  // Location
  const [suburb, setSuburb] = useState('');
  const [postcode, setPostcode] = useState('');
  const [state, setState] = useState('');

  // Timing
  const [estimatedStartDate, setEstimatedStartDate] = useState('');
  const [estimatedDuration, setEstimatedDuration] = useState('');

  // Pricing & Payment
  const [pricingType, setPricingType] = useState('lump_sum');
  const [paymentTerms, setPaymentTerms] = useState('');

  // Deadline (date + time)
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadlineTime, setDeadlineTime] = useState('17:00');

  // Site visit & NDA
  const [siteVisitRequired, setSiteVisitRequired] = useState(false);
  const [ndaRequired, setNdaRequired] = useState(false);

  // Document visibility
  const [documentsVisibility, setDocumentsVisibility] = useState<'immediate' | 'after_interest'>('immediate');

  // Files
  const [planFiles, setPlanFiles] = useState<File[]>([]);
  const [scheduleFiles, setScheduleFiles] = useState<File[]>([]);

  // Scope items
  const [scopeItems, setScopeItems] = useState<{ item_name: string; quantity: string; uom: string; description: string }[]>([]);

  // Invite subcontractors
  const [preferredContacts, setPreferredContacts] = useState<PreferredContact[]>([]);
  const [selectedInvites, setSelectedInvites] = useState<string[]>([]);

  const tradeOptions = (Object.entries(TRADE_TYPE_LABELS) as [TradeType, string][]).sort((a, b) => a[1].localeCompare(b[1]));

  useEffect(() => {
    if (profile) {
      fetchProjects();
      fetchPreferredContacts();
    }
  }, [profile]);

  const fetchProjects = async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('builder_projects')
      .select('*')
      .eq('builder_id', profile.id)
      .eq('status', 'active')
      .order('name');
    setProjects((data || []) as unknown as BuilderProject[]);
  };

  const fetchPreferredContacts = async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('preferred_contacts')
      .select('id, subcontractor_id, profile:profiles!preferred_contacts_subcontractor_id_fkey(id, full_name, company_name)')
      .eq('builder_id', profile.id);
    setPreferredContacts((data || []) as unknown as PreferredContact[]);
  };

  const uploadFiles = async (files: File[]): Promise<string[]> => {
    if (!profile || files.length === 0) return [];
    const urls: string[] = [];
    for (const file of files) {
      const ext = file.name.split('.').pop();
      const path = `${profile.user_id}/tenders/${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`;
      const { error } = await supabase.storage.from('job-attachments').upload(path, file);
      if (error) throw error;
      const { data } = supabase.storage.from('job-attachments').getPublicUrl(path);
      urls.push(data.publicUrl);
    }
    return urls;
  };

  const handleSubmit = async () => {
    if (!profile) return;
    if (!title.trim()) { toast.error('Title is required'); return; }
    if (selectedTrades.length === 0 && customTrades.length === 0 && !isMultiTrade) { toast.error('Select at least one trade'); return; }
    if (!suburb.trim() || !state) { toast.error('Location (suburb & state) is required'); return; }
    if (!pricingType) { toast.error('Pricing type is required'); return; }

    setIsLoading(true);
    try {
      const [planUrls, scheduleUrls] = await Promise.all([
        uploadFiles(planFiles),
        uploadFiles(scheduleFiles),
      ]);

      const { data: tender, error } = await (supabase as any).from('tenders').insert({
        builder_id: profile.id,
        project_id: selectedProjectId && selectedProjectId !== 'none' ? selectedProjectId : null,
        title: title.trim(),
        description: description.trim() || null,
        trade_types: (isMultiTrade ? [] : [...selectedTrades, ...customTrades]) as any,
        is_multi_trade: isMultiTrade,
        plans: planUrls,
        schedules: scheduleUrls,
        deadline: deadlineDate || null,
        deadline_time: deadlineTime || null,
        suburb: suburb.trim(),
        postcode: postcode.trim() || null,
        state,
        estimated_start_date: estimatedStartDate || null,
        estimated_duration: estimatedDuration.trim() || null,
        pricing_type: pricingType,
        site_visit_required: siteVisitRequired,
        nda_required: ndaRequired,
        documents_visibility: documentsVisibility,
        payment_terms: paymentTerms || null,
      } as any).select('id').single();

      if (error) throw error;

      // Insert scope items
      if (scopeItems.length > 0) {
        const scopeRows = scopeItems
          .filter(si => si.item_name.trim())
          .map((si, idx) => ({
            tender_id: tender.id,
            item_name: si.item_name.trim(),
            quantity: si.quantity ? parseFloat(si.quantity) : null,
            uom: si.uom.trim() || null,
            description: si.description.trim() || null,
            order_index: idx,
          }));
        if (scopeRows.length > 0) {
          const { error: scopeErr } = await (supabase as any).from('tender_scope_items').insert(scopeRows as any);
          if (scopeErr) logger.error('Error inserting scope items:', scopeErr);
        }
      }

      // Insert tender invites
      if (selectedInvites.length > 0) {
        const inviteRows = selectedInvites.map(subId => ({
          tender_id: tender.id,
          subcontractor_id: subId,
        }));
        const { error: invErr } = await (supabase as any).from('tender_invites').insert(inviteRows as any);
        if (invErr) logger.error('Error inserting tender invites:', invErr);
      }

      toast.success('Tender posted successfully!');
      router.push(`/builder/tender/${tender.id}` as Parameters<typeof router.push>[0]);
    } catch (error: any) {
      logger.error('Error posting tender:', error);
      toast.error(error.message || 'Failed to post tender');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileAdd = (files: FileList | null, setter: React.Dispatch<React.SetStateAction<File[]>>) => {
    if (!files) return;
    const valid: File[] = [];
    for (const file of Array.from(files)) {
      const result = validateFile(file, 'documents');
      if (result.valid) valid.push(file);
      else toast.error(`${file.name}: ${result.error}`);
    }
    setter(prev => [...prev, ...valid]);
  };

  const toggleTrade = (trade: TradeType) => {
    setSelectedTrades(prev =>
      prev.includes(trade) ? prev.filter(t => t !== trade) : [...prev, trade]
    );
  };

  const addCustomTrade = () => {
    const trimmed = newCustomTrade.trim();
    if (!trimmed) return;
    if (customTrades.includes(trimmed)) { toast.error('Trade already added'); return; }
    setCustomTrades(prev => [...prev, trimmed]);
    setNewCustomTrade('');
  };

  const toggleInvite = (subId: string) => {
    setSelectedInvites(prev =>
      prev.includes(subId) ? prev.filter(id => id !== subId) : [...prev, subId]
    );
  };

  return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Post a Tender</h1>
          <p className="text-muted-foreground">Upload plans and invite subcontractors for pricing</p>
        </div>

        {/* Private invite notice */}
        <div className="flex items-start gap-3 p-4 rounded-lg bg-primary/5 border border-primary/20">
          <Lock className="h-5 w-5 text-primary mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium text-foreground">Private &amp; Invite-Only</p>
            <p className="text-xs text-muted-foreground">
              Tenders are only visible to subcontractors you specifically invite. After posting, you'll be able to generate a shareable invite link for off-platform contacts (via SMS, email, WhatsApp, etc.).</p>
          </div>
        </div>

        {/* Basic Details */}
        <Card>
          <CardHeader>
            <CardTitle>Tender Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="title">Tender Title *</Label>
              <Input id="title" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. New Residential Build - Mosman" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe the scope of works..." rows={4} />
            </div>

            <div className="space-y-2">
              <Label>Link to Project (optional)</Label>
              <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                <SelectTrigger><SelectValue placeholder="Select a project" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No project</SelectItem>
                  {projects.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Trade type */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Trade Types *</Label>
                <div className="flex items-center gap-2">
                  <Switch checked={isMultiTrade} onCheckedChange={setIsMultiTrade} />
                  <span className="text-sm text-muted-foreground">Multi-trade (all trades)</span>
                </div>
              </div>
              {!isMultiTrade && (
                <div className="space-y-3">
                  {/* Trade dropdown */}
                  <Select
                    onValueChange={(value) => {
                      const trade = value as TradeType;
                      if (!selectedTrades.includes(trade)) {
                        setSelectedTrades(prev => [...prev, trade]);
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a trade..." />
                    </SelectTrigger>
                    <SelectContent>
                      {tradeOptions
                        .filter(([key]) => !selectedTrades.includes(key))
                        .map(([key, label]) => (
                          <SelectItem key={key} value={key}>{label}</SelectItem>
                        ))}
                    </SelectContent>
                  </Select>

                  {/* Selected trades */}
                  {(selectedTrades.length > 0 || customTrades.length > 0) && (
                    <div className="flex flex-wrap gap-2">
                      {selectedTrades.map(trade => (
                        <Badge key={trade} variant="secondary" className="gap-1 pr-1">
                          {TRADE_TYPE_LABELS[trade] || trade}
                          <button type="button" onClick={() => setSelectedTrades(prev => prev.filter(t => t !== trade))} className="ml-1 rounded-full hover:bg-muted p-0.5">
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                      {customTrades.map(t => (
                        <Badge key={t} variant="outline" className="gap-1 pr-1 border-primary/30 text-primary">
                          {t}
                          <button type="button" onClick={() => setCustomTrades(prev => prev.filter(ct => ct !== t))} className="ml-1 rounded-full hover:bg-muted p-0.5">
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Custom trade input */}
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Trade not listed?</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        value={newCustomTrade}
                        onChange={e => setNewCustomTrade(e.target.value)}
                        placeholder="Enter custom trade name..."
                        className="flex-1"
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomTrade(); } }}
                      />
                      <Button type="button" variant="outline" size="sm" onClick={addCustomTrade} disabled={!newCustomTrade.trim()}>
                        <Plus className="h-4 w-4 mr-1" /> Add
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Location */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5" /> Project Location *</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="suburb">Suburb *</Label>
                <Input id="suburb" value={suburb} onChange={e => setSuburb(e.target.value)} placeholder="e.g. Mosman" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="postcode">Postcode</Label>
                <Input id="postcode" value={postcode} onChange={e => setPostcode(e.target.value)} placeholder="e.g. 2088" maxLength={4} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>State *</Label>
              <Select value={state} onValueChange={setState}>
                <SelectTrigger><SelectValue placeholder="Select state" /></SelectTrigger>
                <SelectContent>
                  {AU_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Timing */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5" /> Timing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startDate">Estimated Start Date</Label>
                <Input id="startDate" type="date" value={estimatedStartDate} onChange={e => setEstimatedStartDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">Estimated Duration</Label>
                <Input id="duration" value={estimatedDuration} onChange={e => setEstimatedDuration(e.target.value)} placeholder="e.g. 6 months" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pricing & Payment */}
        <Card>
          <CardHeader>
            <CardTitle>Pricing & Payment</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Pricing Type *</Label>
              <Select value={pricingType} onValueChange={setPricingType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRICING_TYPES.map(pt => (
                    <SelectItem key={pt.value} value={pt.value}>{pt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Payment Terms (optional but recommended)</Label>
              <Select value={paymentTerms} onValueChange={setPaymentTerms}>
                <SelectTrigger><SelectValue placeholder="Select payment terms" /></SelectTrigger>
                <SelectContent>
                  {PAYMENT_TERMS.map(pt => (
                    <SelectItem key={pt.value} value={pt.value}>{pt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Sets expectations for subcontractors before they price. Builds trust.</p>
            </div>
          </CardContent>
        </Card>

        {/* Deadline */}
        <Card>
          <CardHeader>
            <CardTitle>Response Deadline</CardTitle>
            <CardDescription>When should responses close? Adding a time removes ambiguity.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="deadlineDate">Date</Label>
                <Input id="deadlineDate" type="date" value={deadlineDate} onChange={e => setDeadlineDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="deadlineTime">Time</Label>
                <Input id="deadlineTime" type="time" value={deadlineTime} onChange={e => setDeadlineTime(e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Scope Items */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ListOrdered className="h-5 w-5" /> Scope of Work Items</CardTitle>
            <CardDescription>Define line items that subcontractors will price. They can also add their own additional items.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {scopeItems.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-start p-3 border rounded-lg">
                <div className="col-span-4 space-y-1">
                  <Label className="text-xs">Item Name *</Label>
                  <Input
                    value={item.item_name}
                    onChange={e => {
                      const updated = [...scopeItems];
                      updated[idx] = { ...updated[idx], item_name: e.target.value };
                      setScopeItems(updated);
                    }}
                    placeholder="e.g. Floor Framing"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">Qty</Label>
                  <Input
                    type="number"
                    value={item.quantity}
                    onChange={e => {
                      const updated = [...scopeItems];
                      updated[idx] = { ...updated[idx], quantity: e.target.value };
                      setScopeItems(updated);
                    }}
                    placeholder="345"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">UOM</Label>
                  <Input
                    value={item.uom}
                    onChange={e => {
                      const updated = [...scopeItems];
                      updated[idx] = { ...updated[idx], uom: e.target.value };
                      setScopeItems(updated);
                    }}
                    placeholder="lm, m², ea"
                  />
                </div>
                <div className="col-span-3 space-y-1">
                  <Label className="text-xs">Description</Label>
                  <Input
                    value={item.description}
                    onChange={e => {
                      const updated = [...scopeItems];
                      updated[idx] = { ...updated[idx], description: e.target.value };
                      setScopeItems(updated);
                    }}
                    placeholder="Optional details"
                  />
                </div>
                <div className="col-span-1 flex items-end pb-0.5">
                  <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" onClick={() => setScopeItems(prev => prev.filter((_, i) => i !== idx))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() => setScopeItems(prev => [...prev, { item_name: '', quantity: '', uom: '', description: '' }])}
            >
              <Plus className="h-4 w-4 mr-2" /> Add Scope Item
            </Button>
            {scopeItems.length === 0 && (
              <p className="text-xs text-muted-foreground">No scope items defined. Subcontractors will provide a general rough estimate instead of line-item pricing.</p>
            )}
          </CardContent>
        </Card>

        {/* Documents */}
        <Card>
          <CardHeader>
            <CardTitle>Attachments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Document visibility */}
            <div className="space-y-3">
              <Label className="flex items-center gap-2"><Eye className="h-4 w-4" /> Document Visibility</Label>
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="radio" name="docVisibility" checked={documentsVisibility === 'immediate'} onChange={() => setDocumentsVisibility('immediate')} className="accent-primary" />
                  Documents visible immediately
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="radio" name="docVisibility" checked={documentsVisibility === 'after_interest'} onChange={() => setDocumentsVisibility('after_interest')} className="accent-primary" />
                  Visible after expression of interest
                </label>
              </div>
            </div>

            {/* Plans & Documents upload */}
            <div className="space-y-2">
              <Label>Plans & Documents</Label>
              <div className="border-2 border-dashed rounded-lg p-4">
                <label className="flex flex-col items-center gap-2 cursor-pointer">
                  <Upload className="h-6 w-6 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Upload plans, specs, or other documents</span>
                  <input type="file" multiple className="hidden" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xlsx,.xls,.csv" onChange={e => handleFileAdd(e.target.files, setPlanFiles)} />
                </label>
              </div>
              {planFiles.length > 0 && (
                <div className="space-y-1">
                  {planFiles.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <span className="flex-1 truncate">{f.name}</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setPlanFiles(prev => prev.filter((_, j) => j !== i))}>
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Schedules */}
            <div className="space-y-2">
              <Label>Schedules & Additional Files</Label>
              <div className="border-2 border-dashed rounded-lg p-4">
                <label className="flex flex-col items-center gap-2 cursor-pointer">
                  <Upload className="h-6 w-6 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Upload schedules, BOQs, or any other files</span>
                  <input type="file" multiple className="hidden" accept=".pdf,.jpg,.jpeg,.png,.webp,.xlsx,.xls,.csv,.doc,.docx" onChange={e => handleFileAdd(e.target.files, setScheduleFiles)} />
                </label>
              </div>
              {scheduleFiles.length > 0 && (
                <div className="space-y-1">
                  {scheduleFiles.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <span className="flex-1 truncate">{f.name}</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setScheduleFiles(prev => prev.filter((_, j) => j !== i))}>
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Site Visit & NDA */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5" /> Requirements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3 p-3 border rounded-lg">
              <Checkbox checked={siteVisitRequired} onCheckedChange={(v) => setSiteVisitRequired(!!v)} />
              <div>
                <p className="text-sm font-medium">Site Visit Required Before Pricing</p>
                <p className="text-xs text-muted-foreground">Subcontractors must complete a site visit before submitting their price. Visit scheduling happens inside the platform.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 border rounded-lg">
              <Checkbox checked={ndaRequired} onCheckedChange={(v) => setNdaRequired(!!v)} />
              <div>
                <p className="text-sm font-medium">NDA Required Before Access to Full Documents</p>
                <p className="text-xs text-muted-foreground">Subcontractors must agree to a non-disclosure agreement before downloading tender documents.</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Invite Subcontractors */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Invite Subcontractors</CardTitle>
            <CardDescription>Select from your preferred contacts to invite to this tender</CardDescription>
          </CardHeader>
          <CardContent>
            {preferredContacts.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No preferred contacts yet. You can add subcontractors to your contacts from the{' '}
                <Link href="/builder/preferred-contacts" className="text-primary underline">Preferred Contacts</Link> page.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {preferredContacts.map(pc => (
                  <label key={pc.subcontractor_id} className="flex items-center gap-3 p-2 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                    <Checkbox
                      checked={selectedInvites.includes(pc.subcontractor_id)}
                      onCheckedChange={() => toggleInvite(pc.subcontractor_id)}
                    />
                    <div>
                      <p className="text-sm font-medium">
                        <SubcontractorProfileLink
                          profileId={pc.profile.id}
                          displayName={pc.profile.full_name}
                          companyName={pc.profile.company_name}
                        />
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            )}
            {selectedInvites.length > 0 && (
              <p className="text-xs text-muted-foreground mt-2">{selectedInvites.length} subcontractor(s) will be invited</p>
            )}
          </CardContent>
        </Card>

        <Button onClick={handleSubmit} disabled={isLoading} className="w-full" size="lg">
          {isLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Posting...</> : 'Post Tender'}
        </Button>
      </div>
  );
}
