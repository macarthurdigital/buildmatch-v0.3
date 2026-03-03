import { useEffect, useRef, useState, useCallback } from 'react';
import { Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
// pdfjs-dist v3.x ships a classic UMD worker (.js) — works with new Worker(url) in all browsers.
// v4.x only ships .mjs (ES module) workers which silently fail when loaded as classic workers.
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url';

interface DefectPin {
  id: string;
  pin_x: number;
  pin_y: number;
  title: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  page?: number;
}

interface PdfPlanViewerProps {
  pdfUrl: string;
  pins: DefectPin[];
  onPinDrop?: (x: number, y: number, page: number) => void;
  onPinClick?: (pin: DefectPin) => void;
  isDropMode?: boolean;
  selectedPage?: number;
  onPageChange?: (page: number) => void;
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

const LOAD_TIMEOUT_MS = 20_000;

export default function PdfPlanViewer({
  pdfUrl,
  pins,
  onPinDrop,
  onPinClick,
  isDropMode = false,
  selectedPage,
  onPageChange,
}: PdfPlanViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(selectedPage || 1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewPin, setPreviewPin] = useState<{ x: number; y: number } | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfDocRef = useRef<any>(null);

  useEffect(() => {
    if (selectedPage && selectedPage !== currentPage) setCurrentPage(selectedPage);
  }, [selectedPage]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load PDF
  useEffect(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    setLoading(true);
    setError(null);
    pdfDocRef.current = null;
    setNumPages(0);

    const load = async () => {
      try {
        // Resolve signed URL for private bucket paths
        let fetchUrl = pdfUrl;
        const privateUrlParts = pdfUrl.match(/\/storage\/v1\/object\/(?!public\/)([^/]+)\/(.+)$/);
        if (privateUrlParts) {
          const [, bucket, path] = privateUrlParts;
          const { data } = await supabase.storage.from(bucket).createSignedUrl(decodeURIComponent(path), 3600);
          if (data?.signedUrl) fetchUrl = data.signedUrl;
        }
        if (cancelled) return;

        // Fetch PDF as ArrayBuffer in main thread to avoid any CORS issues in the worker
        const response = await fetch(fetchUrl);
        if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        const arrayBuffer = await response.arrayBuffer();
        if (cancelled) return;

        const pdfjsLib = await import('pdfjs-dist');
        if (cancelled) return;

        // v3.x classic .js worker — loaded same-origin via Vite ?url
        pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

        const docPromise = pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        const timeoutPromise = new Promise<never>((_, reject) => {
          timeoutId = setTimeout(
            () => reject(new Error('PDF took too long to load — please try refreshing.')),
            LOAD_TIMEOUT_MS,
          );
        });

        const doc = await Promise.race([docPromise, timeoutPromise]);
        if (timeoutId) clearTimeout(timeoutId);
        if (cancelled) return;

        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setCurrentPage(1);
        onPageChange?.(1);
      } catch (err: unknown) {
        if (timeoutId) clearTimeout(timeoutId);
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error('PDF load error:', err, 'URL:', pdfUrl);
          setError(`Failed to load PDF: ${msg}`);
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [pdfUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  // Render current page onto canvas
  useEffect(() => {
    const doc = pdfDocRef.current;
    if (!doc || !canvasRef.current || numPages === 0) return;

    let cancelled = false;
    setLoading(true);

    doc.getPage(currentPage).then((page: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      if (cancelled || !canvasRef.current) return;
      const container = containerRef.current;
      const containerWidth = container?.clientWidth || 800;
      const viewport = page.getViewport({ scale: 1 });
      const scale = Math.max(containerWidth / viewport.width, 1);
      const scaledViewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d')!;
      canvas.width = scaledViewport.width;
      canvas.height = scaledViewport.height;
      return page.render({ canvasContext: ctx, viewport: scaledViewport }).promise;
    }).then(() => {
      if (!cancelled) setLoading(false);
    }).catch((err: unknown) => {
      if (!cancelled) {
        console.error('PDF page render error:', err);
        setLoading(false);
      }
    });

    return () => { cancelled = true; };
  }, [currentPage, numPages]);

  const goTo = useCallback((page: number) => {
    const p = Math.max(1, Math.min(numPages, page));
    setCurrentPage(p);
    onPageChange?.(p);
  }, [numPages, onPageChange]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDropMode || !onPinDrop || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    onPinDrop(Math.round(x * 100) / 100, Math.round(y * 100) / 100, currentPage);
    setPreviewPin(null);
  }, [isDropMode, onPinDrop, currentPage]);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDropMode || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setPreviewPin({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  }, [isDropMode]);

  const pinsOnPage = pins.filter((p) => (p.page ?? 1) === currentPage);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 h-48 border border-border rounded-lg bg-muted/30 p-4">
        <p className="text-sm text-muted-foreground text-center">{error}</p>
        <Button variant="outline" size="sm" onClick={() => { setError(null); setLoading(true); }}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {numPages > 1 && (
        <div className="flex items-center justify-between bg-muted/40 rounded-lg px-3 py-2">
          <Button variant="ghost" size="sm" onClick={() => goTo(currentPage - 1)} disabled={currentPage <= 1}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2 flex-wrap justify-center">
            <span className="text-sm font-medium">Page {currentPage} of {numPages}</span>
            <div className="flex gap-1 flex-wrap">
              {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => {
                const hasPins = pins.some((pin) => (pin.page ?? 1) === p);
                return (
                  <button key={p} onClick={() => goTo(p)} className={cn(
                    'w-7 h-7 rounded text-xs font-medium transition-colors relative',
                    p === currentPage ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-accent text-foreground border border-border'
                  )}>
                    {p}
                    {hasPins && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-destructive" />}
                  </button>
                );
              })}
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => goTo(currentPage + 1)} disabled={currentPage >= numPages}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      <div
        ref={containerRef}
        className={cn('relative rounded-lg border border-border overflow-hidden select-none bg-white', isDropMode && 'cursor-crosshair')}
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setPreviewPin(null)}
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70 z-30 min-h-[200px]">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        )}
        <canvas ref={canvasRef} className="w-full h-auto block" style={{ minHeight: loading ? 200 : undefined }} />

        {pinsOnPage.map((pin) => (
          <Tooltip key={pin.id}>
            <TooltipTrigger asChild>
              <button
                className={cn('absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 shadow-lg transition-transform hover:scale-125 z-10', priorityColors[pin.priority], statusRing[pin.status])}
                style={{ left: `${pin.pin_x}%`, top: `${pin.pin_y}%` }}
                onClick={(e) => { e.stopPropagation(); onPinClick?.(pin); }}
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

        {isDropMode && previewPin && (
          <div className="absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/60 ring-2 ring-primary animate-pulse pointer-events-none z-20"
            style={{ left: `${previewPin.x}%`, top: `${previewPin.y}%` }} />
        )}
        {isDropMode && (
          <div className="absolute top-3 left-3 z-20">
            <Badge className="bg-primary text-primary-foreground shadow-md text-xs">📌 Click to place pin — Page {currentPage}</Badge>
          </div>
        )}
      </div>
    </div>
  );
}
