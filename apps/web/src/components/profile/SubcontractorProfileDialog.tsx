import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { TradeType, TRADE_TYPE_LABELS } from '@/lib/types';
import { User, Briefcase, Clock, Star, Image as ImageIcon } from 'lucide-react';
import ProfileRatingBadge from '@/components/reviews/ProfileRatingBadge';
import { useProfileRating } from '@/hooks/useProfileRating';

interface SubcontractorProfileDialogProps {
  profileId: string;
  profileName: string;
  companyName?: string | null;
  trigger: React.ReactNode;
}

interface SubcontractorData {
  bio: string | null;
  trades: TradeType[];
  years_experience: number | null;
  hourly_rate: number | null;
  portfolio_images: string[];
}

export default function SubcontractorProfileDialog({
  profileId,
  profileName,
  companyName,
  trigger,
}: SubcontractorProfileDialogProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [subData, setSubData] = useState<SubcontractorData | null>(null);
  const profileRating = useProfileRating(profileId);

  useEffect(() => {
    if (open && profileId) {
      fetchSubcontractorData();
    }
  }, [open, profileId]);

  const fetchSubcontractorData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('subcontractor_profiles_public')
        .select('bio, trades, years_experience, hourly_rate, portfolio_images')
        .eq('profile_id', profileId)
        .maybeSingle();

      if (error) throw error;
      if (data) {
        // Filter out any trades that are no longer valid (e.g., 'hvac' was removed)
        const validTrades = (data.trades || []).filter((t: string) => 
          t !== 'hvac' && Object.keys(TRADE_TYPE_LABELS).includes(t)
        ) as TradeType[];
        setSubData({ ...data, trades: validTrades });
      } else {
        setSubData(null);
      }
    } catch (error) {
      console.error('Error fetching subcontractor data:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="h-12 w-12 bg-secondary rounded-full flex items-center justify-center">
              <User className="h-6 w-6 text-muted-foreground" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span>{profileName}</span>
                {!profileRating.loading && (
                  <ProfileRatingBadge
                    avgRating={profileRating.avgRating}
                    totalReviews={profileRating.totalReviews}
                    size="sm"
                    profileId={profileId}
                    profileName={profileName}
                  />
                )}
              </div>
              {companyName && (
                <p className="text-sm font-normal text-muted-foreground">{companyName}</p>
              )}
            </div>
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="max-h-[65vh] pr-4">
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : (
            <div className="space-y-6">
              {/* Quick Stats - Always show the card layout */}
              <div className="grid grid-cols-2 gap-4">
                <Card>
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Clock className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">
                        {subData?.years_experience ?? '—'}
                      </p>
                      <p className="text-sm text-muted-foreground">Years Experience</p>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-accent/10 flex items-center justify-center">
                      <Star className="h-5 w-5 text-accent" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">
                        {profileRating.totalReviews > 0 ? profileRating.avgRating.toFixed(1) : '—'}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {profileRating.totalReviews > 0 
                          ? `${profileRating.totalReviews} Review${profileRating.totalReviews !== 1 ? 's' : ''}`
                          : 'No Reviews Yet'
                        }
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Trades */}
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Trades</h4>
                {subData?.trades && subData.trades.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {subData.trades.map((trade) => (
                      <Badge key={trade} variant="secondary">
                        {TRADE_TYPE_LABELS[trade] || trade}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No trades listed</p>
                )}
              </div>

              {/* Bio */}
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">About</h4>
                {subData?.bio ? (
                  <p className="text-sm leading-relaxed">{subData.bio}</p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No bio provided yet</p>
                )}
              </div>

              {/* Portfolio / Highlighted Work */}
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
                  <ImageIcon className="h-4 w-4" />
                  Highlighted Work
                </h4>
                {subData?.portfolio_images && subData.portfolio_images.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {subData.portfolio_images.map((url, index) => (
                      <a
                        key={index}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="aspect-square rounded-lg overflow-hidden border border-border hover:border-primary transition-colors group"
                      >
                        <img
                          src={url}
                          alt={`Portfolio ${index + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </a>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 border border-dashed border-border rounded-lg text-muted-foreground">
                    <ImageIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No portfolio images uploaded yet</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
