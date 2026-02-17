'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { format } from 'date-fns';
import {
  Building2, DollarSign, CheckCircle, Clock, Camera, FileText, AlertTriangle,
} from 'lucide-react';

export default function SharedReport() {
  const params = useParams();
  const token = typeof params?.id === 'string' ? params.id : undefined;
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    (async () => {
      const { data, error: err } = await (supabase as any)
        .from('project_reports')
        .select('*')
        .eq('share_token', token)
        .eq('status', 'published')
        .single();
      if (err || !data) {
        setError('Report not found or not yet published.');
      } else {
        setReport(data);
      }
      setLoading(false);
    })();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Loading report...</div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="max-w-md w-full">
          <CardContent className="py-12 text-center">
            <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const data = report.report_data as any;

  return (
    <div className="min-h-screen bg-linear-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900 pt-20">
      {/* Header */}
      <div className="bg-linear-to-r from-slate-900 to-slate-800 text-white">
        <div className="max-w-4xl mx-auto px-6 py-10">
          <div className="flex items-center gap-3 mb-2 opacity-70">
            <Building2 className="h-5 w-5" />
            <span className="text-sm tracking-wider uppercase">Project Status Report</span>
          </div>
          <h1 className="text-3xl font-bold mb-1">{data.projectName}</h1>
          <p className="text-lg opacity-80">{data.reportMonth}</p>
          <p className="text-xs opacity-50 mt-4">
            Generated {format(new Date(report.created_at), 'MMMM d, yyyy')} · Powered by BuildMatch
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        {/* Budget Overview */}
        <section>
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-primary" />
            Budget Overview
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-4 pb-3">
                <p className="text-sm text-muted-foreground">Total Budget</p>
                <p className="text-2xl font-bold">${Number(data.totalBudget || 0).toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-3">
                <p className="text-sm text-muted-foreground">Contracted</p>
                <p className="text-2xl font-bold">${Number(data.totalSpent || 0).toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-3">
                <p className="text-sm text-muted-foreground">Paid to Date</p>
                <p className="text-2xl font-bold">${Number(data.totalPaid || 0).toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-3">
                <p className="text-sm text-muted-foreground">Remaining</p>
                <p className="text-2xl font-bold">${Number(data.budgetRemaining || 0).toLocaleString()}</p>
              </CardContent>
            </Card>
          </div>
          {data.budgetUtilisation != null && (
            <div className="mt-4">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-muted-foreground">Budget Utilisation</span>
                <span className="font-medium">{data.budgetUtilisation}%</span>
              </div>
              <Progress value={data.budgetUtilisation} className="h-2" />
            </div>
          )}
        </section>

        <Separator />

        {/* Job Summary */}
        {data.jobSummary?.length > 0 && (
          <section>
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Job Summary
            </h2>
            <div className="space-y-2">
              {data.jobSummary.map((job: any, i: number) => (
                <Card key={i}>
                  <CardContent className="p-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{job.title}</p>
                      {job.budget && (
                        <p className="text-xs text-muted-foreground">
                          Budget: ${Number(job.budget).toLocaleString()}
                          {job.accepted && ` · Contracted: $${Number(job.accepted).toLocaleString()}`}
                        </p>
                      )}
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {job.status?.replace('_', ' ')}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Milestones */}
        {(data.completedMilestones?.length > 0 || data.upcomingMilestones?.length > 0) && (
          <>
            <Separator />
            <section>
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-primary" />
                Milestones
              </h2>
              {data.completedMilestones?.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Completed</h3>
                  <div className="space-y-1">
                    {data.completedMilestones.map((m: any, i: number) => (
                      <div key={i} className="flex justify-between items-center text-sm py-1.5 px-3 rounded bg-green-50 dark:bg-green-900/10">
                        <span className="flex items-center gap-2">
                          <CheckCircle className="h-3.5 w-3.5 text-green-600" />
                          {m.title}
                        </span>
                        <span className="font-medium">${Number(m.amount).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {data.upcomingMilestones?.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Upcoming</h3>
                  <div className="space-y-1">
                    {data.upcomingMilestones.map((m: any, i: number) => (
                      <div key={i} className="flex justify-between items-center text-sm py-1.5 px-3 rounded bg-muted/50">
                        <span className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                          {m.title}
                        </span>
                        <span className="font-medium">${Number(m.amount).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        {/* Photos */}
        {data.photos?.length > 0 && (
          <>
            <Separator />
            <section>
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Camera className="h-5 w-5 text-primary" />
                Site Progress Photos
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {data.photos.map((url: string, i: number) => (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                    <img
                      src={url}
                      alt={`Site photo ${i + 1}`}
                      className="w-full h-40 object-cover rounded-lg border shadow-sm hover:shadow-md transition-shadow"
                    />
                  </a>
                ))}
              </div>
            </section>
          </>
        )}

        {/* Site Notes */}
        {data.diaryNotes?.length > 0 && (
          <>
            <Separator />
            <section>
              <h2 className="text-xl font-semibold mb-4">Site Notes</h2>
              <div className="space-y-3">
                {data.diaryNotes.map((note: any, i: number) => (
                  <div key={i} className="border-l-2 border-primary/30 pl-3">
                    <p className="text-xs text-muted-foreground mb-0.5">
                      {format(new Date(note.date), 'MMMM d, yyyy')}
                    </p>
                    <p className="text-sm">{note.notes}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-muted-foreground py-8 border-t mt-8">
          <p>This report was generated by BuildMatch · build-match-australia.lovable.app</p>
        </div>
      </div>
    </div>
  );
}
