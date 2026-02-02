'use client'
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { useJobEdit } from '@/hooks/useJobEdit';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { TRADE_TYPE_LABELS, AUSTRALIAN_STATES, type TradeType } from '@/lib/types';
import { ArrowLeft, Loader2, AlertTriangle, Lock, Bell, Info } from 'lucide-react';

export default function EditJob() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { profile } = useAuth();
  
  const {
    job,
    loading,
    saving,
    rules,
    form,
    bidCount,
    handleSubmit
  } = useJobEdit(id, profile?.id);

  const tradeOptions = Object.entries(TRADE_TYPE_LABELS) as [TradeType, string][];

  // Loading state
  if (loading) {
    return (
      <PortalLayout type="builder">
        <div className="max-w-2xl mx-auto">
          <Card>
            <CardContent className="py-12 flex items-center justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </CardContent>
          </Card>
        </div>
      </PortalLayout>
    );
  }

  // Not found state
  if (!job) {
    return (
      <PortalLayout type="builder">
        <div className="max-w-2xl mx-auto text-center py-12">
          <p className="text-muted-foreground mb-4">Job not found or you don't have permission to edit it.</p>
          <Button asChild>
            <Link href="/builder/jobs">Back to Jobs</Link>
          </Button>
        </div>
      </PortalLayout>
    );
  }

  // Cannot edit state
  if (!rules.canEdit) {
    return (
      <PortalLayout type="builder">
        <div className="max-w-2xl mx-auto space-y-6">
          <Button variant="ghost" onClick={() => router.back()} className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          
          <Card className="border-destructive/50">
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
                  <Lock className="h-6 w-6 text-destructive" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold mb-2">Cannot Edit Job</h2>
                  <p className="text-muted-foreground mb-4">{rules.message}</p>
                  <Button asChild>
                    <Link href={`/builder/jobs/${id}`}>View Job Details</Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout type="builder">
      <div className="max-w-2xl mx-auto space-y-6">
        <Button variant="ghost" onClick={() => router.back()} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>

        {/* Editing rules alert */}
        <Alert variant={rules.severity === 'error' ? 'destructive' : 'default'} className={
          rules.severity === 'warning' ? 'border-yellow-500/50 bg-yellow-500/10' : ''
        }>
          {rules.severity === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-yellow-600" />
          ) : rules.severity === 'info' ? (
            <Info className="h-4 w-4" />
          ) : null}
          <AlertTitle className="flex items-center gap-2">
            {rules.notifyBidders && (
              <Bell className="h-4 w-4" />
            )}
            Editing Guidelines
          </AlertTitle>
          <AlertDescription>{rules.message}</AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle>Edit Job</CardTitle>
            <CardDescription>
              Update the details of your job posting.
              {bidCount > 0 && (
                <span className="block mt-1 font-medium text-foreground">
                  {bidCount} bid{bidCount !== 1 ? 's' : ''} received
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Title</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Bathroom renovation in Surry Hills" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Description</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Describe the scope of work, materials needed, and any specific requirements..."
                          rows={5}
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="trade_type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        Trade Required
                        {!rules.canEditTradeType && (
                          <Lock className="h-3 w-3 text-muted-foreground" />
                        )}
                      </FormLabel>
                      <Select 
                        onValueChange={field.onChange} 
                        value={field.value}
                        disabled={!rules.canEditTradeType}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a trade" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {tradeOptions.map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {!rules.canEditTradeType && (
                        <FormDescription>
                          Trade type cannot be changed after receiving bids
                        </FormDescription>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Address (Private)</FormLabel>
                        <FormControl>
                          <Input placeholder="123 Main St" {...field} />
                        </FormControl>
                        <FormDescription>Only shared with accepted subcontractor</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="street_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Street Name (Public)</FormLabel>
                        <FormControl>
                          <Input placeholder="Main Street" {...field} />
                        </FormControl>
                        <FormDescription>Shown publicly without number</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="suburb"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Suburb</FormLabel>
                        <FormControl>
                          <Input placeholder="Sydney" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="state"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>State</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {AUSTRALIAN_STATES.map((state) => (
                              <SelectItem key={state} value={state}>
                                {state}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <FormField
                    control={form.control}
                    name="start_date"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Preferred Start Date</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="site_access_details"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Site Access Details (optional)</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="e.g., Key lockbox code, contact on arrival, parking instructions..."
                          rows={3}
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="insurance_required"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Require Insurance</FormLabel>
                        <FormDescription>
                          Only show this job to insured subcontractors
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <div className="flex gap-3 pt-4">
                  <Button type="button" variant="outline" onClick={() => router.back()}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {rules.notifyBidders ? 'Save & Notify Bidders' : 'Save Changes'}
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}
