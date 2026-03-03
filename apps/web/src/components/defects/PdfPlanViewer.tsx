"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

// Polyfill Promise.withResolvers for older browsers (Safari < 17.4, etc.)
if (typeof Promise !== "undefined" && !Promise.withResolvers) {
	(Promise as any).withResolvers = function <T>() {
		let resolve!: (value: T | PromiseLike<T>) => void;
		let reject!: (reason?: any) => void;
		const promise = new Promise<T>((res, rej) => {
			resolve = res;
			reject = rej;
		});
		return { promise, resolve, reject };
	};
}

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

/** Match Supabase storage private path to resolve to signed URL before fetch */
const SUPABASE_PRIVATE_STORAGE_REGEX = /\/storage\/v1\/object\/(?!public\/)([^/]+)\/(.+)$/;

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

			if (renderTaskRef.current) {
				renderTaskRef.current.cancel();
				renderTaskRef.current = null;
			}

			try {
				// Resolve signed URL for private bucket paths (avoids CORS in worker)
				let fetchUrl = pdfUrl;
				const privateMatch = pdfUrl.match(SUPABASE_PRIVATE_STORAGE_REGEX);
				if (privateMatch) {
					const [, bucket, path] = privateMatch;
					const { data } = await supabase.storage
						.from(bucket)
						.createSignedUrl(decodeURIComponent(path), 3600);
					if (data?.signedUrl) fetchUrl = data.signedUrl;
				}
				if (cancelled) return;

				// Fetch PDF in main thread to avoid worker CORS; then pass bytes to PDF.js (Safari-friendly)
				const response = await fetch(fetchUrl);
				if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
				const arrayBuffer = await response.arrayBuffer();
				if (cancelled) return;

				// Use legacy build for broader browser support (includes Promise.withResolvers polyfill)
				const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
				// Same-origin legacy worker (from public/) for Safari compatibility
				pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
				if (cancelled) return;

				const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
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

	// Touch handler with passive: false so preventDefault works (avoids synthetic click + wrong coords on mobile)
	useEffect(() => {
		if (!onPinDrop) return;
		const el = containerRef.current;
		if (!el) return;
		const handleTouchEnd = (e: TouchEvent) => {
			if (!canvasRef.current || e.changedTouches.length === 0) return;
			const touch = e.changedTouches[0];
			const rect = canvasRef.current.getBoundingClientRect();
			if (
				touch.clientX < rect.left ||
				touch.clientX > rect.right ||
				touch.clientY < rect.top ||
				touch.clientY > rect.bottom
			)
				return;
			const x = ((touch.clientX - rect.left) / rect.width) * 100;
			const y = ((touch.clientY - rect.top) / rect.height) * 100;
			onPinDrop(x, y);
			e.preventDefault();
		};
		el.addEventListener("touchend", handleTouchEnd, { passive: false });
		return () => el.removeEventListener("touchend", handleTouchEnd);
	}, [onPinDrop]);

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
							className="absolute w-6 h-6 -ml-3 -mt-3 sm:w-10 sm:h-10 sm:-ml-5 sm:-mt-5 flex items-center justify-center cursor-pointer text-destructive hover:scale-110 transition-transform"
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
							<MapPin className="h-6 w-6 sm:h-10 sm:w-10 drop-shadow-lg" />
						</button>
					))}
				</div>
			</div>
		</div>
	);
}
