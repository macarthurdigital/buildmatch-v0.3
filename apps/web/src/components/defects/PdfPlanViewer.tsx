"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
	page?: number;
}

interface PdfPlanViewerProps {
	pdfUrl: string;
	pins: PlanPin[];
	onPinClick?: (pinId: string) => void;
	onPinDrop?: (x: number, y: number, page: number) => void;
	selectedPage?: number;
	onPageChange?: (page: number) => void;
	isDropMode?: boolean;
	className?: string;
}

/** Match Supabase storage private path to resolve to signed URL before fetch */
const SUPABASE_PRIVATE_STORAGE_REGEX = /\/storage\/v1\/object\/(?!public\/)([^/]+)\/(.+)$/;

export function PdfPlanViewer({
	pdfUrl,
	pins,
	onPinClick,
	onPinDrop,
	selectedPage,
	onPageChange,
	isDropMode = false,
	className,
}: PdfPlanViewerProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const renderTaskRef = useRef<{ cancel: () => void } | null>(null);
	const pdfDocRef = useRef<{ getPage: (n: number) => Promise<unknown>; numPages: number } | null>(null);

	const [numPages, setNumPages] = useState(0);
	const [currentPage, setCurrentPage] = useState(selectedPage ?? 1);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	// Sync currentPage from parent
	useEffect(() => {
		if (selectedPage != null && selectedPage !== currentPage && selectedPage >= 1 && selectedPage <= numPages) {
			setCurrentPage(selectedPage);
		}
	}, [selectedPage, numPages]);

	// Load PDF document
	useEffect(() => {
		let cancelled = false;
		pdfDocRef.current = null;
		setNumPages(0);
		setError(null);
		setLoading(true);

		async function load() {
			if (!pdfUrl) return;
			try {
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

				const response = await fetch(fetchUrl);
				if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
				const arrayBuffer = await response.arrayBuffer();
				if (cancelled) return;

				const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
				pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
				if (cancelled) return;

				const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
				const pdf = await loadingTask.promise;
				if (cancelled) return;

				pdfDocRef.current = pdf;
				setNumPages(pdf.numPages);
				setCurrentPage(1);
				onPageChange?.(1);
			} catch (e) {
				if (cancelled) return;
				const msg = e instanceof Error ? e.message : String(e);
				if (msg.includes("cancelled") || msg.includes("Rendering cancelled")) return;
				setError(msg || "Failed to load PDF");
			} finally {
				if (!cancelled) setLoading(false);
			}
		}

		load();

		return () => {
			cancelled = true;
			pdfDocRef.current = null;
		};
	}, [pdfUrl]);

	// Render current page to canvas
	useEffect(() => {
		const doc = pdfDocRef.current;
		if (!doc || !canvasRef.current || numPages === 0) return;

		let cancelled = false;
		setLoading(true);

		doc.getPage(currentPage)
			.then((page: any) => {
				if (cancelled || !canvasRef.current) return;
				const container = containerRef.current;
				const containerWidth = container?.clientWidth ?? 800;
				const viewport = page.getViewport({ scale: 1 });
				const scale = Math.max(containerWidth / viewport.width, 1);
				const scaledViewport = page.getViewport({ scale });
				const canvas = canvasRef.current;
				if (!canvas) return;
				const ctx = canvas.getContext("2d");
				if (!ctx) return;
				canvas.width = scaledViewport.width;
				canvas.height = scaledViewport.height;
				const task = page.render({ canvasContext: ctx, viewport: scaledViewport, canvas });
				renderTaskRef.current = task;
				return task.promise;
			})
			.then(() => {
				if (!cancelled) setLoading(false);
			})
			.catch((err: unknown) => {
				if (!cancelled) {
					console.error("PDF page render error:", err);
					setLoading(false);
				}
			});

		return () => {
			cancelled = true;
			if (renderTaskRef.current) {
				renderTaskRef.current.cancel();
				renderTaskRef.current = null;
			}
		};
	}, [currentPage, numPages]);

	const goTo = useCallback(
		(page: number) => {
			const p = Math.max(1, Math.min(numPages, page));
			setCurrentPage(p);
			onPageChange?.(p);
		},
		[numPages, onPageChange],
	);

	const handleContainerClick = useCallback(
		(e: React.MouseEvent<HTMLDivElement>) => {
			if (!isDropMode || !onPinDrop || e.target !== canvasRef.current || !containerRef.current) return;
			const rect = containerRef.current.getBoundingClientRect();
			const x = (e.clientX - rect.left) / rect.width;
			const y = (e.clientY - rect.top) / rect.height;
			onPinDrop(Math.round(x * 10000) / 100, Math.round(y * 10000) / 100, currentPage);
		},
		[isDropMode, onPinDrop, currentPage],
	);

	// Touch handler for pin drop
	useEffect(() => {
		if (!isDropMode || !onPinDrop) return;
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
			onPinDrop(Math.round(x * 100) / 100, Math.round(y * 100) / 100, currentPage);
			e.preventDefault();
		};
		el.addEventListener("touchend", handleTouchEnd, { passive: false });
		return () => el.removeEventListener("touchend", handleTouchEnd);
	}, [isDropMode, onPinDrop, currentPage]);

	const pinsOnPage = pins.filter((p) => (p.page ?? 1) === currentPage);

	if (error) {
		return (
			<div className={cn("min-h-[200px]", className)}>
				<p className="text-destructive text-sm">{error}</p>
			</div>
		);
	}

	return (
		<div className={cn("space-y-2", className)}>
			{numPages > 1 && (
				<div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
					<Button
						variant="ghost"
						size="sm"
						onClick={() => goTo(currentPage - 1)}
						disabled={currentPage <= 1}
					>
						<ChevronLeft className="h-4 w-4" />
					</Button>
					<div className="flex flex-wrap items-center justify-center gap-2">
						<span className="text-sm font-medium">
							Page {currentPage} of {numPages}
						</span>
						<div className="flex flex-wrap gap-1">
							{Array.from({ length: numPages }, (_, i) => i + 1).map((p) => {
								const hasPins = pins.some((pin) => (pin.page ?? 1) === p);
								return (
									<button
										key={p}
										type="button"
										onClick={() => goTo(p)}
										className={cn(
											"relative h-7 w-7 rounded text-xs font-medium transition-colors",
											p === currentPage
												? "bg-primary text-primary-foreground"
												: "border border-border bg-background text-foreground hover:bg-accent",
										)}
									>
										{p}
										{hasPins && (
											<span className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-destructive" />
										)}
									</button>
								);
							})}
						</div>
					</div>
					<Button
						variant="ghost"
						size="sm"
						onClick={() => goTo(currentPage + 1)}
						disabled={currentPage >= numPages}
					>
						<ChevronRight className="h-4 w-4" />
					</Button>
				</div>
			)}

			<div
				ref={containerRef}
				className={cn(
					"relative overflow-hidden rounded-lg border border-border select-none bg-white",
					isDropMode && "cursor-crosshair",
				)}
				onClick={onPinDrop ? handleContainerClick : undefined}
			>
				{loading && (
					<div className="absolute inset-0 z-30 flex min-h-[200px] items-center justify-center bg-background/70">
						<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
					</div>
				)}
				<canvas
					ref={canvasRef}
					className="block h-auto w-full"
					style={{ minHeight: loading ? 200 : undefined, visibility: loading ? "hidden" : "visible" }}
				/>
				<div className="absolute inset-0 pointer-events-none *:pointer-events-auto">
					{pinsOnPage.map((pin) => (
						<button
							key={pin.id}
							type="button"
							className="absolute flex h-6 w-6 -ml-3 -mt-3 items-center justify-center cursor-pointer text-destructive transition-transform hover:scale-110 drop-shadow-lg sm:h-10 sm:w-10 sm:-ml-5 sm:-mt-5"
							style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
							onClick={(e) => {
								e.stopPropagation();
								onPinClick?.(pin.id);
							}}
							aria-label={`Defect pin ${pin.id}`}
						>
							<MapPin className="h-6 w-6 sm:h-10 sm:w-10" />
						</button>
					))}
				</div>
				{isDropMode && (
					<div className="absolute left-3 top-3 z-20">
						<Badge className="bg-primary text-primary-foreground shadow-md text-xs">
							Click to place pin — Page {currentPage}
						</Badge>
					</div>
				)}
			</div>
		</div>
	);
}
