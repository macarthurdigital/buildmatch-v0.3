import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useProjectInvoices } from '@/hooks/useProjectInvoices';
import { projectKeys } from '@/lib/query-keys';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Upload, FileText, ExternalLink, Trash2, Plus, Loader2, BookOpen, Cloud, Sun, CloudRain, Snowflake, Users, Camera, Sparkles } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { validateFile } from '@/lib/fileValidation';
import {
  buildProjectInvoiceStoragePath,
  type ProjectInvoiceUploadMode,
} from '@/lib/invoices/project-invoice-storage';

interface DiaryEntry {
  id: string;
  entry_date: string;
  weather_conditions: string | null;
  notes: string | null;
  photos: string[] | null;
  project: { name: string } | null;
  attendees: {
    id: string;
    name: string | null;
    company: string | null;
    trade: string | null;
    arrival_time: string | null;
    departure_time: string | null;
    notes: string | null;
  }[];
}

interface ProjectInvoice {
  id: string;
  project_id: string;
  job_id: string | null;
  uploaded_by: string;
  subcontractor_id: string | null;
  description: string;
  amount: number;
  invoice_date: string;
  invoice_number: string | null;
  file_url: string;
  file_name: string;
  created_at: string;
  uploader_name?: string;
  job_title?: string;
}

interface SubcontractorInvoicesTabProps {
  projectId: string;
  jobId?: string;
  uploadMode?: ProjectInvoiceUploadMode;
}

export default function SubcontractorInvoicesTab({
  projectId,
  jobId,
  uploadMode = 'builder',
}: SubcontractorInvoicesTabProps) {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();
  const { data: invoices = [], isLoading: loading } = useProjectInvoices(projectId);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const isSubcontractorUpload = uploadMode === 'subcontractor';
  
  // Form state
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [diarySheetOpen, setDiarySheetOpen] = useState(false);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [diaryLoading, setDiaryLoading] = useState(false);
  const [diaryInvoiceDate, setDiaryInvoiceDate] = useState<string>('');
  const [ocrScanning, setOcrScanning] = useState(false);
  const [uploadStep, setUploadStep] = useState<1 | 2>(1);

  const fetchDiaryForDate = async (invoiceDate: string) => {
    setDiaryInvoiceDate(invoiceDate);
    setDiarySheetOpen(true);
    setDiaryLoading(true);
    setDiaryEntries([]);

    try {
      const { data: entries, error } = await supabase
        .from('site_diary_entries')
        .select(`
          *,
          project:builder_projects(name)
        `)
        .eq('project_id', projectId)
        .eq('entry_date', invoiceDate);

      if (error) throw error;

      if (entries && entries.length > 0) {
        // Fetch attendees for all entries
        const entryIds = entries.map(e => e.id);
        const { data: attendees } = await supabase
          .from('site_diary_attendees')
          .select('*')
          .in('diary_entry_id', entryIds);

        const enriched = entries.map(entry => ({
          ...entry,
          attendees: (attendees || []).filter(a => a.diary_entry_id === entry.id),
        }));

        setDiaryEntries(enriched as DiaryEntry[]);
      }
    } catch (error) {
      logger.error('Error fetching diary entries:', error);
      toast.error('Failed to load diary entries');
    } finally {
      setDiaryLoading(false);
    }
  };

  const getWeatherIcon = (weather: string | null) => {
    if (!weather) return <Cloud className="h-4 w-4" />;
    const w = weather.toLowerCase();
    if (w.includes('rain') || w.includes('wet')) return <CloudRain className="h-4 w-4" />;
    if (w.includes('sun') || w.includes('clear') || w.includes('fine')) return <Sun className="h-4 w-4" />;
    if (w.includes('snow') || w.includes('cold')) return <Snowflake className="h-4 w-4" />;
    return <Cloud className="h-4 w-4" />;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validation = validateFile(file, 'documents');
      if (!validation.valid) {
        toast.error(validation.error || 'Invalid file');
        return;
      }
      setSelectedFile(file);

      // Auto-OCR: upload temporarily to get a URL, then extract amount (pre-fills step 2)
      setOcrScanning(true);
      try {
        const fileExt = file.name.split('.').pop();
        if (!fileExt) {
          toast.error('Invalid file type');
          return;
        }
        if (!profile) {
          toast.error('You must be signed in to upload invoices');
          return;
        }

        const tempPath = buildProjectInvoiceStoragePath({
          fileExt,
          projectId,
          uploadMode,
          actorProfileId: profile.id,
          actorUserId: user?.id,
          isTemp: true,
        });

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('project-invoices')
          .upload(tempPath, file);

        if (!uploadError && uploadData) {
          const { data: urlData } = await supabase.storage
            .from('project-invoices')
            .createSignedUrl(uploadData.path, 600); // 10 min

          if (urlData?.signedUrl) {
            const { data: ocrResult, error: ocrError } = await supabase.functions.invoke('extract-invoice-amount', {
              body: { fileUrl: urlData.signedUrl },
            });

            if (!ocrError && ocrResult) {
              let amountVal = ocrResult.amount;
              let invoiceNumberVal = ocrResult.invoice_number;
              let descriptionVal = ocrResult.description;
              if ((amountVal == null || invoiceNumberVal == null || descriptionVal == null) && typeof ocrResult.raw === 'string') {
                try {
                  const rawStr = ocrResult.raw.replace(/,\s*$/, ', "confidence": "medium"}');
                  const fromRaw = JSON.parse(rawStr);
                  if (amountVal == null && typeof fromRaw.amount === 'number') amountVal = fromRaw.amount;
                  if (invoiceNumberVal == null && fromRaw.invoice_number) invoiceNumberVal = fromRaw.invoice_number;
                  if (descriptionVal == null && fromRaw.description) descriptionVal = fromRaw.description;
                } catch {
                  // ignore parse errors
                }
              }
              if (amountVal != null) {
                setAmount(String(amountVal));
                toast.success(`Amount auto-detected: $${Number(amountVal).toLocaleString('en-AU', { minimumFractionDigits: 2 })}`, {
                  description: 'Please verify the details.',
                });
              }
              if (invoiceNumberVal) setInvoiceNumber(invoiceNumberVal);
              if (descriptionVal) setDescription(descriptionVal);
            }
          }

          // Clean up temp file
          await supabase.storage.from('project-invoices').remove([tempPath]);
        }
      } catch (ocrErr) {
        logger.error('OCR extraction failed:', ocrErr);
        // Don't show error - OCR is best-effort
      } finally {
        setOcrScanning(false);
      }
    }
  };

  const handleUpload = async () => {
    if (!profile || !selectedFile || !description || !amount) {
      toast.error('Please fill in all required fields');
      return;
    }
    if (isSubcontractorUpload && !jobId) {
      toast.error('This invoice must be linked to a job');
      return;
    }

    setUploading(true);

    try {
      // Upload file to storage
      const fileExt = selectedFile.name.split('.').pop();
      if (!fileExt) {
        toast.error('Invalid file type');
        return;
      }

      const fileName = buildProjectInvoiceStoragePath({
        fileExt,
        projectId,
        uploadMode,
        actorProfileId: profile.id,
        actorUserId: user?.id,
      });

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('project-invoices')
        .upload(fileName, selectedFile);

      if (uploadError) throw uploadError;

      // Get signed URL for private bucket
      const { data: urlData } = await supabase.storage
        .from('project-invoices')
        .createSignedUrl(uploadData.path, 60 * 60 * 24 * 365); // 1 year

      // Insert invoice record
      const { error: insertError } = await supabase
        .from('project_invoices')
        .insert({
          project_id: projectId,
          job_id: isSubcontractorUpload ? jobId ?? null : null,
          uploaded_by: profile.id,
          subcontractor_id: isSubcontractorUpload ? profile.id : null,
          description,
          amount: parseFloat(amount),
          invoice_date: invoiceDate,
          invoice_number: invoiceNumber || null,
          file_url: urlData?.signedUrl || uploadData.path,
          file_name: selectedFile.name,
        });

      if (insertError) throw insertError;

      toast.success('Invoice uploaded successfully');
      setUploadDialogOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: projectKeys.invoices(projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.invoiceCount(projectId) });
    } catch (error) {
      logger.error('Error uploading invoice:', error);
      toast.error('Failed to upload invoice');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (invoiceId: string, filePath: string) => {
    if (!confirm('Are you sure you want to delete this invoice?')) return;

    try {
      // Delete from storage
      const pathParts = filePath.split('/project-invoices/');
      if (pathParts.length > 1) {
        await supabase.storage.from('project-invoices').remove([pathParts[1]]);
      }

      // Delete record
      const { error } = await supabase
        .from('project_invoices')
        .delete()
        .eq('id', invoiceId);

      if (error) throw error;

      toast.success('Invoice deleted');
      queryClient.invalidateQueries({ queryKey: projectKeys.invoices(projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.invoiceCount(projectId) });
    } catch (error) {
      logger.error('Error deleting invoice:', error);
      toast.error('Failed to delete invoice');
    }
  };

  const resetForm = () => {
    setDescription('');
    setAmount('');
    setInvoiceDate(format(new Date(), 'yyyy-MM-dd'));
    setInvoiceNumber('');
    setSelectedFile(null);
    setUploadStep(1);
  };

  const totalAmount = invoices.reduce((sum, inv) => sum + Number(inv.amount), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 w-full">
      {/* Summary Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-lg">Subcontractor Invoices</CardTitle>
              <CardDescription>Internal invoices from subcontractors for this project</CardDescription>
            </div>
            <Button onClick={() => setUploadDialogOpen(true)} className="w-full sm:w-auto">
              <Plus className="h-4 w-4 mr-2" />
              Add Invoice
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-4 text-sm sm:gap-6">
            <div>
              <span className="text-muted-foreground">Total Invoices:</span>{' '}
              <span className="font-semibold">{invoices.length}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Total Amount:</span>{' '}
              <span className="font-semibold">${totalAmount.toLocaleString('en-AU', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Invoices Table */}
      {invoices.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground mb-4">No subcontractor invoices yet</p>
            <Button variant="outline" onClick={() => setUploadDialogOpen(true)}>
              <Upload className="h-4 w-4 mr-2" />
              Upload First Invoice
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          {/* Mobile: accordion */}
          <div className="sm:hidden">
            <Accordion type="single" collapsible className="w-full">
              {invoices.map((invoice) => (
                <AccordionItem key={invoice.id} value={invoice.id}>
                  <AccordionTrigger className="px-4 py-3 hover:no-underline">
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
                      <span className="font-medium">
                        {format(new Date(invoice.invoice_date), 'dd MMM yyyy')} · ${Number(invoice.amount).toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                      </span>
                      <span className="min-w-0 truncate text-muted-foreground text-xs">
                        {(() => {
                          const raw = invoice.description || invoice.invoice_number || '-';
                          const max = 40;
                          return raw.length > max ? `${raw.slice(0, max)}...` : raw;
                        })()}
                      </span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-4 pb-4 pt-0">
                    <div className="space-y-3 text-sm">
                      <div>
                        <p className="text-muted-foreground text-xs">Invoice #</p>
                        <p className="font-medium">{invoice.invoice_number || '-'}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground text-xs">Subcontractor</p>
                        <p className="font-medium">{invoice.uploader_name}</p>
                        {invoice.job_title && (
                          <p className="text-muted-foreground text-xs">{invoice.job_title}</p>
                        )}
                      </div>
                      <div>
                        <p className="text-muted-foreground text-xs">Description</p>
                        <p className="wrap-break-word">{invoice.description || '-'}</p>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => fetchDiaryForDate(invoice.invoice_date)}
                        >
                          <BookOpen className="h-4 w-4 mr-1" />
                          Diary
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                          <a href={invoice.file_url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-4 w-4 mr-1" />
                            Open
                          </a>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDelete(invoice.id, invoice.file_url)}
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>

          {/* Desktop: table */}
          <div className="hidden min-w-0 overflow-x-auto rounded-lg border sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-0">Date</TableHead>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Subcontractor</TableHead>
                  <TableHead className="min-w-0">Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="w-10">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell className="min-w-0 whitespace-nowrap text-sm">
                      {format(new Date(invoice.invoice_date), 'dd MMM yyyy')}
                    </TableCell>
                    <TableCell>{invoice.invoice_number || '-'}</TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{invoice.uploader_name}</p>
                        {invoice.job_title && (
                          <p className="text-xs text-muted-foreground">{invoice.job_title}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="min-w-0 max-w-[200px] truncate">{invoice.description}</TableCell>
                    <TableCell className="text-right font-medium whitespace-nowrap">
                      ${Number(invoice.amount).toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="w-10">
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="View site diary for this date"
                          onClick={() => fetchDiaryForDate(invoice.invoice_date)}
                        >
                          <BookOpen className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" asChild>
                          <a href={invoice.file_url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDelete(invoice.id, invoice.file_url)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Upload Dialog — multi-step: 1) Upload file, 2) Confirm details */}
      <Dialog
        open={uploadDialogOpen}
        onOpenChange={(open) => {
          setUploadDialogOpen(open);
          if (!open) {
            resetForm();
            setUploadStep(1);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {uploadStep === 1 ? 'Add invoice — Step 1 of 2' : 'Add invoice — Step 2 of 2'}
            </DialogTitle>
            <DialogDescription>
              {uploadStep === 1
                ? "Upload the invoice file. We'll try to detect the amount and details."
                : 'Confirm or edit the invoice details.'}
            </DialogDescription>
          </DialogHeader>

          {uploadStep === 1 ? (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="file">Invoice File (PDF, Image) *</Label>
                <div className="border-2 border-dashed rounded-lg p-4 text-center">
                  {selectedFile ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-center gap-2">
                        <FileText className="h-5 w-5 text-muted-foreground" />
                        <span className="text-sm">{selectedFile.name}</span>
                        <Button variant="ghost" size="sm" onClick={() => setSelectedFile(null)}>
                          Remove
                        </Button>
                      </div>
                      {ocrScanning && (
                        <div className="flex items-center justify-center gap-2 text-xs text-primary">
                          <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                          <span>Scanning invoice for amount...</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <label className="cursor-pointer">
                      <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">Click to upload</p>
                      <p className="text-xs text-muted-foreground mt-1">Amount will be auto-detected via AI</p>
                      <input
                        type="file"
                        className="hidden"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        onChange={handleFileChange}
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-4">
              {selectedFile && (
                <div className="flex items-center justify-between rounded-lg border bg-muted/50 px-3 py-2 text-sm">
                  <span className="flex items-center gap-2 truncate">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    {selectedFile.name}
                  </span>
                  <Button variant="link" size="sm" className="shrink-0" onClick={() => setUploadStep(1)}>
                    Change file
                  </Button>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Input
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Electrical work - Phase 1"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="amount">Amount ($) *</Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invoiceNumber">Invoice Number</Label>
                  <Input
                    id="invoiceNumber"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="INV-001"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="invoiceDate">Invoice Date *</Label>
                <Input
                  id="invoiceDate"
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            {uploadStep === 1 ? (
              <>
                <Button variant="outline" onClick={() => setUploadDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={() => setUploadStep(2)} disabled={!selectedFile}>
                  Next
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={() => setUploadStep(1)}>
                  Back
                </Button>
                <Button
                  onClick={handleUpload}
                  disabled={uploading || !selectedFile || !description || !amount}
                >
                  {uploading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Upload Invoice
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Site Diary Cross-Reference Sheet */}
      <Sheet open={diarySheetOpen} onOpenChange={setDiarySheetOpen}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Site Diary — {diaryInvoiceDate && format(new Date(diaryInvoiceDate + 'T00:00:00'), 'dd MMM yyyy')}
            </SheetTitle>
            <SheetDescription>
              Cross-reference site diary entries for this invoice date
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-6">
            {diaryLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : diaryEntries.length === 0 ? (
              <div className="text-center py-12">
                <BookOpen className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
                <p className="text-muted-foreground text-sm">No site diary entry found for this date</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Create one from the Calendar page to track on-site activity
                </p>
              </div>
            ) : (
              diaryEntries.map((entry) => (
                <Card key={entry.id}>
                  <CardContent className="pt-6 space-y-4">
                    {/* Weather */}
                    {entry.weather_conditions && (
                      <div className="flex items-center gap-2">
                        {getWeatherIcon(entry.weather_conditions)}
                        <span className="text-sm font-medium">{entry.weather_conditions}</span>
                      </div>
                    )}

                    {/* Notes */}
                    {entry.notes && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">Notes</p>
                        <p className="text-sm whitespace-pre-wrap">{entry.notes}</p>
                      </div>
                    )}

                    {/* Photos */}
                    {entry.photos && entry.photos.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 mb-2">
                          <Camera className="h-3.5 w-3.5 text-muted-foreground" />
                          <p className="text-xs font-medium text-muted-foreground">{entry.photos.length} Photo(s)</p>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {entry.photos.map((url, idx) => (
                            <a key={idx} href={url} target="_blank" rel="noopener noreferrer">
                              <img
                                src={url}
                                alt={`Site photo ${idx + 1}`}
                                className="rounded-md w-full h-20 object-cover border hover:opacity-80 transition-opacity"
                              />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Attendees */}
                    {entry.attendees.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 mb-2">
                          <Users className="h-3.5 w-3.5 text-muted-foreground" />
                          <p className="text-xs font-medium text-muted-foreground">
                            {entry.attendees.length} Attendee(s) on site
                          </p>
                        </div>
                        <div className="space-y-2">
                          {entry.attendees.map((att) => (
                            <div key={att.id} className="flex items-center justify-between text-sm bg-muted/50 rounded-md px-3 py-2">
                              <div>
                                <p className="font-medium">{att.name || 'Unnamed'}</p>
                                {att.company && <p className="text-xs text-muted-foreground">{att.company}</p>}
                                {att.trade && <Badge variant="secondary" className="text-xs mt-0.5">{att.trade}</Badge>}
                              </div>
                              <div className="text-xs text-muted-foreground text-right">
                                {att.arrival_time && <p>In: {att.arrival_time}</p>}
                                {att.departure_time && <p>Out: {att.departure_time}</p>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
