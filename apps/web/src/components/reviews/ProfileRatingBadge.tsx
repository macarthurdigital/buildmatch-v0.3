import { Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import ProfileReviewsDialog from './ProfileReviewsDialog';

interface ProfileRatingBadgeProps {
  avgRating: number;
  totalReviews: number;
  size?: 'sm' | 'md' | 'lg';
  showCount?: boolean;
  className?: string;
  profileId?: string;
  profileName?: string;
  clickable?: boolean;
}

export default function ProfileRatingBadge({ 
  avgRating, 
  totalReviews, 
  size = 'sm',
  showCount = true,
  className,
  profileId,
  profileName,
  clickable = true
}: ProfileRatingBadgeProps) {
  const badge = totalReviews === 0 ? (
    <Badge variant="outline" className={cn("text-muted-foreground", className)}>
      <Star className={cn("mr-1", size === 'sm' ? 'h-3 w-3' : size === 'md' ? 'h-4 w-4' : 'h-5 w-5')} />
      New
    </Badge>
  ) : (
    <Badge 
      variant="secondary" 
      className={cn(
        "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20",
        clickable && profileId && "hover:bg-yellow-500/20 cursor-pointer transition-colors",
        className
      )}
    >
      <Star className={cn(
        "fill-yellow-500 text-yellow-500 mr-1",
        size === 'sm' ? 'h-3 w-3' : size === 'md' ? 'h-4 w-4' : 'h-5 w-5'
      )} />
      <span className={cn(
        "font-semibold",
        size === 'sm' ? 'text-xs' : size === 'md' ? 'text-sm' : 'text-base'
      )}>
        {avgRating.toFixed(1)}
      </span>
      {showCount && (
        <span className={cn(
          "text-muted-foreground ml-1",
          size === 'sm' ? 'text-xs' : size === 'md' ? 'text-sm' : 'text-base'
        )}>
          ({totalReviews})
        </span>
      )}
    </Badge>
  );

  // If clickable and we have a profileId, wrap in dialog
  if (clickable && profileId && totalReviews > 0) {
    return (
      <ProfileReviewsDialog 
        profileId={profileId} 
        profileName={profileName}
        trigger={badge}
      />
    );
  }

  return badge;
}
