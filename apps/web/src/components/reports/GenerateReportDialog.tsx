import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuthHeaders } from '@/hooks/useAuthHeaders';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { format, startOfMonth, subMonths } from 'date-fns';
import { Loader2 } from 'lucide-react';

interface GenerateReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
  createdBy: string;
  onGenerated: () => void;
}

export default function GenerateReportDialog({
  open,
  onOpenChange,
  projectId,
  projectName,
  createdBy,
  onGenerated,
}: GenerateReportDialogProps) {
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = startOfMonth(subMonths(now, i));
    return { value: format(d, 'yyyy-MM-dd'), label: format(d, 'MMMM yyyy') };
  });

  const [selectedMonth, setSelectedMonth] = useState(months[0].value);
  const [generating, setGenerating] = useState(false);
  const { getHeaders } = useAuthHeaders();

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      // Aggregate report data
      const monthStart = new Date(selectedMonth);
      const monthEnd = new Date(monthStart);
      monthEnd.setMonth(monthEnd.getMonth() + 1);

      // Fetch jobs for this project
      const { data: jobs } = await supabase
        .from('jobs')
        .select('id, title, status, budget_max, trade_type')
        .eq('project_id', projectId);

      const jobIds = (jobs || []).map((j: any) => j.id);

      // Fetch milestones
      let milestones: any[] = [];
      if (jobIds.length > 0) {
        const { data } = await supabase
          .from('job_milestones')
          .select('*')
          .in('job_id', jobIds)
          .order('order_index');
        milestones = data || [];
      }

      // Fetch accepted bids (actuals)
      let bids: any[] = [];
      if (jobIds.length > 0) {
        const { data } = await supabase
          .from('bids')
          .select('job_id, amount, status')
          .in('job_id', jobIds)
          .eq('status', 'accepted');
        bids = data || [];
      }

      // Fetch site diary photos for the month
      const { data: diaryEntries } = await supabase
        .from('site_diary_entries')
        .select('photos, entry_date, notes')
        .eq('project_id', projectId)
        .gte('entry_date', format(monthStart, 'yyyy-MM-dd'))
        .lt('entry_date', format(monthEnd, 'yyyy-MM-dd'))
        .order('entry_date', { ascending: false });

      const diaryPhotos = (diaryEntries || []).flatMap((e: any) => e.photos || []);

      // Fetch milestone progress photos
      const milestonePhotos = milestones.flatMap((m: any) => m.progress_photos || []);

      // Total budget: same as Budget tab (project budget or sum of line items)
      let totalBudget = 0;
      try {
        const headers = (await getHeaders()) as Record<string, string>;
        const res = await fetch(`/api/projects/${projectId}/budget/summary`, { headers });
        if (res.ok) {
          const data = await res.json();
          totalBudget = Number(data.totalBudget) ?? 0;
        }
      } catch {
        totalBudget = 0;
      }

      // Calculate budget vs actuals
      const totalSpent = bids.reduce((sum: number, b: any) => sum + (b.amount || 0), 0);
      const totalPaid = milestones
        .filter((m: any) => m.status === 'paid')
        .reduce((sum: number, m: any) => sum + m.amount, 0);

      // Upcoming milestones (pending/in_progress)
      const upcomingMilestones = milestones
        .filter((m: any) => m.status === 'pending' || m.status === 'requested')
        .slice(0, 10)
        .map((m: any) => ({ title: m.title, amount: m.amount, status: m.status }));

      // Completed milestones
      const completedMilestones = milestones
        .filter((m: any) => m.status === 'paid' || m.status === 'approved')
        .map((m: any) => ({ title: m.title, amount: m.amount, status: m.status }));

      // Build report data
      const reportData = {
        projectName,
        reportMonth: format(monthStart, 'MMMM yyyy'),
        totalBudget,
        totalSpent,
        totalPaid,
        budgetRemaining: totalBudget - totalSpent,
        budgetUtilisation: totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0,
        jobSummary: (jobs || []).map((j: any) => ({
          title: j.title,
          status: j.status,
          budget: j.budget_max,
          accepted: bids.find((b: any) => b.job_id === j.id)?.amount || null,
        })),
        upcomingMilestones,
        completedMilestones,
        photos: [...diaryPhotos, ...milestonePhotos].slice(0, 12),
        photoCount: diaryPhotos.length + milestonePhotos.length,
        diaryNotes: (diaryEntries || [])
          .filter((e: any) => e.notes)
          .slice(0, 5)
          .map((e: any) => ({ date: e.entry_date, notes: e.notes })),
      };

      // Insert report
      const { error } = await supabase.from('project_reports').insert({
        project_id: projectId,
        created_by: createdBy,
        report_month: selectedMonth,
        report_data: reportData,
        generated_type: 'manual',
        status: 'draft',
      });

      if (error) throw error;
      toast.success('Report generated! Review it before publishing.');
      onGenerated();
      onOpenChange(false);
    } catch (err) {
      logger.error('Error generating report:', err);
      toast.error('Failed to generate report');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Generate Project Status Report</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            This will aggregate site photos, budget vs. actuals, and milestone progress
            into a professional report you can share with your client.
          </p>
          <div>
            <Label>Report Month</Label>
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {months.map((m) => (
                  <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleGenerate} disabled={generating}>
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              'Generate Report'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
