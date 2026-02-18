import { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams, useLocation } from 'react-router-dom';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useBuilderPaymentStatus } from '@/hooks/useBuilderPaymentStatus';
import PortalLayout from '@/components/portal/PortalLayout';
import { OverduePaymentBanner } from '@/components/trust-safety/OverduePaymentBanner';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { TRADE_TYPE_LABELS, AUSTRALIAN_STATES, TradeType } from '@/lib/types';
import { BuilderProject, ProjectDocument } from '@/lib/projectTypes';
import { logger } from '@/lib/logger';
import { validateFile, validateFiles, getFileTypeDescription } from '@/lib/fileValidation';
import { Upload, X, FileText, CheckCircle, AlertTriangle, ArrowRight, Loader2, Users, Lock, FolderOpen, Plus, Clock } from 'lucide-react';
import PremiumRecommendations from '@/components/jobs/PremiumRecommendations';
import PreferredContactSelector from '@/components/jobs/PreferredContactSelector';
import { useBuilderSubscription } from '@/hooks/useBuilderSubscription';
import { AddressAutocomplete } from '@/components/ui/address-autocomplete';
import ProjectDocumentPicker from '@/components/projects/ProjectDocumentPicker';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';


const jobSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(100, 'Title too long'),
  description: z.string().min(20, 'Description must be at least 20 characters').max(2000, 'Description too long'),
  trade_type: z.string().min(1, 'Select a trade type'),
  location: z.string().min(3, 'Location is required'),
  street_name: z.string().optional(),
  suburb: z.string().optional(),
  state: z.string().optional(),
  start_date: z.string().optional(),
  site_access_details: z.string().optional(),
  insurance_required: z.boolean().default(false),
});

type JobFormData = z.infer<typeof jobSchema>;

export default function PostJob() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const preselectedProjectId = searchParams.get('project');
  
  // Get state from navigation (e.g., from Preferred Contacts "Work With Again")
  const navState = location.state as { inviteSubcontractorId?: string; isPrivate?: boolean; tradeType?: string } | null;
  
  const [isLoading, setIsLoading] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [postedJob, setPostedJob] = useState<{ id: string; tradeType: TradeType } | null>(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [pendingFormData, setPendingFormData] = useState<JobFormData | null>(null);
  const [isPrivateJob, setIsPrivateJob] = useState(navState?.isPrivate || false);
  const [hasNonStandardTerms, setHasNonStandardTerms] = useState(false);
  const [paymentTermsDays, setPaymentTermsDays] = useState<string>('45');
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>(
    navState?.inviteSubcontractorId ? [navState.inviteSubcontractorId] : []
  );
  const [projects, setProjects] = useState<BuilderProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(preselectedProjectId || '');
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { toast } = useToast();
  const { status: subscriptionStatus, loading: subscriptionLoading } = useBuilderSubscription();
  const paymentStatus = useBuilderPaymentStatus(profile?.id);

  const form = useForm<JobFormData>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      title: '',
      description: '',
      trade_type: navState?.tradeType || '',
      location: '',
      street_name: '',
      suburb: '',
      state: '',
      start_date: '',
      site_access_details: '',
      insurance_required: false,
    },
  });

  // Fetch projects on mount
  useEffect(() => {
    const fetchProjects = async () => {
      if (!profile) return;
      
      try {
        const { data, error } = await supabase
          .from('builder_projects')
          .select('*')
          .eq('builder_id', profile.id)
          .eq('status', 'active')
          .order('name');
        
        if (error) throw error;
        
        const typedProjects = (data || []).map((p) => ({
          ...p,
          status: p.status as 'active' | 'completed' | 'archived',
          plans: (Array.isArray(p.plans) ? p.plans : []) as unknown as ProjectDocument[],
          schedules: (Array.isArray(p.schedules) ? p.schedules : []) as unknown as ProjectDocument[],
          photos: (Array.isArray(p.photos) ? p.photos : []) as unknown as ProjectDocument[],
        })) as BuilderProject[];
        
        setProjects(typedProjects);
        
        // Auto-fill form if project is preselected
        if (preselectedProjectId) {
          const project = typedProjects.find((p) => p.id === preselectedProjectId);
          if (project) {
            applyProjectToForm(project);
          }
        }
      } catch (error) {
        logger.error('Error fetching projects:', error);
      } finally {
        setLoadingProjects(false);
      }
    };
    
    fetchProjects();
  }, [profile, preselectedProjectId]);

  // Apply project details to form
  const applyProjectToForm = (project: BuilderProject) => {
    form.setValue('location', project.address);
    form.setValue('suburb', project.suburb);
    form.setValue('state', project.state);
    form.setValue('site_access_details', project.site_access_details || '');
    // Don't overwrite street_name as it should be different per job
  };

  // Handle project selection change
  const handleProjectChange = (projectId: string) => {
    setSelectedProjectId(projectId);
    const project = projects.find((p) => p.id === projectId);
    if (project) {
      applyProjectToForm(project);
      toast({
        title: 'Project selected',
        description: 'Location and access details have been auto-filled from the project.',
      });
    }
  };

  const uploadAttachments = async (): Promise<string[]> => {
    if (attachments.length === 0 || !profile) return [];
    
    setUploadingFiles(true);
    const uploadedUrls: string[] = [];
    
    try {
      for (const file of attachments) {
        const fileExt = file.name.split('.').pop();
        const fileName = `${profile.user_id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('job-attachments')
          .upload(fileName, file);
        
        if (uploadError) throw uploadError;
        
        // Store the file path - signed URLs will be generated when displaying
        // This is needed because the bucket is now private
        const { data: urlData } = supabase.storage
          .from('job-attachments')
          .getPublicUrl(fileName);
        
        uploadedUrls.push(urlData.publicUrl);
      }
      
      return uploadedUrls;
    } catch (error: any) {
      logger.error('Error uploading attachments:', error);
      throw error;
    } finally {
      setUploadingFiles(false);
    }
  };

  const handleFormSubmit = (data: JobFormData) => {
    setPendingFormData(data);
    setShowConfirmDialog(true);
  };

  const onSubmit = async (data: JobFormData) => {
    if (!profile) return;
    
    // Check for overdue payments
    if (paymentStatus.hasOverduePayments) {
      toast({
        title: 'Pending payments required',
        description: 'Please approve all pending payments over 7 days old before posting new jobs.',
        variant: 'destructive',
      });
      return;
    }
    
    // Validate project is selected
    if (!selectedProjectId) {
      toast({
        title: 'Select a project',
        description: 'Please select a project to post this job under.',
        variant: 'destructive',
      });
      return;
    }
    
    // Validate private job has selected contacts
    if (isPrivateJob && selectedContactIds.length === 0) {
      toast({
        title: 'Select contacts',
        description: 'Please select at least one preferred contact for your private job.',
        variant: 'destructive',
      });
      return;
    }
    
    setIsLoading(true);
    
    try {
      // Upload attachments first
      const imageUrls = await uploadAttachments();

      const { data: insertedJob, error } = await supabase.from('jobs').insert({
        builder_id: profile.id,
        project_id: selectedProjectId,
        title: data.title,
        description: data.description,
        trade_type: data.trade_type as TradeType,
        location: data.location,
        street_name: data.street_name || null,
        suburb: data.suburb || null,
        state: data.state || null,
        start_date: data.start_date || null,
        site_access_details: data.site_access_details || null,
        insurance_required: data.insurance_required,
        payment_terms_days: hasNonStandardTerms ? parseInt(paymentTermsDays) : null,
        images: imageUrls,
        is_private: isPrivateJob,
      }).select('id').single();

      if (error) throw error;

      // Assign selected project documents to the new job
      if (selectedDocIds.size > 0) {
        const selectedProject = projects.find(p => p.id === selectedProjectId);
        if (selectedProject) {
          const allDocs = [
            ...selectedProject.plans.map(d => ({ ...d, type: 'plan' as const })),
            ...selectedProject.schedules.map(d => ({ ...d, type: 'schedule' as const })),
            ...selectedProject.photos.map(d => ({ ...d, type: 'photo' as const })),
          ];
          const docsToAssign = allDocs.filter(d => selectedDocIds.has(d.id));
          if (docsToAssign.length > 0) {
            const assignments = docsToAssign.map(doc => ({
              job_id: insertedJob.id,
              document_id: doc.id,
              document_name: doc.name,
              document_url: doc.url,
              document_type: doc.type,
              assigned_by: profile.id,
            }));
            const { error: docError } = await supabase
              .from('job_document_assignments')
              .insert(assignments);
            if (docError) {
              logger.error('Error assigning documents to job:', docError);
            }
          }
        }
      }

      // If private job, create invites for selected contacts
      if (isPrivateJob && selectedContactIds.length > 0) {
        const invites = selectedContactIds.map(subId => ({
          job_id: insertedJob.id,
          subcontractor_id: subId,
        }));
        
        const { error: inviteError } = await supabase
          .from('job_invites')
          .insert(invites);
        
        if (inviteError) {
          logger.error('Error creating job invites:', inviteError);
        }
      }

      // Notify matching subcontractors (edge function handles private vs public)
      try {
        await supabase.functions.invoke('notify-matching-subs', {
          body: {
            job_id: insertedJob.id,
            trade_type: data.trade_type,
            job_title: data.title,
            builder_id: profile.id,
            suburb: data.suburb || null,
            state: data.state || null,
            is_private: isPrivateJob,
            invited_sub_ids: isPrivateJob ? selectedContactIds : [],
          },
        });
        logger.info('Job match notifications sent');
      } catch (notifyError) {
        // Don't fail the job post if notifications fail
        logger.error('Failed to send job match notifications:', notifyError);
      }

      toast({
        title: 'Job posted successfully!',
        description: isPrivateJob 
          ? `Your private job has been sent to ${selectedContactIds.length} preferred contact${selectedContactIds.length > 1 ? 's' : ''}.`
          : 'Subcontractors can now view and bid on your job.',
      });

      // Show recommendations for the posted job (only for public jobs)
      if (!isPrivateJob) {
        setPostedJob({ id: insertedJob.id, tradeType: data.trade_type as TradeType });
      } else {
        navigate(`/builder/jobs/${insertedJob.id}`);
      }
    } catch (error: any) {
      logger.error('Error posting job:', error);
      toast({
        title: 'Error posting job',
        description: error.message || 'An error occurred while posting the job.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmSubmit = () => {
    setShowConfirmDialog(false);
    if (pendingFormData) {
      onSubmit(pendingFormData);
    }
  };

  const tradeOptions = (Object.entries(TRADE_TYPE_LABELS) as [TradeType, string][]).sort((a, b) => a[1].localeCompare(b[1]));

  // If job was just posted, show success screen with recommendations
  if (postedJob) {
    return (
      <PortalLayout type="builder">
        <div className="max-w-2xl mx-auto space-y-6">
          <Card className="border-green-500/30 bg-green-500/5">
            <CardContent className="pt-6">
              <div className="text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto">
                  <CheckCircle className="h-8 w-8 text-green-500" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-foreground">Job Posted Successfully!</h2>
                  <p className="text-muted-foreground mt-1">
                    Subcontractors can now view and submit bids on your job.
                  </p>
                </div>
                <div className="flex gap-3 justify-center pt-2">
                  <Button variant="outline" onClick={() => navigate('/builder/jobs')}>
                    View All Jobs
                  </Button>
                  <Button onClick={() => navigate(`/builder/jobs/${postedJob.id}`)}>
                    View This Job
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <PremiumRecommendations 
            tradeType={postedJob.tradeType} 
            jobId={postedJob.id}
            onClose={() => navigate('/builder/jobs')}
          />
        </div>
      </PortalLayout>
    );
  }

  // Show loading state while checking subscription
  if (subscriptionLoading) {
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

  // Show upgrade required if builder cannot post jobs
  if (subscriptionStatus && !subscriptionStatus.can_post_jobs) {
    return (
      <PortalLayout type="builder">
        <div className="max-w-2xl mx-auto">
          <Card className="border-destructive/50 bg-destructive/5">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-destructive/20 flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-destructive" />
                </div>
                <div>
                  <CardTitle>Upgrade Required</CardTitle>
                  <CardDescription className="text-destructive/80">
                    {subscriptionStatus.upgrade_reason}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-muted/50 rounded-lg">
                <h4 className="font-medium mb-2">Your Current Usage</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  <li>Jobs posted: {subscriptionStatus.job_count}</li>
                  <li>Monthly volume: ${subscriptionStatus.monthly_volume.toLocaleString()}</li>
                  {subscriptionStatus.current_tier === 'starter' && (
                    <li>Trial days remaining: {subscriptionStatus.trial_days_remaining}</li>
                  )}
                </ul>
              </div>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => navigate('/builder/jobs')}>
                  View Jobs
                </Button>
                <Button asChild>
                  <Link to="/builder/premium">
                    View Plans <ArrowRight className="w-4 h-4 ml-1" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout type="builder">
      <div className="max-w-3xl mx-auto space-y-4">
        <OverduePaymentBanner 
          overdueTimeLogsCount={paymentStatus.overdueTimeLogsCount}
          overdueMilestonesCount={paymentStatus.overdueMilestonesCount}
        />
        
        <Card>
          <CardHeader>
            <CardTitle>Post a New Job</CardTitle>
            <CardDescription>
              Fill in the details below to post a job and start receiving bids from subcontractors.
              {subscriptionStatus?.current_tier === 'starter' && (
                <span className="block mt-1 text-accent font-medium">
                  {3 - subscriptionStatus.job_count} free job{3 - subscriptionStatus.job_count !== 1 ? 's' : ''} remaining
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-6">
                {/* Project Selection */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Project *</label>
                  {loadingProjects ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading projects...
                    </div>
                  ) : projects.length === 0 ? (
                    <div className="p-4 border rounded-lg bg-muted/50 text-center">
                      <FolderOpen className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground mb-3">
                        Create a project first to organize your jobs
                      </p>
                      <Button type="button" onClick={() => navigate('/builder/projects/new')}>
                        <Plus className="h-4 w-4 mr-2" />
                        Create Project
                      </Button>
                    </div>
                  ) : (
                    <Select value={selectedProjectId} onValueChange={handleProjectChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a project" />
                      </SelectTrigger>
                      <SelectContent>
                        {projects.map((project) => (
                          <SelectItem key={project.id} value={project.id}>
                            {`${project.name} - ${project.suburb || ''}, ${project.state || ''}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Location and site access will be auto-filled from your project
                  </p>
                </div>

                {/* Project Document Picker */}
                {selectedProjectId && (() => {
                  const selectedProject = projects.find(p => p.id === selectedProjectId);
                  if (!selectedProject) return null;
                  const hasDocs = selectedProject.plans.length + selectedProject.schedules.length + selectedProject.photos.length > 0;
                  if (!hasDocs) return null;
                  return (
                    <ProjectDocumentPicker
                      plans={selectedProject.plans}
                      schedules={selectedProject.schedules}
                      photos={selectedProject.photos}
                      selectedDocIds={selectedDocIds}
                      onToggle={(docId) => {
                        setSelectedDocIds(prev => {
                          const next = new Set(prev);
                          if (next.has(docId)) next.delete(docId);
                          else next.add(docId);
                          return next;
                        });
                      }}
                    />
                  );
                })()}

                {projects.length > 0 && (
                  <>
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
                      <FormLabel>Trade Required</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                      <p className="text-xs text-muted-foreground">
                        Can't find the right trade? Select "Other" and describe it in the job description, or{' '}
                        <a href="mailto:support@buildmatch.com.au?subject=Request%20New%20Trade%20Category" className="text-primary underline">request a new trade category</a>.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Full Address (Private)</FormLabel>
                        <FormControl>
                          <AddressAutocomplete
                            value={field.value}
                            onChange={field.onChange}
                            onAddressSelect={(addr) => {
                              form.setValue('street_name', addr.streetName);
                              form.setValue('suburb', addr.suburb);
                              form.setValue('state', addr.state);
                            }}
                            placeholder="Start typing an address..."
                          />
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
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                        <FormLabel className="text-base">Insurance Required</FormLabel>
                        <FormDescription>
                          Require subcontractors to have valid insurance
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

                {/* Payment Terms Toggle */}
                <div className="rounded-lg border p-4 space-y-4">
                  <div
                    className="flex flex-row items-center justify-between cursor-pointer"
                    onClick={() => setHasNonStandardTerms(!hasNonStandardTerms)}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span className="text-base font-medium">Non-Standard Payment Terms</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        This project has payment terms longer than 30 days
                      </p>
                    </div>
                    <Switch
                      checked={hasNonStandardTerms}
                      onCheckedChange={setHasNonStandardTerms}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>

                  {hasNonStandardTerms && (
                    <div className="pt-2">
                      <label className="text-sm font-medium mb-2 block">Payment Terms (days)</label>
                      <Select value={paymentTermsDays} onValueChange={setPaymentTermsDays}>
                        <SelectTrigger className="w-48">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="45">45 Days</SelectItem>
                          <SelectItem value="60">60 Days</SelectItem>
                          <SelectItem value="90">90 Days</SelectItem>
                          <SelectItem value="120">120 Days</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1">
                        Subcontractors will see this as a badge on the job listing
                      </p>
                    </div>
                  )}
                </div>

                {/* Private Job Toggle */}
                <div className="rounded-lg border p-4 space-y-4">
                  <div 
                    className="flex flex-row items-center justify-between cursor-pointer"
                    onClick={() => setIsPrivateJob(!isPrivateJob)}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Lock className="h-4 w-4 text-muted-foreground" />
                        <span className="text-base font-medium">Private Job (Invite Only)</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Only send this job to selected preferred contacts
                      </p>
                    </div>
                    <Switch
                      checked={isPrivateJob}
                      onCheckedChange={setIsPrivateJob}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                  
                  {isPrivateJob && (
                    <div className="pt-2 space-y-3">
                      <div className="flex items-center gap-2 text-sm text-accent">
                        <Users className="h-4 w-4" />
                        <span>Select which preferred contacts can see this job</span>
                      </div>
                      <PreferredContactSelector
                        selectedIds={selectedContactIds}
                        onSelectionChange={setSelectedContactIds}
                        extraProfileIds={navState?.inviteSubcontractorId ? [navState.inviteSubcontractorId] : []}
                      />
                      {selectedContactIds.length === 0 && (
                        <p className="text-sm text-destructive">
                          Please select at least one contact
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <FormLabel>Job Photos & Documents (optional)</FormLabel>
                  <FormDescription>
                    Upload photos, plans, or documents to help subcontractors understand the job
                  </FormDescription>
                  
                  {attachments.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {attachments.map((file, index) => (
                        <div
                          key={index}
                          className="relative group aspect-square rounded-lg overflow-hidden border bg-secondary/50"
                        >
                          {file.type.startsWith('image/') ? (
                            <img
                              src={URL.createObjectURL(file)}
                              alt={file.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center">
                              <FileText className="h-8 w-8 text-muted-foreground mb-1" />
                              <span className="text-xs text-muted-foreground text-center px-2 truncate w-full">
                                {file.name}
                              </span>
                            </div>
                          )}
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => setAttachments(prev => prev.filter((_, i) => i !== index))}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  <div className="border-2 border-dashed rounded-lg p-6 text-center">
                    <input
                      type="file"
                      id="attachments-upload"
                      multiple
                      accept="image/*,.pdf,.doc,.docx"
                      className="hidden"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        // Validate each file before adding
                        const validFiles: File[] = [];
                        for (const file of files) {
                          const result = validateFile(file, 'attachments');
                          if (result.valid) {
                            validFiles.push(file);
                          } else {
                            toast({
                              title: 'Invalid file',
                              description: result.error,
                              variant: 'destructive',
                            });
                          }
                        }
                        if (validFiles.length > 0) {
                          setAttachments(prev => [...prev, ...validFiles]);
                        }
                        e.target.value = '';
                      }}
                    />
                    <label htmlFor="attachments-upload" className="cursor-pointer">
                      <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm font-medium">Click to upload files</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {getFileTypeDescription('attachments')}
                      </p>
                    </label>
                  </div>
                </div>

                <div className="flex gap-4">
                  <Button type="button" variant="outline" onClick={() => navigate(-1)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isLoading} className="flex-1">
                    {isLoading ? 'Posting...' : 'Post Job'}
                  </Button>
                </div>
                </>
                )}

                <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        {isPrivateJob ? 'Send Private Job?' : 'Post This Job?'}
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        {isPrivateJob ? (
                          <>
                            This job will only be visible to {selectedContactIds.length} selected preferred contact{selectedContactIds.length > 1 ? 's' : ''}. They will be notified immediately.
                          </>
                        ) : (
                          <>
                            Are you sure you want to post this job? Subcontractors will be able to view and submit bids immediately.
                          </>
                        )}
                        {pendingFormData && (
                          <span className="block mt-2 font-medium text-foreground">
                            "{pendingFormData.title}"
                          </span>
                        )}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleConfirmSubmit}>
                        {isPrivateJob ? 'Send to Contacts' : 'Confirm & Post'}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}
