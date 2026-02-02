import { Star, StarHalf } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface CategoryRatingProps {
  category: string;
  label: string;
  description?: string;
  rating: number;
  onChange: (rating: number) => void;
  disabled?: boolean;
}

export default function CategoryRating({
  category,
  label,
  description,
  rating,
  onChange,
  disabled = false,
}: CategoryRatingProps) {
  // Handle click on star - left half = x.0, right half = x.5
  const handleStarClick = (starIndex: number, event: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const isLeftHalf = clickX < rect.width / 2;
    
    // If clicking left half, give (star - 0.5), if right half give full star
    const newRating = isLeftHalf ? starIndex - 0.5 : starIndex;
    onChange(Math.max(0.5, newRating)); // Minimum 0.5 rating
  };

  const renderStar = (starIndex: number) => {
    const isFull = rating >= starIndex;
    const isHalf = !isFull && rating >= starIndex - 0.5;
    
    return (
      <button
        key={starIndex}
        type="button"
        onClick={(e) => handleStarClick(starIndex, e)}
        disabled={disabled}
        className={cn(
          "focus:outline-none transition-transform relative",
          !disabled && "hover:scale-110 cursor-pointer"
        )}
      >
        {isHalf ? (
          <div className="relative">
            <Star className="h-5 w-5 text-muted-foreground/40" />
            <div className="absolute inset-0 overflow-hidden w-1/2">
              <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
            </div>
          </div>
        ) : (
          <Star
            className={cn(
              "h-5 w-5 transition-colors",
              isFull
                ? "fill-yellow-400 text-yellow-400"
                : "text-muted-foreground/40"
            )}
          />
        )}
      </button>
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-sm font-medium">{label}</Label>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>
        <div className="flex items-center gap-1">
          <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => renderStar(star))}
          </div>
          <span className="ml-2 text-sm font-medium text-muted-foreground w-8 text-right">
            {rating.toFixed(1)}
          </span>
        </div>
      </div>
    </div>
  );
}
