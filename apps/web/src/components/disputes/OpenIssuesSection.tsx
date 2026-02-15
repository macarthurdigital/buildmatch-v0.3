 import { AlertTriangle, Clock, MessageSquare } from 'lucide-react';
 import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
 import { Button } from '@/components/ui/button';
 import { Badge } from '@/components/ui/badge';
 import { formatDistanceToNow, isPast } from 'date-fns';
 import type { DisputeDetails } from './DisputeStatusCard';
 
 interface OpenIssuesSectionProps {
   disputes: DisputeDetails[];
   currentUserId: string;
   onRespond: (dispute: DisputeDetails) => void;
 }
 
 export default function OpenIssuesSection({
   disputes,
   currentUserId,
   onRespond,
 }: OpenIssuesSectionProps) {
   // Filter to only show open issues where current user is the reported party and hasn't responded yet
   const openIssues = disputes.filter(d => 
     d.reported_party_id === currentUserId &&
     !d.responded_at &&
     d.status !== 'resolved' &&
     // Only show issues that have a response deadline (like no-shows)
     d.response_deadline &&
     !isPast(new Date(d.response_deadline))
   );
 
   if (openIssues.length === 0) return null;
 
   const getIssueTypeLabel = (issueType: string) => {
     switch (issueType) {
       case 'no_show':
         return 'No-Show Report';
       case 'quality':
         return 'Quality Issue';
       case 'delay':
         return 'Delay Issue';
       default:
         return 'Issue';
     }
   };
 
   return (
     <Card className="border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/20">
       <CardHeader>
         <CardTitle className="text-lg flex items-center gap-2">
           <AlertTriangle className="h-5 w-5 text-amber-600" />
           Issues Requiring Your Response
         </CardTitle>
         <CardDescription>
           The builder has raised {openIssues.length === 1 ? 'an issue' : 'issues'} that require your attention.
           Please respond within the deadline to share your side of the story.
         </CardDescription>
       </CardHeader>
       <CardContent className="space-y-4">
         {openIssues.map(issue => {
           const timeLeft = issue.response_deadline 
             ? formatDistanceToNow(new Date(issue.response_deadline), { addSuffix: false })
             : null;
 
           return (
             <div
               key={issue.id}
               className="p-4 rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-background"
             >
               <div className="flex items-start justify-between gap-4">
                 <div className="flex-1 min-w-0">
                   <div className="flex items-center gap-2 mb-1">
                     <Badge variant="secondary" className="text-amber-700 bg-amber-100 dark:bg-amber-900 dark:text-amber-300">
                       {getIssueTypeLabel(issue.issue_type)}
                     </Badge>
                     {timeLeft && (
                       <span className="text-xs text-muted-foreground flex items-center gap-1">
                         <Clock className="h-3 w-3" />
                         {timeLeft} to respond
                       </span>
                     )}
                   </div>
                   <h4 className="font-medium text-foreground mb-1">{issue.title}</h4>
                   <p className="text-sm text-muted-foreground line-clamp-2 whitespace-pre-wrap">
                     {issue.description}
                   </p>
                   {issue.evidence_urls && issue.evidence_urls.length > 0 && (
                     <p className="text-xs text-muted-foreground mt-2">
                       {issue.evidence_urls.length} supporting document{issue.evidence_urls.length !== 1 ? 's' : ''} attached
                     </p>
                   )}
                 </div>
                 <Button
                   onClick={() => onRespond(issue)}
                   className="shrink-0"
                 >
                   <MessageSquare className="h-4 w-4 mr-2" />
                   Respond
                 </Button>
               </div>
               <div className="mt-3 p-3 rounded bg-amber-50 dark:bg-amber-950/50 text-sm text-amber-800 dark:text-amber-200">
                 <strong>Note:</strong> You can accept the report, provide evidence to dispute it, or explain your position.
                 If you don't respond within the deadline, this may affect your platform reputation.
               </div>
             </div>
           );
         })}
       </CardContent>
     </Card>
   );
 }