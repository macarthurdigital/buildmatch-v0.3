"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";

export interface PlanPin {
	id: string;
	x: number;
	y: number;
}

interface PdfPlanViewerProps {
	pdfUrl: string;
	pins: PlanPin[];
	onPinClick?: (pinId: string) => void;
	onPinDrop?: (x: number, y: number) => void;
	className?: string;
}

export function PdfPlanViewer({
	pdfUrl,
	pins,
	onPinClick,
	onPinDrop,
	className,
}: PdfPlanViewerProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const renderTaskRef = useRef<{ cancel: () => void } | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;

		async function render() {
			if (!canvasRef.current || !pdfUrl) return;
			setError(null);
			setLoading(true);

			// Cancel any previous in-flight render on this canvas
			if (renderTaskRef.current) {
				renderTaskRef.current.cancel();
				renderTaskRef.current = null;
			}

			try {
				const pdfjsModule = await import("pdfjs-dist");
				const pdfjsLib = pdfjsModule.default ?? pdfjsModule;
				// Use CDN so we don't ship the large worker in public/ or deployment
				pdfjsLib.GlobalWorkerOptions.workerSrc =
					"https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.624/build/pdf.worker.min.mjs";
				if (cancelled) return;

				const loadingTask = pdfjsLib.getDocument(pdfUrl);
				const pdf = await loadingTask.promise;
				if (cancelled) return;

				const page = await pdf.getPage(1);
				if (cancelled) return;

				const viewport = page.getViewport({ scale: 1.5 });
				const canvas = canvasRef.current;
				if (!canvas) return;
				const ctx = canvas.getContext("2d");
				if (!ctx) {
					setError("Canvas not supported");
					return;
				}
				canvas.width = viewport.width;
				canvas.height = viewport.height;

				const task = page.render({ canvasContext: ctx, viewport, canvas });
				renderTaskRef.current = task;
				await task.promise;
				renderTaskRef.current = null;
			} catch (e) {
				if (cancelled) return;
				const msg = e instanceof Error ? e.message : String(e);
				if (msg.includes("cancelled") || msg.includes("Rendering cancelled")) return;
				setError(msg || "Failed to load PDF");
			} finally {
				if (!cancelled) setLoading(false);
			}
		}

		render();

		return () => {
			cancelled = true;
			if (renderTaskRef.current) {
				renderTaskRef.current.cancel();
				renderTaskRef.current = null;
			}
		};
	}, [pdfUrl]);

	const handleContainerClick = useCallback(
		(e: React.MouseEvent<HTMLDivElement>) => {
			if (!onPinDrop || e.target !== canvasRef.current) return;
			const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
			const x = ((e.clientX - rect.left) / rect.width) * 100;
			const y = ((e.clientY - rect.top) / rect.height) * 100;
			onPinDrop(x, y);
		},
		[onPinDrop],
	);

	if (error) {
		return (
			<div className={className} style={{ minHeight: 200 }}>
				<p className="text-destructive text-sm">{error}</p>
			</div>
		);
	}

	return (
		<div
			ref={containerRef}
			className={`relative w-full min-w-0 ${className ?? ""}`}
			onClick={onPinDrop ? handleContainerClick : undefined}
			style={{ cursor: onPinDrop ? "crosshair" : undefined }}
		>
			{loading && (
				<div className="absolute inset-0 flex items-center justify-center bg-muted/50 text-muted-foreground text-sm min-h-[200px]">
					Loading PDF…
				</div>
			)}
			<div className="relative w-full">
				<canvas
					ref={canvasRef}
					className="block w-full h-auto"
					style={{ visibility: loading ? "hidden" : "visible", minHeight: loading ? 200 : undefined }}
				/>
				<div className="absolute inset-0 pointer-events-none *:pointer-events-auto">
					{pins.map((pin) => (
						<button
							key={pin.id}
							type="button"
							className="absolute w-10 h-10 -ml-5 -mt-5 flex items-center justify-center cursor-pointer text-destructive hover:scale-110 transition-transform"
							style={{
								left: `${pin.x}%`,
								top: `${pin.y}%`,
							}}
							onClick={(e) => {
								e.stopPropagation();
								onPinClick?.(pin.id);
							}}
							aria-label={`Defect pin ${pin.id}`}
						>
							<MapPin className="h-10 w-10 drop-shadow-lg" />
						</button>
					))}
				</div>
			</div>
		</div>
	);
}
