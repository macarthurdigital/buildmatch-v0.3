import { Star } from 'lucide-react';
import { ReviewCategory, SUBCONTRACTOR_REVIEW_CATEGORIES, BUILDER_REVIEW_CATEGORIES, BUILDER_AUTO_CATEGORIES } from '@/lib/types';

interface ReviewCategoryDisplayProps {
  categories: ReviewCategory[];
  reviewerRole: 'builder' | 'subcontractor';
}

export default function ReviewCategoryDisplay({ categories, reviewerRole }: ReviewCategoryDisplayProps) {
  const categoryLabels = reviewerRole === 'builder' 
    ? SUBCONTRACTOR_REVIEW_CATEGORIES 
    : { ...BUILDER_REVIEW_CATEGORIES, ...BUILDER_AUTO_CATEGORIES };

  // Legacy category mapping for backwards compatibility
  const legacyLabels: Record<string, string> = {
    site_readiness_communication: 'Site Readiness / Communication',
  };

  return (
    <div className="grid grid-cols-2 gap-2">
      {categories.map((cat) => {
        const config = (categoryLabels as any)[cat.category];
        const label = config?.label || legacyLabels[cat.category] || cat.category;
        const isAutoCalculated = cat.category === 'payment_on_time' && reviewerRole === 'subcontractor';
        
        return (
          <div 
            key={cat.id} 
            className={`flex items-center justify-between rounded-lg px-3 py-2 ${
              isAutoCalculated 
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800' 
                : 'bg-muted/50'
            }`}
          >
            <span className={`text-sm ${isAutoCalculated ? 'text-emerald-700 dark:text-emerald-300' : 'text-muted-foreground'}`}>
              {label}
              {isAutoCalculated && <span className="ml-1 text-xs">(auto)</span>}
            </span>
            <div className="flex items-center gap-1">
              <Star className={`h-3.5 w-3.5 ${isAutoCalculated ? 'fill-emerald-500 text-emerald-500' : 'fill-yellow-400 text-yellow-400'}`} />
              <span className="text-sm font-medium">{cat.rating}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
