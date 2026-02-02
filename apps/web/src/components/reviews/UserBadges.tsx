import { BADGE_CONFIG } from '@/lib/types';
import { cn } from '@/lib/utils';

interface UserBadgesProps {
  badges: string[];
  size?: 'sm' | 'md';
}

export default function UserBadges({ badges, size = 'md' }: UserBadgesProps) {
  if (!badges || badges.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {badges.map((badge) => {
        const config = BADGE_CONFIG[badge];
        if (!config) return null;
        
        return (
          <span
            key={badge}
            className={cn(
              "inline-flex items-center gap-1 rounded-full font-medium",
              config.color,
              size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm'
            )}
          >
            <span>{config.icon}</span>
            <span>{config.label}</span>
          </span>
        );
      })}
    </div>
  );
}
