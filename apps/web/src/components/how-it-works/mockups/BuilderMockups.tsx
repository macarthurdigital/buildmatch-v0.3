import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
   FileText, MapPin, Calendar, User, Star, 
   CheckCircle, Clock, Send, Eye, MessageSquare, FolderOpen, 
   Upload, Shield, Lock, DollarSign, AlertTriangle, ArrowRight, GitBranch
} from "lucide-react";

// Public folder images (served from root, e.g. /sample-floor-plan.jpg)
const SAMPLE_FLOOR_PLAN = "/sample-floor-plan.jpg";

// Mock data
const mockJob = {
   title: "Kitchen Electrical Fit Out",
  trade: "Electrician",
   address: "42 Pacific Highway, Mosman NSW",
   startDate: "15 Feb 2026",
   description: "Complete electrical upgrade for kitchen renovation including new lighting, power points, and switchboard upgrade.",
   project: "123 Ocean View - Mosman",
};

const mockBids = [
  { name: "Mike's Electrical", rating: 4.9, jobs: 47, amount: "$9,200", message: "Available to start Monday. 15 years experience." },
  { name: "Sydney Spark Co", rating: 4.7, jobs: 32, amount: "$8,800", message: "Can complete in 4 days. Licensed & insured." },
  { name: "Pro Wiring Services", rating: 4.8, jobs: 28, amount: "$9,500", message: "Premium fixtures included. 5-year warranty." },
];

const mockMilestones = [
  { title: "Rough-in Complete", amount: "$3,500", status: "paid" },
  { title: "Fixtures Installed", amount: "$3,200", status: "pending_approval" },
  { title: "Final Inspection", amount: "$2,500", status: "upcoming" },
];

const mockInvoices = [
  { id: "INV-001", vendor: "Mike's Electrical", amount: "$3,500", date: "15 Jan 2026" },
  { id: "INV-002", vendor: "Tile World Sydney", amount: "$1,200", date: "18 Jan 2026" },
  { id: "INV-003", vendor: "Mike's Electrical", amount: "$3,200", date: "22 Jan 2026" },
];

const mockEvents = [
  { title: "Electrician on site", time: "8:00 AM", type: "work" },
  { title: "Material delivery", time: "10:30 AM", type: "delivery" },
  { title: "Client walkthrough", time: "4:00 PM", type: "meeting" },
];

// Mockup Components
export function PostJobMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-sky-100/80 to-sky-50/40 dark:from-sky-500/10 dark:to-sky-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-sky-200/60 dark:bg-sky-500/20 rounded-lg">
            <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Post New Job</span>
        </div>
      </div>
      
      <CardContent className="p-4 space-y-3">
        {/* Project Selection */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Project</label>
          <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 flex items-center gap-2 text-foreground text-sm">
            <FolderOpen className="w-3 h-3 text-muted-foreground" />
            {mockJob.project}
          </div>
        </div>

        {/* Job Title */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Job Title</label>
          <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 text-foreground text-sm">
            {mockJob.title}
          </div>
        </div>

        {/* Description - Only show when expanded */}
        {isExpanded && (
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Description</label>
            <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 text-foreground text-sm min-h-[50px]">
              {mockJob.description}
            </div>
          </div>
        )}

        {/* Trade & Address */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Trade Required</label>
            <div className="bg-muted/50 border border-border rounded-lg px-3 py-2">
              <Badge variant="secondary" className="text-xs">{mockJob.trade}</Badge>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Start Date</label>
            <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 flex items-center gap-2 text-foreground text-sm">
              <Calendar className="w-3 h-3 text-muted-foreground" />
              {mockJob.startDate}
            </div>
          </div>
        </div>

        {/* Address */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Address</label>
          <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 flex items-center gap-2 text-foreground text-sm">
            <MapPin className="w-3 h-3 text-muted-foreground" />
            {mockJob.address}
          </div>
        </div>

        {/* Options Row - Only show when expanded */}
        {isExpanded && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2 p-2.5 bg-muted/30 rounded-lg border border-border">
                <Shield className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs text-foreground">Insurance Required</span>
                <div className="ml-auto w-8 h-4 bg-accent rounded-full relative">
                  <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-white rounded-full" />
                </div>
              </div>
              <div className="flex items-center gap-2 p-2.5 bg-muted/30 rounded-lg border border-border">
                <Lock className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs text-foreground">Private Job</span>
                <div className="ml-auto w-8 h-4 bg-muted-foreground/30 rounded-full relative">
                  <div className="absolute left-0.5 top-0.5 w-3 h-3 bg-white rounded-full" />
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Photo Attachments</label>
              <div className="border border-dashed border-border rounded-lg p-3 flex items-center justify-center gap-2 text-muted-foreground bg-muted/20">
                <Upload className="w-4 h-4" />
                <span className="text-xs">Drop files or click to upload</span>
              </div>
            </div>
          </>
        )}

        <Button className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
          <Send className="w-4 h-4 mr-2" />
          Post to Network
        </Button>
      </CardContent>
    </Card>
  );
}

export function ReviewBidsMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  const bidsToShow = isExpanded ? mockBids : mockBids.slice(0, 2);
  
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-500/10 dark:to-amber-500/5 px-4 py-3 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-amber-200/60 dark:bg-amber-500/20 rounded-lg">
            <User className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Incoming Bids</span>
        </div>
        <Badge variant="secondary" className="bg-amber-200/60 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">{mockBids.length} bids</Badge>
      </div>
      
      <CardContent className="p-4 space-y-2">
        {bidsToShow.map((bid, i) => (
          <div key={i} className="bg-muted/30 rounded-lg border border-border p-3 hover:border-accent/50 transition-colors">
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                  <User className="w-4 h-4 text-muted-foreground" />
                </div>
                <div>
                  <div className="font-medium text-foreground text-sm">{bid.name}</div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                    {bid.rating} • {bid.jobs} jobs
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-accent text-sm">{bid.amount}</div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-1">{bid.message}</p>
            {isExpanded && (
              <div className="flex gap-2 mt-3">
                <Button size="sm" className="flex-1 bg-accent hover:bg-accent/90 text-accent-foreground">Accept</Button>
                <Button size="sm" variant="outline" className="flex-1">
                  <MessageSquare className="w-3 h-3 mr-1" />
                  Chat
                </Button>
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function MilestonePaymentsMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-emerald-100/80 to-emerald-50/40 dark:from-emerald-500/10 dark:to-emerald-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-emerald-200/60 dark:bg-emerald-500/20 rounded-lg">
            <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Milestone Tracker</span>
        </div>
      </div>
      
      <CardContent className="p-4">
        <div className="mb-4">
          <div className="flex justify-between text-xs mb-2">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-medium text-foreground">2 of 3 complete</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-accent rounded-full" style={{ width: '66%' }} />
          </div>
        </div>

        <div className="space-y-2">
          {mockMilestones.map((milestone, i) => (
            <div key={i} className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg border border-border">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center ${
                milestone.status === 'paid' ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' :
                milestone.status === 'pending_approval' ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400' :
                'bg-muted text-muted-foreground'
              }`}>
                {milestone.status === 'paid' ? <CheckCircle className="w-4 h-4" /> :
                 milestone.status === 'pending_approval' ? <Clock className="w-4 h-4" /> :
                 <span className="text-xs font-medium">{i + 1}</span>}
              </div>
              <div className="flex-1">
                <div className="font-medium text-foreground text-sm">{milestone.title}</div>
                <div className="text-xs text-muted-foreground">{milestone.amount}</div>
              </div>
              {milestone.status === 'pending_approval' && isExpanded && (
                <Button size="sm" className="bg-accent hover:bg-accent/90 text-accent-foreground">Approve</Button>
              )}
              {milestone.status === 'paid' && (
                <Badge variant="secondary" className="bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 text-xs">Paid</Badge>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function DocumentsMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-violet-100/80 to-violet-50/40 dark:from-violet-500/10 dark:to-violet-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-violet-200/60 dark:bg-violet-500/20 rounded-lg">
            <FileText className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Invoice Management</span>
        </div>
      </div>
      
      <CardContent className="p-4">
        <div className="space-y-2 mb-4">
          {mockInvoices.slice(0, isExpanded ? 3 : 2).map((inv, i) => (
            <div key={i} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border border-border">
              <div className="flex items-center gap-3">
                <FileText className="w-4 h-4 text-violet-500" />
                <div>
                  <div className="font-medium text-foreground text-sm">{inv.id}</div>
                  <div className="text-xs text-muted-foreground">{inv.vendor}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-medium text-foreground text-sm">{inv.amount}</div>
                <div className="text-xs text-muted-foreground">{inv.date}</div>
              </div>
            </div>
          ))}
        </div>

        {isExpanded && (
          <div className="bg-accent/10 border border-accent/20 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium text-foreground text-sm">Client Invoice Bundle</span>
              <Badge variant="secondary" className="bg-accent/20 text-accent text-xs">Ready</Badge>
            </div>
            <div className="text-xs text-muted-foreground mb-3">
              3 invoices consolidated • Total: $7,900 + 15% margin
            </div>
            <Button size="sm" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
              <Send className="w-4 h-4 mr-2" />
              Send to Client
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function CalendarMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-sky-100/80 to-sky-50/40 dark:from-sky-500/10 dark:to-sky-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-sky-200/60 dark:bg-sky-500/20 rounded-lg">
            <Calendar className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Calendar & Site Diary</span>
        </div>
      </div>
      
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="font-medium text-foreground text-sm">Today - Jan 25</div>
          <Button size="sm" variant="outline" className="h-7 text-xs">
            <Calendar className="w-3 h-3 mr-1" />
            Add
          </Button>
        </div>

        <div className="space-y-2">
          {mockEvents.map((event, i) => (
            <div key={i} className="flex items-center gap-3 p-2.5 bg-muted/30 rounded-lg border border-border">
              <div className={`w-1.5 h-8 rounded-full ${
                event.type === 'work' ? 'bg-accent' :
                event.type === 'delivery' ? 'bg-amber-500' :
                'bg-sky-500'
              }`} />
              <div className="flex-1">
                <div className="font-medium text-foreground text-sm">{event.title}</div>
                <div className="text-xs text-muted-foreground">{event.time}</div>
              </div>
            </div>
          ))}
        </div>

        {isExpanded && (
          <div className="mt-4 p-3 bg-muted/50 rounded-lg border border-dashed border-border">
            <div className="flex items-center gap-2 mb-2">
              <Eye className="w-4 h-4 text-accent" />
              <span className="font-medium text-foreground text-sm">Site Diary Entry</span>
            </div>
            <div className="text-xs text-muted-foreground mb-2">
              Electrical rough-in complete. All wiring tested. Ready for inspection.
            </div>
            <Button size="sm" variant="outline" className="w-full h-7 text-xs">Share with Team</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const mockDefects = [
  { title: "Cracked tile - ensuite", priority: "high", status: "open", date: "Jan 22" },
  { title: "Paint touch-up - hallway", priority: "medium", status: "in_progress", date: "Jan 20" },
  { title: "Door alignment - bedroom 2", priority: "low", status: "resolved", date: "Jan 18" },
];

export function DefectsMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-red-100/80 to-red-50/40 dark:from-red-500/10 dark:to-red-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-red-200/60 dark:bg-red-500/20 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Defect & Snagging Manager</span>
        </div>
      </div>
      
      <CardContent className="p-4">
        {/* Plan preview with pin */}
        <div className="relative rounded-lg border border-border mb-4 overflow-hidden">
          <img src={SAMPLE_FLOOR_PLAN} alt="Kitchen floor plan" className="w-full h-64 object-cover object-center opacity-80" draggable={false} />
          <div className="absolute" style={{ left: '65%', top: '40%' }}>
            <div className="w-6 h-6 rounded-full bg-destructive/20 border-2 border-destructive flex items-center justify-center animate-pulse">
              <MapPin className="w-3.5 h-3.5 text-destructive" />
            </div>
          </div>
          <div className="absolute" style={{ left: '30%', top: '60%' }}>
            <div className="w-6 h-6 rounded-full bg-amber-500/20 border-2 border-amber-500 flex items-center justify-center">
              <MapPin className="w-3.5 h-3.5 text-amber-500" />
            </div>
          </div>
        </div>

        <div className="space-y-2 mb-4">
          {mockDefects.map((defect, i) => (
            <div key={i} className="flex items-center gap-3 p-2.5 bg-muted/30 rounded-lg border border-border">
              <AlertTriangle className={`w-4 h-4 shrink-0 ${
                defect.status === 'resolved' ? 'text-emerald-500' : 'text-destructive'
              }`} />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-foreground text-sm truncate">{defect.title}</div>
                <div className="text-xs text-muted-foreground">{defect.date}</div>
              </div>
              <Badge variant="secondary" className={`text-[10px] shrink-0 ${
                defect.priority === 'high' ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400' :
                defect.priority === 'medium' ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400' :
                'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400'
              }`}>{defect.priority}</Badge>
              <Badge variant="secondary" className={`text-[10px] shrink-0 ${
                defect.status === 'open' ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400' :
                defect.status === 'in_progress' ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400' :
                'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400'
              }`}>{defect.status.replace('_', ' ')}</Badge>
            </div>
          ))}
        </div>

        {isExpanded && (
          <div className="bg-muted/30 rounded-lg border border-border p-3">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs font-semibold text-foreground">Version History</span>
            </div>
            <div className="relative border-l-2 border-border ml-1.5 space-y-2">
              {[
                { version: 'v3', summary: 'Status → in progress', by: 'Mike\'s Electrical', time: 'Jan 22, 2:15 PM' },
                { version: 'v2', summary: 'Priority → high, assigned to job', by: 'You', time: 'Jan 22, 9:00 AM' },
                { version: 'v1', summary: 'Defect created', by: 'You', time: 'Jan 20, 3:30 PM' },
              ].map((v, i) => (
                <div key={i} className="pl-4 relative">
                  <div className={`absolute -left-[5px] top-1 w-2 h-2 rounded-full border border-background ${i === 0 ? 'bg-accent' : 'bg-muted-foreground/40'}`} />
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-semibold text-foreground">{v.version}</span>
                    <span className="text-[10px] text-muted-foreground">{v.summary}</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {v.by} • {v.time}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const mockVariations = [
  { title: "Additional waterproofing", type: "scope_increase", amount: "+$1,200", status: "approved", milestone: "Rough-in" },
  { title: "Upgraded fixtures", type: "material_change", amount: "+$800", status: "pending", milestone: "Fixtures" },
];

export function VariationsMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-orange-100/80 to-orange-50/40 dark:from-orange-500/10 dark:to-orange-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-orange-200/60 dark:bg-orange-500/20 rounded-lg">
            <GitBranch className="w-4 h-4 text-orange-600 dark:text-orange-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Variations & Audit Trail</span>
        </div>
      </div>
      
      <CardContent className="p-4">
        {/* Contract summary */}
        <div className="bg-muted/30 rounded-lg border border-border p-3 mb-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-muted-foreground">Original Contract</span>
            <span className="text-sm font-medium text-foreground">$9,200</span>
          </div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-muted-foreground">Approved Variations</span>
            <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">+$1,200</span>
          </div>
          <div className="border-t border-border pt-1 mt-1 flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">Revised Total</span>
            <span className="text-sm font-bold text-foreground">$10,400</span>
          </div>
        </div>

        <div className="space-y-2 mb-4">
          {mockVariations.map((v, i) => (
            <div key={i} className="flex items-center gap-3 p-2.5 bg-muted/30 rounded-lg border border-border">
              <GitBranch className="w-4 h-4 text-orange-500 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-foreground text-sm truncate">{v.title}</div>
                <div className="text-xs text-muted-foreground">Linked to: {v.milestone}</div>
              </div>
              <span className="text-sm font-medium text-foreground shrink-0">{v.amount}</span>
              <Badge variant="secondary" className={`text-[10px] shrink-0 ${
                v.status === 'approved' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400' :
                'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400'
              }`}>{v.status}</Badge>
            </div>
          ))}
        </div>

        {isExpanded && (
          <div className="bg-muted/30 rounded-lg border border-border p-3">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs font-semibold text-foreground">Audit Trail</span>
            </div>
            <div className="relative border-l-2 border-border ml-1.5 space-y-2">
              {[
                { action: 'Approved', icon: '✓', detail: 'Additional waterproofing +$1,200', by: 'You', time: 'Jan 24, 10:00 AM', color: 'text-emerald-500' },
                { action: 'Created', icon: '＋', detail: 'Upgraded fixtures +$800', by: 'Mike\'s Electrical', time: 'Jan 23, 2:30 PM', color: 'text-amber-500' },
                { action: 'Created', icon: '＋', detail: 'Additional waterproofing +$1,200', by: 'Mike\'s Electrical', time: 'Jan 22, 9:15 AM', color: 'text-blue-500' },
              ].map((entry, i) => (
                <div key={i} className="pl-4 relative">
                  <div className={`absolute -left-[5px] top-1 w-2 h-2 rounded-full border border-background ${i === 0 ? 'bg-accent' : 'bg-muted-foreground/40'}`} />
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">{entry.action}</Badge>
                    <span className="text-[10px] text-foreground">{entry.detail}</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {entry.by} • {entry.time}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
