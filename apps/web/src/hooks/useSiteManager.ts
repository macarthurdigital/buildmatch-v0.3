import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { logger } from '@/lib/logger';

interface SiteManagerInfo {
  isSiteManager: boolean;
  memberRole: 'admin' | 'site_manager' | 'other' | null;
  ownerProfileId: string | null;
  companyId: string | null;
  permissions: Record<string, boolean>;
  loading: boolean;
}

export function useSiteManager(): SiteManagerInfo {
  const { profile } = useAuth();
  const [info, setInfo] = useState<SiteManagerInfo>({
    isSiteManager: false,
    memberRole: null,
    ownerProfileId: null,
    companyId: null,
    permissions: {},
    loading: true,
  });

  useEffect(() => {
    if (!profile) {
      setInfo({ isSiteManager: false, memberRole: null, ownerProfileId: null, companyId: null, permissions: {}, loading: false });
      return;
    }

    const fetchMembership = async () => {
      try {
        const { data: membership } = await supabase
          .from('builder_company_memberships')
          .select('role, company_id, permissions')
          .eq('profile_id', profile.id)
          .eq('status', 'active')
          .maybeSingle();

        if (!membership || !['site_manager', 'admin', 'other'].includes(membership.role)) {
          setInfo({ isSiteManager: false, memberRole: null, ownerProfileId: null, companyId: null, permissions: {}, loading: false });
          return;
        }

        // Owner themselves are not a "site manager" — only non-owner members
        const { data: company } = await supabase
          .from('builder_companies')
          .select('owner_profile_id')
          .eq('id', membership.company_id)
          .single();

        if (company?.owner_profile_id === profile.id) {
          setInfo({ isSiteManager: false, memberRole: null, ownerProfileId: null, companyId: null, permissions: {}, loading: false });
          return;
        }

        // Admin members get all permissions automatically
        const effectivePermissions = membership.role === 'admin'
          ? Object.fromEntries(Object.keys((membership.permissions as Record<string, boolean>) || {}).map(k => [k, true]))
          : (membership.permissions as Record<string, boolean>) || {};

        setInfo({
          isSiteManager: true,
          memberRole: membership.role as 'admin' | 'site_manager' | 'other',
          ownerProfileId: company?.owner_profile_id || null,
          companyId: membership.company_id,
          permissions: effectivePermissions,
          loading: false,
        });
      } catch (error) {
        logger.error('Error checking site manager status:', error);
        setInfo({ isSiteManager: false, memberRole: null, ownerProfileId: null, companyId: null, permissions: {}, loading: false });
      }
    };

    fetchMembership();
  }, [profile?.id]);

  return info;
}
