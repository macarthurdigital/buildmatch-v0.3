'use client'
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useStartConversation } from '@/hooks/useChat';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Crown, Star, MessageSquare, Briefcase } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { type TradeType, TRADE_TYPE_LABELS } from '@/lib/types';
import { logger } from '@/lib/logger';

interface PremiumSubcontractor {
  profile_id: string;
  full_name: string;
  company_name: string | null;
  years_experience: number | null;
  avg_rating: number;
  total_reviews: number;
}

interface PremiumRecommendationsProps {
  tradeType: TradeType;
  jobId: string;
  onClose?: () => void;
}

export default function PremiumRecommendations({ 
  tradeType, 
  jobId,
  onClose 
}: PremiumRecommendationsProps) {
  const [recommendations, setRecommendations] = useState<PremiumSubcontractor[]>([]);
  const [loading, setLoading] = useState(true);
  const { startConversation } = useStartConversation();
  const router = useRouter();

  useEffect(() => {
    const fetchRecommendations = async () => {
      try {
        const { data, error } = await supabase.rpc('get_premium_subcontractors_by_trade', {
          trade: tradeType,
          limit_count: 5
        });

        if (error) throw error;
        setRecommendations(data || []);
      } catch (error) {
        logger.error('Error fetching premium recommendations:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
  }, [tradeType]);

  const handleContact = async (profileId: string) => {
    const conversationId = await startConversation(profileId, jobId);
    if (conversationId) {
      router.push(`/builder/messages?conversation=${conversationId}`);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-accent" />
            Recommended Premium Subcontractors
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="h-12 w-12 rounded-full" />
              <div className="flex-1">
                <Skeleton className="h-4 w-32 mb-2" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-9 w-24" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (recommendations.length === 0) {
    return null;
  }

  const tradeName = TRADE_TYPE_LABELS[tradeType] || tradeType;

  return (
    <Card className="border-accent/30 bg-gradient-to-br from-accent/5 to-primary/5">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-accent flex items-center justify-center">
              <Crown className="h-5 w-5 text-accent-foreground" />
            </div>
            <div>
              <CardTitle className="text-lg">Recommended {tradeName}s</CardTitle>
              <CardDescription>
                Top-rated premium subcontractors matching your job
              </CardDescription>
            </div>
          </div>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              Dismiss
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {recommendations.map((sub) => (
          <div 
            key={sub.profile_id} 
            className="flex items-center gap-4 p-3 rounded-lg bg-background/50 hover:bg-background/80 transition-colors"
          >
            <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center">
              <Crown className="h-5 w-5 text-accent" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-foreground truncate">
                  {sub.full_name}
                </span>
                <Badge variant="outline" className="shrink-0 border-accent/50 text-accent">
                  <Crown className="h-3 w-3 mr-1" />
                  Premium
                </Badge>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                {sub.company_name && (
                  <span className="truncate">{sub.company_name}</span>
                )}
                {sub.years_experience && (
                  <span className="flex items-center gap-1 shrink-0">
                    <Briefcase className="h-3 w-3" />
                    {sub.years_experience} yrs
                  </span>
                )}
                {sub.total_reviews > 0 && (
                  <span className="flex items-center gap-1 shrink-0">
                    <Star className="h-3 w-3 fill-accent text-accent" />
                    {Number(sub.avg_rating).toFixed(1)} ({sub.total_reviews})
                  </span>
                )}
              </div>
            </div>
            <Button 
              size="sm" 
              variant="outline"
              onClick={() => handleContact(sub.profile_id)}
              className="shrink-0"
            >
              <MessageSquare className="h-4 w-4 mr-1" />
              Message
            </Button>
          </div>
        ))}
        <p className="text-xs text-muted-foreground text-center pt-2">
          These verified premium professionals specialise in {tradeName.toLowerCase()} work
        </p>
      </CardContent>
    </Card>
  );
}
