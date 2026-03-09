import { type ReactNode, useState } from 'react';
import Link from 'next/link';
import { Lock, ArrowRight, Sparkles, Archive } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useFeatureAccess, type BuilderFeature } from '@/hooks/useFeatureAccess';

interface FeatureGateProps {
  feature: BuilderFeature ;
  children: ReactNode;
  /** Optional custom title for the upgrade prompt */
  title?: string; 
  /** Optional custom description */
  description?: string;
}

const FEATURE_LABELS: Record<BuilderFeature, string> = {
  calendar: 'Calendar & Scheduling',
  site_diary: 'Site Diary',
  defects: 'Defect Tracking',
  client_invoicing: 'Client Invoicing',
  project_reports: 'Project Reports',
  analytics: 'Analytics',
};

const TIER_LABELS: Record<string, string> = {
  pro: 'Pro',
  premium: 'Premium',
};

export default function FeatureGate({ feature, children, title, description }: FeatureGateProps) {
  const {
    canCreate,
    canView,
    trialActive,
    trialExpired,
    currentTier,
    requiredTier,
    loading,
  } = useFeatureAccess(feature);
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);

  if (loading) return <>{children}</>;

  if (canCreate || trialActive) return <>{children}</>;

  const featureLabel = FEATURE_LABELS[feature] || feature;
  const tierLabel = TIER_LABELS[requiredTier] || requiredTier;

  // Trial expired: keep the content visible but block creation/edits.
  if (trialExpired && canView) {
    return (
      <>
        <div className="relative">
          <div className="pointer-events-none select-none" aria-hidden>
            {children}
          </div>
          <div className="absolute top-3 right-3 z-20">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="cursor-pointer"
                    onClick={() => setShowUpgradeDialog(true)}
                  >
                    <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800 gap-1">
                      <Archive className="h-3 w-3" />
                      Plan Expired
                    </Badge>
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Your trial has ended. Subscribe to continue creating new records.</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <div
            className="absolute inset-0 z-10 cursor-pointer"
            onClick={() => setShowUpgradeDialog(true)}
          />
        </div>

        <Dialog open={showUpgradeDialog} onOpenChange={setShowUpgradeDialog}>
          <DialogContent className="max-w-md text-center">
            <DialogHeader className="items-center">
              <div className="w-14 h-14 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-2">
                <Archive className="w-7 h-7 text-amber-600" />
              </div>
              <DialogTitle className="text-xl">
                {title || `Your ${featureLabel.toLowerCase()} trial has ended`}
              </DialogTitle>
              <DialogDescription className="text-sm">
                {description || `Your existing ${featureLabel.toLowerCase()} data is still visible. Upgrade to the ${tierLabel} plan to continue creating and managing records.`}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3 mt-2">
              <Button asChild size="lg">
                <Link href="/builder/premium">
                  <Sparkles className="h-4 w-4 mr-2" />
                  Upgrade to {tierLabel}
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Link>
              </Button>
              <p className="text-xs text-muted-foreground">
                You're currently on the <span className="font-medium capitalize">{currentTier}</span> plan
              </p>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // No access at all (starter tier, never had trial access to this feature)
  return (
    <>
      <div className="relative">
        {/* Fully visible preview content */}
        <div className="pointer-events-none select-none" aria-hidden>
          {children}
        </div>

        {/* Transparent click-interceptor overlay */}
        <div
          className="absolute inset-0 z-10 cursor-pointer"
          onClick={() => setShowUpgradeDialog(true)}
        />
      </div>

      {/* Upgrade prompt dialog */}
      <Dialog open={showUpgradeDialog} onOpenChange={setShowUpgradeDialog}>
        <DialogContent className="max-w-md text-center">
          <DialogHeader className="items-center">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
              <Lock className="w-7 h-7 text-primary" />
            </div>
            <DialogTitle className="text-xl">
              {title || `${featureLabel} requires ${tierLabel}`}
            </DialogTitle>
            <DialogDescription className="text-sm">
              {description || `This is a preview of ${featureLabel.toLowerCase()}. Upgrade to the ${tierLabel} plan to start using this feature and other powerful tools for your business.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 mt-2">
            <Button asChild size="lg">
              <Link href="/builder/premium">
                <Sparkles className="h-4 w-4 mr-2" />
                Upgrade to {tierLabel}
                <ArrowRight className="h-4 w-4 ml-2" />
              </Link>
            </Button>
            <p className="text-xs text-muted-foreground">
              You're currently on the <span className="font-medium capitalize">{currentTier}</span> plan
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
