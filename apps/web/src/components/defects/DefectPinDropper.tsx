import { useState, useRef, useCallback, useEffect } from 'react';
import { MapPin } from 'lucide-react';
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
  page?: number;
}

interface DefectPinDropperProps {
  imageUrl: string;
  pins: DefectPin[];
  onPinDrop?: (x: number, y: number, page?: number) => void;
  onPinClick?: (pin: DefectPin) => void;
  isDropMode?: boolean;
  selectedPage?: number;
  onPageChange?: (page: number) => void;
}

export default function DefectPinDropper({
  imageUrl,
  pins,
  onPinDrop,
  onPinClick,
  isDropMode = false,
  selectedPage,
  onPageChange,
}: DefectPinDropperProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [previewPin, setPreviewPin] = useState<{ x: number; y: number } | null>(null);
  const isImage = !imageUrl.toLowerCase().endsWith('.pdf');

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isDropMode || !onPinDrop) return;
      const rect = imgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      onPinDrop(Math.round(x * 100) / 100, Math.round(y * 100) / 100, 1);
      setPreviewPin(null);
    },
    [isDropMode, onPinDrop]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isDropMode || !imgRef.current) return;
      const rect = imgRef.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setPreviewPin({ x, y });
    },
    [isDropMode]
  );

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (!isDropMode || !imgRef.current || e.touches.length === 0) return;
      const touch = e.touches[0];
      const rect = imgRef.current.getBoundingClientRect();
      const x = ((touch.clientX - rect.left) / rect.width) * 100;
      const y = ((touch.clientY - rect.top) / rect.height) * 100;
      setPreviewPin({ x, y });
    },
    [isDropMode]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (!isDropMode || !imgRef.current || e.touches.length === 0) return;
      const touch = e.touches[0];
      const rect = imgRef.current.getBoundingClientRect();
      const x = ((touch.clientX - rect.left) / rect.width) * 100;
      const y = ((touch.clientY - rect.top) / rect.height) * 100;
      setPreviewPin({ x, y });
    },
    [isDropMode]
  );

  // Touch end with passive: false so preventDefault works (avoids synthetic click + wrong coords on mobile)
  useEffect(() => {
    if (!isImage || !isDropMode || !onPinDrop) return;
    const el = containerRef.current;
    if (!el) return;
    const handleTouchEnd = (e: TouchEvent) => {
      if (!imgRef.current || e.changedTouches.length === 0) return;
      const touch = e.changedTouches[0];
      const rect = imgRef.current.getBoundingClientRect();
      if (
        touch.clientX < rect.left ||
        touch.clientX > rect.right ||
        touch.clientY < rect.top ||
        touch.clientY > rect.bottom
      )
        return;
      const x = Math.round(((touch.clientX - rect.left) / rect.width) * 10000) / 100;
      const y = Math.round(((touch.clientY - rect.top) / rect.height) * 10000) / 100;
      onPinDrop(x, y, 1);
      setPreviewPin(null);
      e.preventDefault();
    };
    el.addEventListener('touchend', handleTouchEnd, { passive: false });
    return () => el.removeEventListener('touchend', handleTouchEnd);
  }, [isImage, isDropMode, onPinDrop]);

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative overflow-hidden rounded-lg border border-border select-none min-h-[480px]',
        isDropMode && 'cursor-crosshair'
      )}
      onClick={isImage ? handleClick : undefined}
      onMouseMove={isImage ? handleMouseMove : undefined}
      onMouseLeave={isImage ? () => setPreviewPin(null) : undefined}
      onTouchStart={isImage ? handleTouchStart : undefined}
      onTouchMove={isImage ? handleTouchMove : undefined}
    >
      {imageUrl.toLowerCase().endsWith('.pdf') ? (
        <PdfPlanViewer
          pdfUrl={imageUrl}
          pins={pins.map((p) => ({ id: p.id, x: p.pin_x, y: p.pin_y, page: p.page ?? 1 }))}
          onPinClick={(id) => {
            const pin = pins.find((p) => p.id === id);
            if (pin) onPinClick?.(pin);
          }}
          onPinDrop={
            isDropMode && onPinDrop
              ? (x, y, page) => onPinDrop(x, y, page)
              : undefined
          }
          selectedPage={selectedPage}
          onPageChange={onPageChange}
          isDropMode={isDropMode}
          className="min-h-[480px] w-full"
        />
      ) : (
        <>
          <img
            ref={imgRef}
            src={imageUrl}
            alt="Plan"
            className="w-full h-auto block min-h-[320px] object-contain"
            draggable={false}
          />

          {/* Existing pins - MapPin style aligned with PdfPlanViewer */}
          {pins.map((pin) => (
            <Tooltip key={pin.id}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="absolute w-6 h-6 -ml-3 -mt-3 sm:w-10 sm:h-10 sm:-ml-5 sm:-mt-5 flex items-center justify-center cursor-pointer text-destructive hover:scale-110 transition-transform drop-shadow-lg z-10"
                  style={{ left: `${pin.pin_x}%`, top: `${pin.pin_y}%` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPinClick?.(pin);
                  }}
                  aria-label={pin.title}
                >
                  <MapPin className="h-6 w-6 sm:h-10 sm:w-10" />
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

          {/* Preview pin while in drop mode - MapPin style */}
          {isDropMode && previewPin && (
            <div
              className="absolute w-6 h-6 -ml-3 -mt-3 sm:w-10 sm:h-10 sm:-ml-5 sm:-mt-5 flex items-center justify-center pointer-events-none z-20 text-primary/70 animate-pulse drop-shadow-lg"
              style={{ left: `${previewPin.x}%`, top: `${previewPin.y}%` }}
            >
              <MapPin className="h-6 w-6 sm:h-10 sm:w-10" />
            </div>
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
