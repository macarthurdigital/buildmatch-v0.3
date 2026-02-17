import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  MapPin, DollarSign, User, Star, Clock, Send, 
  Calendar, CheckCircle, Camera, FileText, Building, GitBranch
} from "lucide-react";

// Mock data
const mockJob = {
  title: "Bathroom Renovation - Full Fit Out",
  builder: "Henry Frank Constructions",
  builderRating: 4.8,
  location: "Bondi, NSW",
  posted: "2 hours ago",
  startDate: "Feb 1, 2026",
};

const mockTimeLog = {
  date: "Jan 25, 2026",
  hours: 7.5,
  rate: 85,
  description: "Completed rough-in for bathroom. Installed copper pipes and tested pressure.",
};

const mockMilestones = [
  { title: "Rough-in Complete", amount: "$3,500", status: "completed" },
  { title: "Fixtures Installed", amount: "$3,200", status: "in_progress" },
  { title: "Final Inspection", amount: "$2,500", status: "upcoming" },
];

const mockReviews = [
  { builder: "Summit Homes", rating: 5, comment: "Excellent work, very professional. Would hire again.", date: "2 weeks ago" },
  { builder: "Coastal Living Co", rating: 5, comment: "On time, clean work, great communication.", date: "1 month ago" },
];

// Mockup Components
export function SiteVisitMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-sky-100/80 to-sky-50/40 dark:from-sky-500/10 dark:to-sky-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-sky-200/60 dark:bg-sky-500/20 rounded-lg">
            <MapPin className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Request Site Visit</span>
        </div>
      </div>
      
      <CardContent className="p-4">
        <div className="bg-muted/30 rounded-lg border border-border p-3 mb-4">
          <div className="flex items-start justify-between mb-2">
            <div>
              <h4 className="font-medium text-foreground text-sm">{mockJob.title}</h4>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                <Building className="w-3 h-3" />
                {mockJob.builder}
                <Star className="w-3 h-3 fill-amber-500 text-amber-500 ml-1" />
                {mockJob.builderRating}
              </div>
            </div>
            <Badge variant="secondary" className="text-xs">Electrical</Badge>
          </div>
          
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-1 text-muted-foreground">
              <MapPin className="w-3 h-3" />
              {mockJob.location}
            </div>
            <div className="flex items-center gap-1 text-muted-foreground">
              <Calendar className="w-3 h-3" />
              Start: {mockJob.startDate}
            </div>
          </div>
        </div>

        {isExpanded && (
          <div className="space-y-3 mb-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Preferred Date</label>
              <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 flex items-center gap-2 text-foreground text-sm">
                <Calendar className="w-3 h-3 text-muted-foreground" />
                Jan 28, 2026 - 9:00 AM
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Message to Builder</label>
              <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 text-foreground text-sm">
                Hi, I'd like to inspect the site before quoting.
              </div>
            </div>
          </div>
        )}

        <Button className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
          <MapPin className="w-4 h-4 mr-2" />
          Request Site Visit
        </Button>
      </CardContent>
    </Card>
  );
}

export function SubmitBidMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-500/10 dark:to-amber-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-amber-200/60 dark:bg-amber-500/20 rounded-lg">
            <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Submit Your Quote</span>
        </div>
      </div>
      
      <CardContent className="p-4 space-y-3">
        <div className="bg-muted/30 rounded-lg p-3 text-sm border border-border">
          <div className="font-medium text-foreground mb-1">{mockJob.title}</div>
          <div className="text-xs text-muted-foreground">{mockJob.builder} • {mockJob.location}</div>
        </div>

        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Your Quote</label>
          <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 flex items-center gap-2">
            <DollarSign className="w-3 h-3 text-muted-foreground" />
            <span className="text-foreground font-medium text-sm">9,200</span>
            <Badge variant="secondary" className="ml-auto text-xs">Inc. GST</Badge>
          </div>
        </div>

        {isExpanded && (
          <>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Estimated Duration</label>
              <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 flex items-center gap-2 text-foreground text-sm">
                <Clock className="w-3 h-3 text-muted-foreground" />
                5 working days
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Message</label>
              <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 text-foreground text-sm">
                Available to start Monday. 15 years experience.
              </div>
            </div>
          </>
        )}

        <Button className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
          <Send className="w-4 h-4 mr-2" />
          Submit Quote
        </Button>
      </CardContent>
    </Card>
  );
}

export function TimeLogMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-violet-100/80 to-violet-50/40 dark:from-violet-500/10 dark:to-violet-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-violet-200/60 dark:bg-violet-500/20 rounded-lg">
            <Clock className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Log Timesheet</span>
        </div>
      </div>
      
      <CardContent className="p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Date</label>
            <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 flex items-center gap-2 text-foreground text-sm">
              <Calendar className="w-3 h-3 text-muted-foreground" />
              {mockTimeLog.date}
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Hours</label>
            <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 flex items-center gap-2 text-foreground text-sm">
              <Clock className="w-3 h-3 text-muted-foreground" />
              {mockTimeLog.hours} hrs
            </div>
          </div>
        </div>

        {isExpanded && (
          <>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Work Description</label>
              <div className="bg-muted/50 border border-border rounded-lg px-3 py-2 text-foreground text-sm">
                {mockTimeLog.description}
              </div>
            </div>
            
            <div className="bg-accent/10 rounded-lg p-3 border border-accent/20">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Rate</span>
                <span className="text-foreground">${mockTimeLog.rate}/hr</span>
              </div>
              <div className="flex items-center justify-between text-sm mt-1">
                <span className="text-muted-foreground">Total</span>
                <span className="font-bold text-accent">${(mockTimeLog.hours * mockTimeLog.rate).toFixed(2)}</span>
              </div>
            </div>
          </>
        )}

        <Button className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
          <Send className="w-4 h-4 mr-2" />
          Submit for Approval
        </Button>
      </CardContent>
    </Card>
  );
}

export function MilestoneSubmitMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-emerald-100/80 to-emerald-50/40 dark:from-emerald-500/10 dark:to-emerald-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-emerald-200/60 dark:bg-emerald-500/20 rounded-lg">
            <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Complete Milestone</span>
        </div>
      </div>
      
      <CardContent className="p-4">
        <div className="space-y-2 mb-4">
          {mockMilestones.map((milestone, i) => (
            <div key={i} className="flex items-center gap-3 p-2.5 bg-muted/30 rounded-lg border border-border">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center ${
                milestone.status === 'completed' ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' :
                milestone.status === 'in_progress' ? 'bg-accent/10 text-accent' :
                'bg-muted text-muted-foreground'
              }`}>
                {milestone.status === 'completed' ? <CheckCircle className="w-4 h-4" /> :
                 <span className="text-xs font-medium">{i + 1}</span>}
              </div>
              <div className="flex-1">
                <div className="font-medium text-foreground text-sm">{milestone.title}</div>
                <div className="text-xs text-muted-foreground">{milestone.amount}</div>
              </div>
              {milestone.status === 'in_progress' && (
                <Badge variant="secondary" className="bg-accent/10 text-accent text-xs">Current</Badge>
              )}
            </div>
          ))}
        </div>

        {isExpanded && (
          <div className="bg-accent/10 border border-accent/20 rounded-lg p-3 mb-4">
            <div className="flex items-center gap-2 mb-2">
              <Camera className="w-4 h-4 text-accent" />
              <span className="font-medium text-foreground text-sm">Add Progress Photos</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="aspect-square bg-muted rounded-lg flex items-center justify-center border-2 border-dashed border-border">
                <Camera className="w-5 h-5 text-muted-foreground" />
              </div>
              <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-emerald-500" />
              </div>
              <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-emerald-500" />
              </div>
            </div>
          </div>
        )}

        <Button className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
          <CheckCircle className="w-4 h-4 mr-2" />
          Mark as Complete
        </Button>
      </CardContent>
    </Card>
  );
}

export function ReviewsMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-500/10 dark:to-amber-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-amber-200/60 dark:bg-amber-500/20 rounded-lg">
            <Star className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Your Reputation</span>
        </div>
      </div>
      
      <CardContent className="p-4">
        <div className="text-center mb-4 p-3 bg-muted/30 rounded-lg border border-border">
          <div className="flex items-center justify-center gap-0.5 mb-1">
            {[1,2,3,4,5].map(i => (
              <Star key={i} className="w-4 h-4 fill-amber-500 text-amber-500" />
            ))}
          </div>
          <div className="text-xl font-bold text-foreground">4.9</div>
          <div className="text-xs text-muted-foreground">Based on 47 reviews</div>
        </div>

        <div className="space-y-2">
          {mockReviews.slice(0, isExpanded ? 2 : 1).map((review, i) => (
            <div key={i} className="p-3 bg-muted/30 rounded-lg border border-border">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                    <User className="w-3 h-3 text-muted-foreground" />
                  </div>
                  <span className="font-medium text-foreground text-sm">{review.builder}</span>
                </div>
                <div className="flex items-center gap-0.5">
                  {[...Array(review.rating)].map((_, j) => (
                    <Star key={j} className="w-3 h-3 fill-amber-500 text-amber-500" />
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">{review.comment}</p>
            </div>
          ))}
        </div>

        {isExpanded && (
          <div className="mt-4 flex items-center gap-2 p-3 bg-accent/10 border border-accent/20 rounded-lg">
            <FileText className="w-4 h-4 text-accent" />
            <span className="text-sm text-foreground">You have 1 pending review to submit</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const mockSubVariations = [
  { title: "Additional circuit for island", type: "scope_increase", amount: "+$950", status: "approved", milestone: "Rough-in" },
  { title: "Upgraded downlights", type: "material_change", amount: "+$600", status: "pending", milestone: "Fixtures" },
];

export function SubVariationsMockup({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <Card className="overflow-hidden border-border">
      <div className="bg-gradient-to-br from-orange-100/80 to-orange-50/40 dark:from-orange-500/10 dark:to-orange-500/5 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-orange-200/60 dark:bg-orange-500/20 rounded-lg">
            <GitBranch className="w-4 h-4 text-orange-600 dark:text-orange-400" />
          </div>
          <span className="font-medium text-foreground text-sm">Variations & Scope Changes</span>
        </div>
      </div>
      
      <CardContent className="p-4">
        {/* Contract summary from sub perspective */}
        <div className="bg-muted/30 rounded-lg border border-border p-3 mb-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-muted-foreground">Original Quote</span>
            <span className="text-sm font-medium text-foreground">$9,200</span>
          </div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-muted-foreground">Approved Variations</span>
            <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">+$950</span>
          </div>
          <div className="border-t border-border pt-1 mt-1 flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">Revised Contract</span>
            <span className="text-sm font-bold text-foreground">$10,150</span>
          </div>
        </div>

        <div className="space-y-2 mb-4">
          {mockSubVariations.map((v, i) => (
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
          <>
            <Button className="w-full mb-3 bg-accent hover:bg-accent/90 text-accent-foreground">
              <GitBranch className="w-4 h-4 mr-2" />
              Request Variation
            </Button>
            <div className="bg-muted/30 rounded-lg border border-border p-3">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-xs font-semibold text-foreground">Audit Trail</span>
              </div>
              <div className="relative border-l-2 border-border ml-1.5 space-y-2">
                {[
                  { action: 'Approved', detail: 'Additional circuit +$950', by: 'Henry Frank Constructions', time: 'Jan 24, 10:00 AM' },
                  { action: 'Submitted', detail: 'Upgraded downlights +$600', by: 'You', time: 'Jan 23, 2:30 PM' },
                  { action: 'Submitted', detail: 'Additional circuit +$950', by: 'You', time: 'Jan 22, 9:15 AM' },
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
          </>
        )}
      </CardContent>
    </Card>
  );
}
