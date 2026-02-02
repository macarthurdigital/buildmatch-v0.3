import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

export interface ProfileRating {
  avgRating: number;
  totalReviews: number;
  loading: boolean;
}

export function useProfileRating(profileId: string | undefined): ProfileRating {
  const [rating, setRating] = useState<ProfileRating>({
    avgRating: 0,
    totalReviews: 0,
    loading: true,
  });

  useEffect(() => {
    if (!profileId) {
      setRating({ avgRating: 0, totalReviews: 0, loading: false });
      return;
    }

    const fetchRating = async () => {
      try {
        const { data } = await supabase
          .from('reviews')
          .select('rating')
          .eq('reviewee_id', profileId)
          .eq('is_visible', true);

        if (data && data.length > 0) {
          const total = data.length;
          const avg = data.reduce((sum, r) => sum + r.rating, 0) / total;
          setRating({
            avgRating: Math.round(avg * 10) / 10,
            totalReviews: total,
            loading: false,
          });
        } else {
          setRating({ avgRating: 0, totalReviews: 0, loading: false });
        }
      } catch (error) {
        logger.error('Error fetching profile rating:', error);
        setRating({ avgRating: 0, totalReviews: 0, loading: false });
      }
    };

    fetchRating();
  }, [profileId]);

  return rating;
}

// Fetch ratings for multiple profiles at once
export async function fetchProfileRatings(profileIds: string[]): Promise<Map<string, { avgRating: number; totalReviews: number }>> {
  const ratingsMap = new Map<string, { avgRating: number; totalReviews: number }>();
  
  if (profileIds.length === 0) return ratingsMap;

  try {
    const { data } = await supabase
      .from('reviews')
      .select('reviewee_id, rating')
      .in('reviewee_id', profileIds)
      .eq('is_visible', true);

    if (data) {
      // Group by reviewee_id
      const grouped = data.reduce((acc, review) => {
        if (!acc[review.reviewee_id]) {
          acc[review.reviewee_id] = [];
        }
        acc[review.reviewee_id].push(review.rating);
        return acc;
      }, {} as Record<string, number[]>);

      // Calculate averages
      for (const [profileId, ratings] of Object.entries(grouped)) {
        const avg = ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
        ratingsMap.set(profileId, {
          avgRating: Math.round(avg * 10) / 10,
          totalReviews: ratings.length,
        });
      }
    }
  } catch (error) {
    logger.error('Error fetching profile ratings:', error);
  }

  return ratingsMap;
}
