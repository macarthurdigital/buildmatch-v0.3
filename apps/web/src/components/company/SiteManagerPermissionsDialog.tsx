 import { useEffect, useState } from 'react';
 import { supabase } from '@/integrations/supabase/client';
 import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
 import { Button } from '@/components/ui/button';
 import { Switch } from '@/components/ui/switch';
 import { Label } from '@/components/ui/label';
 import { Badge } from '@/components/ui/badge';
 import { Checkbox } from '@/components/ui/checkbox';
 import { toast } from 'sonner';
import { Settings, FolderOpen, Eye, Edit, DollarSign, MessageSquare, CalendarDays, FileText, ClipboardList, CheckCircle } from 'lucide-react';
 import { ScrollArea } from '@/components/ui/scroll-area';
 
 interface SiteManagerPermissionsDialogProps {
   open: boolean;
   onOpenChange: (open: boolean) => void;
   membership: {
     id: string;
     profile_id: string;
     role: string;
     permissions?: Record<string, boolean>;
     profile?: { full_name: string; email: string } | null;
   } | null;
   companyId: string;
   onSaved: () => void;
 }
 
 interface Project {
   id: string;
   name: string;
   suburb: string;
   state: string;
 }
 
 interface ProjectAssignment {
   id: string;
   project_id: string;
 }
 
const DEFAULT_PERMISSIONS: Record<string, boolean> = {
  view_jobs: true,
  view_messages: true,
  view_calendar: true,
  view_site_diary: true,
  view_invoices: true,
  view_client_invoices: true,
  view_reviews: true,
  view_margins: false,
  edit_jobs: false,
  post_jobs: false,
  approve_payments: false,
  manage_invoices: false,
  manage_payments: false,
  manage_projects: false,
  manage_preferred_contacts: false,
  edit_company_profile: false,
  manage_subscription: false,
};

const PERMISSION_CONFIG = [
  { key: 'view_jobs', label: 'View Jobs', icon: FileText, category: 'view' },
  { key: 'view_messages', label: 'View Messages', icon: MessageSquare, category: 'view' },
  { key: 'view_calendar', label: 'View Calendar', icon: CalendarDays, category: 'view' },
  { key: 'view_site_diary', label: 'View Site Diary', icon: ClipboardList, category: 'view' },
  { key: 'view_invoices', label: 'View Subcontractor Invoices', icon: FileText, category: 'view' },
  { key: 'view_client_invoices', label: 'View Client Invoices', icon: FileText, category: 'view' },
  { key: 'view_reviews', label: 'View Reviews', icon: ClipboardList, category: 'view' },
  { key: 'view_margins', label: 'View Margin Details', icon: DollarSign, category: 'sensitive' },
  { key: 'edit_jobs', label: 'Edit Existing Jobs', icon: Edit, category: 'edit' },
  { key: 'post_jobs', label: 'Post New Jobs', icon: Edit, category: 'edit' },
  { key: 'approve_payments', label: 'Approve Milestone Payments', icon: CheckCircle, category: 'finance' },
  { key: 'manage_invoices', label: 'Create & Manage Client Invoices', icon: FileText, category: 'finance' },
  { key: 'manage_payments', label: 'Process Payments & Payment Details', icon: DollarSign, category: 'finance' },
  { key: 'manage_projects', label: 'Create & Edit Projects', icon: FolderOpen, category: 'edit' },
  { key: 'manage_preferred_contacts', label: 'Manage Preferred Contacts', icon: Settings, category: 'edit' },
  { key: 'edit_company_profile', label: 'Edit Company Profile', icon: Edit, category: 'edit' },
  { key: 'manage_subscription', label: 'Manage Subscription', icon: Settings, category: 'sensitive' },
];
 
 export function SiteManagerPermissionsDialog({
   open,
   onOpenChange,
   membership,
   companyId,
   onSaved,
 }: SiteManagerPermissionsDialogProps) {
   const [loading, setLoading] = useState(false);
   const [saving, setSaving] = useState(false);
   const [permissions, setPermissions] = useState<Record<string, boolean>>(DEFAULT_PERMISSIONS);
   const [projects, setProjects] = useState<Project[]>([]);
   const [assignedProjectIds, setAssignedProjectIds] = useState<Set<string>>(new Set());
   const [existingAssignments, setExistingAssignments] = useState<ProjectAssignment[]>([]);
 
   useEffect(() => {
     if (open && membership) {
       loadData();
     }
   }, [open, membership?.id]);
 
   const loadData = async () => {
     if (!membership) return;
     setLoading(true);
     try {
       // Load permissions from membership
       const currentPerms = membership.permissions || DEFAULT_PERMISSIONS;
       setPermissions({ ...DEFAULT_PERMISSIONS, ...currentPerms });
 
       // Load all projects for this company (via builder_id matching company owner)
       const { data: companyData } = await supabase
         .from('builder_companies')
         .select('owner_profile_id')
         .eq('id', companyId)
         .single();
 
       if (companyData) {
         const { data: projectsData } = await supabase
           .from('builder_projects')
           .select('id, name, suburb, state')
           .eq('builder_id', companyData.owner_profile_id)
           .order('name');
         setProjects(projectsData || []);
       }
 
       // Load current project assignments
       const { data: assignmentsData } = await supabase
         .from('builder_company_project_assignments')
         .select('id, project_id')
         .eq('membership_id', membership.id);
 
       const assignments = assignmentsData || [];
       setExistingAssignments(assignments);
       setAssignedProjectIds(new Set(assignments.map((a) => a.project_id)));
     } catch (e: any) {
       toast.error(e.message ?? 'Error loading data');
     } finally {
       setLoading(false);
     }
   };
 
   const togglePermission = (key: string) => {
     setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
   };
 
   const toggleProject = (projectId: string) => {
     setAssignedProjectIds((prev) => {
       const next = new Set(prev);
       if (next.has(projectId)) {
         next.delete(projectId);
       } else {
         next.add(projectId);
       }
       return next;
     });
   };
 
   const handleSave = async () => {
     if (!membership) return;
     setSaving(true);
     try {
       // Update permissions on membership
       const { error: permError } = await supabase
         .from('builder_company_memberships')
         .update({ permissions })
         .eq('id', membership.id);
 
       if (permError) throw permError;
 
       // Determine which assignments to add/remove
       const currentIds = new Set(existingAssignments.map((a) => a.project_id));
       const toAdd = [...assignedProjectIds].filter((id) => !currentIds.has(id));
       const toRemove = existingAssignments.filter((a) => !assignedProjectIds.has(a.project_id));
 
       // Remove unassigned projects
       if (toRemove.length > 0) {
         const { error: removeError } = await supabase
           .from('builder_company_project_assignments')
           .delete()
           .in('id', toRemove.map((a) => a.id));
         if (removeError) throw removeError;
       }
 
       // Add new assignments
       if (toAdd.length > 0) {
         const { error: addError } = await supabase
           .from('builder_company_project_assignments')
           .insert(toAdd.map((projectId) => ({
             membership_id: membership.id,
             project_id: projectId,
           })));
         if (addError) throw addError;
       }
 
       toast.success('Site manager access updated.');
       onSaved();
       onOpenChange(false);
     } catch (e: any) {
       toast.error(e.message ?? 'Error saving');
     } finally {
       setSaving(false);
     }
   };
 
    const viewPerms = PERMISSION_CONFIG.filter((p) => p.category === 'view');
    const editPerms = PERMISSION_CONFIG.filter((p) => p.category === 'edit');
    const financePerms = PERMISSION_CONFIG.filter((p) => p.category === 'finance');
    const sensitivePerms = PERMISSION_CONFIG.filter((p) => p.category === 'sensitive');
 
   return (
     <Dialog open={open} onOpenChange={onOpenChange}>
       <DialogContent className="max-w-lg">
         <DialogHeader>
           <DialogTitle className="flex items-center gap-2">
             <Settings className="h-5 w-5" />
             Manage Access
           </DialogTitle>
          <DialogDescription>
            Configure what{" "}
            <span className="font-medium text-foreground">
              {membership?.role === "admin"
                ? "this company admin"
                : membership?.profile?.full_name || "this site manager"}
            </span>{" "}
            can see and do.
          </DialogDescription>
         </DialogHeader>
 
         {loading ? (
           <div className="py-8 text-center text-sm text-muted-foreground">Loading...</div>
         ) : (
           <ScrollArea className="max-h-[60vh] pr-4">
             <div className="space-y-6">
               {/* Project Assignments */}
               <div className="space-y-3">
                 <div className="flex items-center gap-2">
                   <FolderOpen className="h-4 w-4 text-muted-foreground" />
                   <h3 className="font-semibold">Assigned Projects</h3>
                 </div>
                 <p className="text-sm text-muted-foreground">
                   Select which projects this site manager can access.
                 </p>
                 {projects.length === 0 ? (
                   <p className="text-sm text-muted-foreground italic">No projects found.</p>
                 ) : (
                   <div className="grid gap-2">
                     {projects.map((project) => (
                       <label
                         key={project.id}
                         className="flex items-center gap-3 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/50 transition-colors"
                       >
                         <Checkbox
                           checked={assignedProjectIds.has(project.id)}
                           onCheckedChange={() => toggleProject(project.id)}
                         />
                         <div className="flex-1 min-w-0">
                           <div className="font-medium truncate">{project.name}</div>
                           <div className="text-xs text-muted-foreground">
                             {project.suburb}, {project.state}
                           </div>
                         </div>
                       </label>
                     ))}
                   </div>
                 )}
               </div>
 
               {/* View Permissions */}
               <div className="space-y-3">
                 <div className="flex items-center gap-2">
                   <Eye className="h-4 w-4 text-muted-foreground" />
                   <h3 className="font-semibold">View Permissions</h3>
                 </div>
                 <div className="grid gap-2">
                   {viewPerms.map((perm) => {
                     const Icon = perm.icon;
                     return (
                       <div
                         key={perm.key}
                         className="flex items-center justify-between rounded-lg border border-border p-3"
                       >
                         <div className="flex items-center gap-3">
                           <Icon className="h-4 w-4 text-muted-foreground" />
                           <Label htmlFor={perm.key} className="cursor-pointer">{perm.label}</Label>
                         </div>
                         <Switch
                           id={perm.key}
                           checked={permissions[perm.key] ?? false}
                           onCheckedChange={() => togglePermission(perm.key)}
                         />
                       </div>
                     );
                   })}
                 </div>
               </div>
 
               {/* Edit Permissions */}
               <div className="space-y-3">
                 <div className="flex items-center gap-2">
                   <Edit className="h-4 w-4 text-muted-foreground" />
                   <h3 className="font-semibold">Edit Permissions</h3>
                 </div>
                 <div className="grid gap-2">
                   {editPerms.map((perm) => {
                     const Icon = perm.icon;
                     return (
                       <div
                         key={perm.key}
                         className="flex items-center justify-between rounded-lg border border-border p-3"
                       >
                         <div className="flex items-center gap-3">
                           <Icon className="h-4 w-4 text-muted-foreground" />
                           <Label htmlFor={perm.key} className="cursor-pointer">{perm.label}</Label>
                         </div>
                         <Switch
                           id={perm.key}
                           checked={permissions[perm.key] ?? false}
                           onCheckedChange={() => togglePermission(perm.key)}
                         />
                       </div>
                     );
                   })}
                 </div>
               </div>

                {/* Finance & Payments */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <h3 className="font-semibold">Finance & Payments</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Grant access to invoicing, milestone approvals and payment processing.
                  </p>
                  <div className="grid gap-2">
                    {financePerms.map((perm) => {
                      const Icon = perm.icon;
                      return (
                        <div
                          key={perm.key}
                          className="flex items-center justify-between rounded-lg border border-border p-3"
                        >
                          <div className="flex items-center gap-3">
                            <Icon className="h-4 w-4 text-muted-foreground" />
                            <Label htmlFor={perm.key} className="cursor-pointer">{perm.label}</Label>
                          </div>
                          <Switch
                            id={perm.key}
                            checked={permissions[perm.key] ?? false}
                            onCheckedChange={() => togglePermission(perm.key)}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Sensitive Permissions */}
               <div className="space-y-3">
                 <div className="flex items-center gap-2">
                   <DollarSign className="h-4 w-4 text-warning" />
                   <h3 className="font-semibold">Sensitive Information</h3>
                   <Badge variant="outline" className="text-warning border-warning/30">Caution</Badge>
                 </div>
                 <div className="grid gap-2">
                   {sensitivePerms.map((perm) => {
                     const Icon = perm.icon;
                     return (
                       <div
                         key={perm.key}
                         className="flex items-center justify-between rounded-lg border border-warning/30 bg-warning/5 p-3"
                       >
                         <div className="flex items-center gap-3">
                           <Icon className="h-4 w-4 text-warning" />
                           <Label htmlFor={perm.key} className="cursor-pointer">{perm.label}</Label>
                         </div>
                         <Switch
                           id={perm.key}
                           checked={permissions[perm.key] ?? false}
                           onCheckedChange={() => togglePermission(perm.key)}
                         />
                       </div>
                     );
                   })}
                 </div>
               </div>
             </div>
           </ScrollArea>
         )}
 
         <div className="flex justify-end gap-2 pt-4 border-t">
           <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
             Cancel
           </Button>
           <Button onClick={handleSave} disabled={saving || loading}>
             {saving ? 'Saving...' : 'Save Changes'}
           </Button>
         </div>
       </DialogContent>
     </Dialog>
   );
 }