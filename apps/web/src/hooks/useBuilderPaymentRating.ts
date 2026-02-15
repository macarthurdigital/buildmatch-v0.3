import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

export interface BuilderPaymentRating {
  avgRating: number | null;
  totalPayments: number;
  avgDaysToPay: number | null;
  loading: boolean;
  paysOnTime: boolean; // true if rating >= 4.5
}

export function useBuilderPaymentRating(profileId: string | undefined): BuilderPaymentRating {
  const [data, setData] = useState<BuilderPaymentRating>({
    avgRating: null,
    totalPayments: 0,
    avgDaysToPay: null,
    loading: true,
    paysOnTime: false,
  });

  useEffect(() => {
    if (!profileId) {
      setData({
        avgRating: null,
        totalPayments: 0,
        avgDaysToPay: null,
        loading: false,
        paysOnTime: false,
      });
      return;
    }

    const fetchPaymentRating = async () => {
      try {
        const { data: result, error } = await supabase.rpc('get_builder_payment_rating', {
          p_builder_profile_id: profileId,
        });

        if (error) throw error;

        if (result && result.length > 0) {
          const row = result[0];
          const avgRating = row.avg_rating ? Number(row.avg_rating) : null;
          setData({
            avgRating,
            totalPayments: row.total_payments || 0,
            avgDaysToPay: row.avg_days_to_pay ? Number(row.avg_days_to_pay) : null,
            loading: false,
            paysOnTime: avgRating !== null && avgRating >= 4,
          });
        } else {
          setData({
            avgRating: null,
            totalPayments: 0,
            avgDaysToPay: null,
            loading: false,
            paysOnTime: false,
          });
        }
      } catch (error) {
        logger.error('Error fetching builder payment rating:', error);
        setData({
          avgRating: null,
          totalPayments: 0,
          avgDaysToPay: null,
          loading: false,
          paysOnTime: false,
        });
      }
    };

    fetchPaymentRating();
  }, [profileId]);

  return data;
}
