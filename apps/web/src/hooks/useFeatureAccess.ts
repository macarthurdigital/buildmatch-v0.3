import { useBuilderSubscription } from './useBuilderSubscription';

export type BuilderFeature = 
  | 'calendar'
  | 'site_diary'
  | 'defects'
  | 'client_invoicing'
  | 'project_reports'
  | 'analytics';

type Tier = 'starter' | 'pro' | 'premium';

const FEATURE_TIER_MAP: Record<BuilderFeature, Tier> = {
  calendar: 'pro',
  site_diary: 'pro',
  defects: 'pro',
  client_invoicing: 'premium',
  project_reports: 'premium',
  analytics: 'premium',
};

const TIER_ORDER: Record<Tier, number> = {
  starter: 0,
  pro: 1,
  premium: 2,
};

export function getRequiredTier(feature: BuilderFeature): Tier {
  return FEATURE_TIER_MAP[feature];
}

export function hasFeatureAccess(currentTier: Tier | undefined, feature: BuilderFeature): boolean {
  if (!currentTier) return false;
  const requiredTier = FEATURE_TIER_MAP[feature];
  return TIER_ORDER[currentTier] >= TIER_ORDER[requiredTier];
}

export function useFeatureAccess(feature: BuilderFeature) {
  const { status, loading } = useBuilderSubscription();
  
  const currentTier = status?.current_tier || 'starter';
  const tierAccess = hasFeatureAccess(currentTier, feature);
  const requiredTier = getRequiredTier(feature);
  const subscriptionActive = status?.subscription_active ?? false;
  const trialDaysRemaining = status?.trial_days_remaining ?? 0;

  // Fall back to the derived trial state so the UI behaves correctly
  // even if the subscription RPC shape temporarily lags behind.
  const trialActive =
    status?.trial_active ?? (!subscriptionActive && trialDaysRemaining > 0);
  const trialExpired =
    status?.trial_expired ?? (!subscriptionActive && trialDaysRemaining <= 0);

  const hasAccess = trialActive || tierAccess;
  const canCreate = trialActive || (tierAccess && !trialExpired);
  const canView = hasAccess || trialExpired;

  return {
    hasAccess,
    canCreate,
    canView,
    currentTier,
    requiredTier,
    trialActive,
    trialExpired,
    loading,
  };
}
