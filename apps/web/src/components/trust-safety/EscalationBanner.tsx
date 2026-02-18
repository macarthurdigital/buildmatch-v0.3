'use client';

import { AlertTriangle, MessageSquare, Phone, Mail, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface EscalationBannerProps {
  issueType?: 'dispute' | 'no_show' | 'urgent';
  className?: string;
}

export function EscalationBanner({ issueType = 'dispute', className }: EscalationBannerProps) {
  const isUrgent = issueType === 'urgent';
  
  return (
    <Card className={`border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-orange-950/50 ${className || ''}`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className={`h-5 w-5 shrink-0 mt-0.5 ${isUrgent ? 'text-destructive' : 'text-orange-600 dark:text-orange-400'}`} />
          <div className="flex-1 space-y-3">
            <div>
              <h4 className="font-medium text-foreground">
                {isUrgent ? 'Need Urgent Assistance?' : 'Having an Issue?'}
              </h4>
              <p className="text-sm text-muted-foreground mt-1">
                {issueType === 'no_show' 
                  ? "If someone didn't show up for scheduled work, you can report this and our team will follow up."
                  : issueType === 'urgent'
                  ? "For safety concerns or urgent matters requiring immediate attention, please contact us directly."
                  : "If you're experiencing problems with this job, we're here to help resolve them fairly."}
              </p>
            </div>
            
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => window.dispatchEvent(new Event('open-support-chat'))}
              >
                <MessageSquare className="h-4 w-4" />
                Contact Support
              </Button>
              <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground" asChild>
                <a href="mailto:contact@buildmatch.au">
                  <Mail className="h-4 w-4" />
                  contact@buildmatch.au
                </a>
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              Response times: Standard issues within 48 hours • Urgent matters within 24 hours
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
