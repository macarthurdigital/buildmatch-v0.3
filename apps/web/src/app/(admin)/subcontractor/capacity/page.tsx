'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import PageHeader from '@/components/portal/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { type TradeType, TRADE_TYPE_LABELS, AUSTRALIAN_STATES } from '@/lib/types';
import { Plus, Trash2, Calendar, MapPin, Wrench, Edit2, X, Check } from 'lucide-react';
import { format } from 'date-fns';
import { logger } from '@/lib/logger';

interface CapacityEntry {
  id: string;
  profile_id: string;
  trade: TradeType;
  service_area: string;
  state: string | null;
  start_date: string;
  end_date: string;
  preferred_job_size: string | null;
  notes: string | null;
  workers_available: number | null;
  created_at: string;
  updated_at: string;
}

const MAX_ENTRIES = 3;

export default function SubcontractorCapacity() {
  const { profile } = useAuth();
  const [entries, setEntries] = useState<CapacityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [trade, setTrade] = useState<TradeType | ''>('');
  const [serviceArea, setServiceArea] = useState('');
  const [state, setState] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [preferredJobSize, setPreferredJobSize] = useState('');
  const [notes, setNotes] = useState('');
  const [workersAvailable, setWorkersAvailable] = useState('');

  useEffect(() => {
    if (profile) fetchEntries();
  }, [profile]);

  const fetchEntries = async () => {
    if (!profile) return;
    try {
      // subcontractor_capacity is not in generated Supabase types; use cast for untyped access
      const { data, error } = await (
        supabase as unknown as { from: (t: string) => { select: (s: string) => { eq: (c: string, v: string) => { order: (c: string, o: any) => Promise<{ data: any; error: any }> } } } }
      )
        .from('subcontractor_capacity')
        .select('*')
        .eq('profile_id', profile.id)
        .order('start_date', { ascending: true });
      if (error) throw error;
      setEntries((data as CapacityEntry[]) || []);
    } catch (err) {
      logger.error('Error fetching capacity:', err);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setTrade('');
    setServiceArea('');
    setState('');
    setStartDate('');
    setEndDate('');
    setPreferredJobSize('');
    setNotes('');
    setWorkersAvailable('');
    setShowForm(false);
    setEditingId(null);
  };

  const startEdit = (entry: CapacityEntry) => {
    setTrade(entry.trade);
    setServiceArea(entry.service_area);
    setState(entry.state || '');
    setStartDate(entry.start_date);
    setEndDate(entry.end_date);
    setPreferredJobSize(entry.preferred_job_size || '');
    setNotes(entry.notes || '');
    setWorkersAvailable(entry.workers_available != null ? String(entry.workers_available) : '');
    setEditingId(entry.id);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!profile || !trade || !serviceArea || !state || !startDate || !endDate) {
      toast({ title: 'Missing fields', description: 'Please fill in trade, area, state, and date range.', variant: 'destructive' });
      return;
    }
    if (new Date(endDate) <= new Date(startDate)) {
      toast({ title: 'Invalid dates', description: 'End date must be after start date.', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const workersValue = workersAvailable.trim() === ''
        ? null
        : Math.max(1, parseInt(workersAvailable, 10) || 1);
      const payload = {
        profile_id: profile.id,
        trade,
        service_area: serviceArea,
        state,
        start_date: startDate,
        end_date: endDate,
        preferred_job_size: preferredJobSize || null,
        notes: notes || null,
        workers_available: workersValue,
      };

      if (editingId) {
        // subcontractor_capacity is not in generated Supabase types
        const { error } = await (
          supabase as unknown as { from: (t: string) => { update: (v: any) => { eq: (c: string, v: string) => Promise<{ error: any }> } } }
        )
          .from('subcontractor_capacity')
          .update(payload)
          .eq('id', editingId);
        if (error) throw error;
        toast({ title: 'Updated', description: 'Capacity entry updated.' });
      } else {
        if (entries.length >= MAX_ENTRIES) {
          toast({ title: 'Limit reached', description: `Maximum ${MAX_ENTRIES} active capacity entries allowed.`, variant: 'destructive' });
          return;
        }
        // subcontractor_capacity is not in generated Supabase types
        const { error } = await (
          supabase as unknown as { from: (t: string) => { insert: (v: any) => Promise<{ error: any }> } }
        )
          .from('subcontractor_capacity')
          .insert(payload);
        if (error) throw error;
        toast({ title: 'Added', description: 'Capacity entry created.' });
      }

      resetForm();
      fetchEntries();
    } catch (err: any) {
      logger.error('Capacity save failed', err);
      toast({
        title: "Couldn't save capacity",
        description: 'Please check required fields and try again. Contact support if it keeps happening.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      // subcontractor_capacity is not in generated Supabase types
      const { error } = await (
        supabase as unknown as { from: (t: string) => { delete: () => { eq: (c: string, v: string) => Promise<{ error: any }> } } }
      )
        .from('subcontractor_capacity')
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast({ title: 'Removed', description: 'Capacity entry deleted.' });
      fetchEntries();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const isExpired = (endDate: string) => new Date(endDate) < new Date();
  const activeEntries = entries.filter(e => !isExpired(e.end_date));
  const expiredEntries = entries.filter(e => isExpired(e.end_date));

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <Card><CardContent className="pt-6"><div className="h-48 bg-muted animate-pulse rounded-lg" /></CardContent></Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Upcoming Capacity"
        description="Let builders know when and where you're available for work"
        actions={
          !showForm && activeEntries.length < MAX_ENTRIES ? (
            <Button onClick={() => setShowForm(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Add Capacity
            </Button>
          ) : undefined
        }
      />

        {/* Add / Edit Form */}
        {showForm && (
          <Card className="border-primary/30">
            <CardHeader>
              <CardTitle className="text-lg">{editingId ? 'Edit' : 'Add'} Capacity Entry</CardTitle>
              <CardDescription>
                {activeEntries.length}/{MAX_ENTRIES} entries used. Entries auto-expire after the end date.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trade *</Label>
                  <Select value={trade} onValueChange={(v) => setTrade(v as TradeType)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a trade" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(TRADE_TYPE_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>State *</Label>
                  <Select value={state} onValueChange={setState}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select state" />
                    </SelectTrigger>
                    <SelectContent>
                      {AUSTRALIAN_STATES.map(s => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Suburb / Region *</Label>
                <Input
                  value={serviceArea}
                  onChange={(e) => setServiceArea(e.target.value)}
                  placeholder="e.g. Eastern Suburbs, Inner West, Geelong"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Available From *</Label>
                  <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Available Until *</Label>
                  <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Preferred Job Size (optional)</Label>
                <Select value={preferredJobSize} onValueChange={setPreferredJobSize}>
                  <SelectTrigger>
                    <SelectValue placeholder="Any size" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="small">Small (1–3 days)</SelectItem>
                    <SelectItem value="medium">Medium (1–2 weeks)</SelectItem>
                    <SelectItem value="large">Large (2+ weeks)</SelectItem>
                    <SelectItem value="any">Any size</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Workers available (optional)</Label>
                <Input
                  type="number"
                  min={1}
                  step={1}
                  placeholder="e.g. 2"
                  value={workersAvailable}
                  onChange={(e) => setWorkersAvailable(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Notes (optional)</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any additional details about your availability..."
                  rows={3}
                  maxLength={500}
                />
              </div>

              <div className="flex gap-3">
                <Button onClick={handleSave} disabled={saving} className="gap-2">
                  <Check className="h-4 w-4" />
                  {saving ? 'Saving...' : editingId ? 'Update' : 'Add Entry'}
                </Button>
                <Button variant="outline" onClick={resetForm} className="gap-2">
                  <X className="h-4 w-4" />
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Active Entries */}
        {activeEntries.length === 0 && !showForm ? (
          <Card>
            <CardContent className="pt-6">
              <div className="text-center py-8 text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-3 opacity-40" />
                <p className="font-medium">No upcoming capacity listed</p>
                <p className="text-sm mt-1">Add your availability to help builders find you for upcoming work.</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {activeEntries.map(entry => (
              <Card key={entry.id} className="border-l-4 border-l-primary">
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Wrench className="h-4 w-4 text-primary" />
                        <span className="font-semibold">{TRADE_TYPE_LABELS[entry.trade]}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="h-4 w-4" />
                        <span>{entry.service_area}, {entry.state}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        <span>{format(new Date(entry.start_date), 'dd MMM yyyy')} – {format(new Date(entry.end_date), 'dd MMM yyyy')}</span>
                      </div>
                      {entry.preferred_job_size && (
                        <Badge variant="secondary" className="text-xs">
                          {entry.preferred_job_size === 'small' ? 'Small (1–3 days)' :
                           entry.preferred_job_size === 'medium' ? 'Medium (1–2 weeks)' :
                           entry.preferred_job_size === 'large' ? 'Large (2+ weeks)' : 'Any size'}
                        </Badge>
                      )}
                      {entry.workers_available != null && entry.workers_available >= 1 && (
                        <p className="text-sm text-muted-foreground">
                          {entry.workers_available} {entry.workers_available === 1 ? 'worker' : 'workers'} available
                        </p>
                      )}
                      {entry.notes && (
                        <p className="text-sm text-muted-foreground mt-1">{entry.notes}</p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" onClick={() => startEdit(entry)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDelete(entry.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Expired entries */}
        {expiredEntries.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-medium text-muted-foreground">Expired Entries</h3>
            {expiredEntries.map(entry => (
              <Card key={entry.id} className="opacity-60">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 text-sm">
                      <span>{TRADE_TYPE_LABELS[entry.trade]}</span>
                      <span className="text-muted-foreground">•</span>
                      <span className="text-muted-foreground">{entry.service_area}, {entry.state}</span>
                      {entry.workers_available != null && entry.workers_available >= 1 && (
                        <>
                          <span className="text-muted-foreground">•</span>
                          <span className="text-muted-foreground">{entry.workers_available} {entry.workers_available === 1 ? 'worker' : 'workers'}</span>
                        </>
                      )}
                      <Badge variant="outline" className="text-xs">Expired</Badge>
                    </div>
                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDelete(entry.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
    </div>
  );
}
