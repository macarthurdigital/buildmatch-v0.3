import { useState, useEffect } from 'react';
import { FileText, ChevronDown, Plus, Trash2, Save, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

export interface NoteTemplate {
  id?: string;
  label: string;
  content: string;
  isDefault?: boolean;
}

const BUILDER_DEFAULTS: NoteTemplate[] = [
  {
    label: 'Daily Site Report',
    content: `WORK COMPLETED\n\n\nTRADES ON SITE\n\n\nSTAFF ON SITE (include hours)\n\n\nDELIVERIES (keep all receipts)\n\n\nPURCHASES (keep all receipts)\n\n\nNOTES:\n`,
    isDefault: true,
  },
  {
    label: 'Progress Update',
    content: `WORK COMPLETED TODAY\n\n\nWORK SCHEDULED TOMORROW\n\n\nDELAYS / ISSUES\n\n\nVARIATIONS / CHANGES\n\n\nNOTES:\n`,
    isDefault: true,
  },
];

const SUBCONTRACTOR_DEFAULTS: NoteTemplate[] = [
  {
    label: 'Daily Work Log',
    content: `WORK COMPLETED\n\n\nMATERIALS USED\n\n\nWORKERS ON SITE (include hours)\n\n\nISSUES / DELAYS\n\n\nNOTES:\n`,
    isDefault: true,
  },
  {
    label: 'Progress & Materials',
    content: `WORK COMPLETED TODAY\n\n\nWORK SCHEDULED TOMORROW\n\n\nMATERIALS DELIVERED\n\n\nPURCHASES (keep all receipts)\n\n\nNOTES:\n`,
    isDefault: true,
  },
];

interface SiteDiaryNoteTemplatesProps {
  type: 'builder' | 'subcontractor';
  currentNotes: string;
  onApplyTemplate: (content: string) => void;
}

export default function SiteDiaryNoteTemplates({
  type,
  currentNotes,
  onApplyTemplate,
}: SiteDiaryNoteTemplatesProps) {
  const { profile } = useAuth();
  const [customTemplates, setCustomTemplates] = useState<NoteTemplate[]>([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<NoteTemplate | null>(null);
  const [templateLabel, setTemplateLabel] = useState('');
  const [templateContent, setTemplateContent] = useState('');
  const [saving, setSaving] = useState(false);

  const defaults = type === 'builder' ? BUILDER_DEFAULTS : SUBCONTRACTOR_DEFAULTS;

  useEffect(() => {
    if (profile?.id) fetchCustomTemplates();
  }, [profile?.id]);

  const fetchCustomTemplates = async () => {
    if (!profile?.id) return;
    const { data } = await supabase
      .from('site_diary_note_templates')
      .select('*')
      .eq('profile_id', profile.id)
      .order('created_at');
    if (data) {
      setCustomTemplates(data.map(t => ({ id: t.id, label: t.label, content: t.content })));
    }
  };

  const handleApply = (template: NoteTemplate) => {
    if (currentNotes.trim()) {
      onApplyTemplate(currentNotes.trimEnd() + '\n\n' + template.content);
    } else {
      onApplyTemplate(template.content);
    }
  };

  const openCreate = () => {
    setEditingTemplate(null);
    setTemplateLabel('');
    setTemplateContent('');
    setShowCreateDialog(true);
  };

  const openCreateFromCurrent = () => {
    setEditingTemplate(null);
    setTemplateLabel('');
    setTemplateContent(currentNotes);
    setShowCreateDialog(true);
  };

  const openEdit = (template: NoteTemplate) => {
    setEditingTemplate(template);
    setTemplateLabel(template.label);
    setTemplateContent(template.content);
    setShowCreateDialog(true);
  };

  const handleSave = async () => {
    if (!profile?.id || !templateLabel.trim() || !templateContent.trim()) return;
    setSaving(true);

    try {
      if (editingTemplate?.id) {
        const { error } = await supabase
          .from('site_diary_note_templates')
          .update({ label: templateLabel.trim(), content: templateContent.trim() })
          .eq('id', editingTemplate.id);
        if (error) throw error;
        toast.success('Template updated');
      } else {
        const { error } = await supabase
          .from('site_diary_note_templates')
          .insert({
            profile_id: profile.id,
            label: templateLabel.trim(),
            content: templateContent.trim(),
          });
        if (error) throw error;
        toast.success('Template saved');
      }
      await fetchCustomTemplates();
      setShowCreateDialog(false);
    } catch {
      toast.error('Failed to save template');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (template: NoteTemplate) => {
    if (!template.id) return;
    const { error } = await supabase
      .from('site_diary_note_templates')
      .delete()
      .eq('id', template.id);
    if (error) {
      toast.error('Failed to delete template');
    } else {
      toast.success('Template deleted');
      fetchCustomTemplates();
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" type="button">
            <FileText className="h-3.5 w-3.5 mr-1.5" />
            Templates
            <ChevronDown className="h-3.5 w-3.5 ml-1" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          {/* Default templates */}
          {defaults.map((template) => (
            <DropdownMenuItem
              key={template.label}
              onClick={() => handleApply(template)}
              className="cursor-pointer"
            >
              <FileText className="h-4 w-4 mr-2 text-muted-foreground shrink-0" />
              {template.label}
            </DropdownMenuItem>
          ))}

          {/* Custom templates */}
          {customTemplates.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <div className="px-2 py-1.5">
                <span className="text-xs font-medium text-muted-foreground">My Templates</span>
              </div>
              {customTemplates.map((template) => (
                <DropdownMenuItem
                  key={template.id}
                  className="cursor-pointer flex items-center justify-between group"
                  onClick={() => handleApply(template)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-primary shrink-0" />
                    <span className="truncate">{template.label}</span>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      className="p-1 hover:text-primary"
                      onClick={(e) => { e.stopPropagation(); openEdit(template); }}
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      className="p-1 hover:text-destructive"
                      onClick={(e) => { e.stopPropagation(); handleDelete(template); }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </DropdownMenuItem>
              ))}
            </>
          )}

          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={openCreate} className="cursor-pointer">
            <Plus className="h-4 w-4 mr-2 text-muted-foreground" />
            Create New Template
          </DropdownMenuItem>
          {currentNotes.trim() && (
            <DropdownMenuItem onClick={openCreateFromCurrent} className="cursor-pointer">
              <Save className="h-4 w-4 mr-2 text-muted-foreground" />
              Save Current Notes as Template
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Create/Edit Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? 'Edit Template' : 'Create Template'}</DialogTitle>
            <DialogDescription>
              {editingTemplate
                ? 'Update your custom note template.'
                : 'Save a reusable template for your site diary notes.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="template-label">Template Name</Label>
              <Input
                id="template-label"
                value={templateLabel}
                onChange={(e) => setTemplateLabel(e.target.value)}
                placeholder="e.g. My Daily Report"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="template-content">Template Content</Label>
              <Textarea
                id="template-content"
                value={templateContent}
                onChange={(e) => setTemplateContent(e.target.value)}
                placeholder={"WORK COMPLETED\n\nTRADES ON SITE\n\nNOTES:"}
                rows={10}
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Use headings in CAPS to create sections. Leave blank lines for fill-in areas.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving || !templateLabel.trim() || !templateContent.trim()}
            >
              {saving ? 'Saving...' : editingTemplate ? 'Update' : 'Save Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
