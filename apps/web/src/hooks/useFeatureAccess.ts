import { useBuilderSubscription, BuilderSubscriptionStatus } from './useBuilderSubscription';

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
  const hasAccess = hasFeatureAccess(currentTier, feature);
  const requiredTier = getRequiredTier(feature);
  
  // Trial active = full access to everything
  const trialActive = status?.trial_active ?? false;
  // Trial expired without subscription = read-only archive mode
  const trialExpired = status?.trial_expired ?? false;
  
  // During trial, all features are accessible (tier is set to 'premium' by DB)
  // After trial expiry, features are gated but existing data is viewable
  const canCreate = hasAccess && !trialExpired;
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
