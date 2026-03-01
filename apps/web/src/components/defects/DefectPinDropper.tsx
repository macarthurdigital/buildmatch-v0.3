import { useState, useRef, useCallback } from 'react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { PdfPlanViewer } from './PdfPlanViewer';

interface DefectPin {
  id: string;
  pin_x: number;
  pin_y: number;
  title: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'critical';
}

interface DefectPinDropperProps {
  imageUrl: string;
  pins: DefectPin[];
  onPinDrop?: (x: number, y: number) => void;
  onPinClick?: (pin: DefectPin) => void;
  isDropMode?: boolean;
}

const priorityColors: Record<string, string> = {
  low: 'bg-blue-500',
  medium: 'bg-amber-500',
  high: 'bg-orange-500',
  critical: 'bg-red-600',
};

const statusRing: Record<string, string> = {
  open: 'ring-red-400',
  in_progress: 'ring-amber-400',
  resolved: 'ring-green-400',
  closed: 'ring-gray-400',
};

export default function DefectPinDropper({
  imageUrl,
  pins,
  onPinDrop,
  onPinClick,
  isDropMode = false,
}: DefectPinDropperProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [previewPin, setPreviewPin] = useState<{ x: number; y: number } | null>(null);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isDropMode || !onPinDrop || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      onPinDrop(Math.round(x * 100) / 100, Math.round(y * 100) / 100);
      setPreviewPin(null);
    },
    [isDropMode, onPinDrop]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isDropMode || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setPreviewPin({ x, y });
    },
    [isDropMode]
  );

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative overflow-hidden rounded-lg border border-border select-none min-h-[480px]',
        isDropMode && 'cursor-crosshair'
      )}
      onClick={handleClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPreviewPin(null)}
    >
      {imageUrl.toLowerCase().endsWith('.pdf') ? (
        <>
          <PdfPlanViewer
            pdfUrl={imageUrl}
            pins={pins.map((p) => ({ id: p.id, x: p.pin_x, y: p.pin_y }))}
            onPinClick={(id) => {
              const pin = pins.find((p) => p.id === id);
              if (pin) onPinClick?.(pin);
            }}
            onPinDrop={isDropMode ? onPinDrop : undefined}
            className="min-h-[480px] w-full"
          />
          {isDropMode && (
            <div className="absolute top-3 left-3 z-20 pointer-events-none">
              <Badge className="bg-primary text-primary-foreground shadow-md text-xs">
                📌 Click on the plan to place defect pin
              </Badge>
            </div>
          )}
        </>
      ) : (
        <>
          <img
            src={imageUrl}
            alt="Plan"
            className="w-full h-auto block min-h-[320px] object-contain"
            draggable={false}
          />

          {/* Existing pins */}
          {pins.map((pin) => (
            <Tooltip key={pin.id}>
              <TooltipTrigger asChild>
                <button
                  className={cn(
                    'absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 shadow-lg transition-transform hover:scale-125 z-10',
                    priorityColors[pin.priority],
                    statusRing[pin.status]
                  )}
                  style={{ left: `${pin.pin_x}%`, top: `${pin.pin_y}%` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPinClick?.(pin);
                  }}
                >
                  <span className="sr-only">{pin.title}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-[200px]">
                <p className="font-medium text-sm">{pin.title}</p>
                <div className="flex gap-1.5 mt-1">
                  <Badge variant="outline" className="text-[10px] px-1 py-0">{pin.priority}</Badge>
                  <Badge variant="outline" className="text-[10px] px-1 py-0">{pin.status}</Badge>
                </div>
              </TooltipContent>
            </Tooltip>
          ))}

          {/* Preview pin while in drop mode */}
          {isDropMode && previewPin && (
            <div
              className="absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/60 ring-2 ring-primary animate-pulse pointer-events-none z-20"
              style={{ left: `${previewPin.x}%`, top: `${previewPin.y}%` }}
            />
          )}

          {isDropMode && (
            <div className="absolute top-3 left-3 z-20">
              <Badge className="bg-primary text-primary-foreground shadow-md text-xs">
                📌 Click to place defect pin
              </Badge>
            </div>
          )}
        </>
      )}
    </div>
  );
}
