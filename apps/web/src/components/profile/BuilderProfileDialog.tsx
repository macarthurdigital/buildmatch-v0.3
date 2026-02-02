import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import ProfileRatingBadge from '@/components/reviews/ProfileRatingBadge';
import ProfileReviewsDialog from '@/components/reviews/ProfileReviewsDialog';
import { useProfileRating } from '@/hooks/useProfileRating';
import { Building2, FileText } from 'lucide-react';
import { logger } from '@/lib/logger';

interface BuilderProfileDialogProps {
  builderProfileId: string;
  trigger: React.ReactNode;
}

interface BuilderPublicProfile {
  id: string;
  full_name: string;
  company_name: string | null;
  bio: string | null;
}

export default function BuilderProfileDialog({ builderProfileId, trigger }: BuilderProfileDialogProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<BuilderPublicProfile | null>(null);
  const rating = useProfileRating(builderProfileId);

  useEffect(() => {
    if (!open || !builderProfileId) return;
    void fetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, builderProfileId]);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('get_builder_public_profile', {
        p_builder_profile_id: builderProfileId,
      });

      if (error) throw error;
      setData((data as any)?.[0] ?? null);
    } catch (e) {
      logger.error('Error fetching builder public profile:', e);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const displayName = data?.company_name || data?.full_name || 'Builder';

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            {displayName}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : !data ? (
          <div className="text-sm text-muted-foreground">Profile unavailable.</div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-foreground">{data.full_name}</div>
                {data.company_name && <div className="text-sm text-muted-foreground">{data.company_name}</div>}
              </div>
              <ProfileRatingBadge
                avgRating={rating.avgRating}
                totalReviews={rating.totalReviews}
                size="sm"
                profileId={data.id}
                profileName={displayName}
              />
            </div>

            <div className="flex items-center gap-2">
              <ProfileReviewsDialog
                profileId={data.id}
                profileName={displayName}
                trigger={
                  <div className="inline-flex items-center gap-2 text-sm font-medium text-primary">
                    <FileText className="h-4 w-4" /> View reviews
                  </div>
                }
              />
            </div>

            {data.bio && (
              <div className="rounded-lg border border-border p-3">
                <div className="text-xs font-medium text-muted-foreground mb-1">Bio</div>
                <div className="text-sm text-foreground whitespace-pre-wrap">{data.bio}</div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
