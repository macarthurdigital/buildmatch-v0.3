"use client";

import { useCallback, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { DefectPin } from "./types";

interface DefectPinDropperProps {
	imageUrl: string;
	pins: DefectPin[];
	onPinDrop?: (x: number, y: number) => void;
	onPinClick?: (pin: DefectPin) => void;
	isDropMode?: boolean;
}

const priorityColors: Record<string, string> = {
	low: "bg-blue-500",
	medium: "bg-amber-500",
	high: "bg-orange-500",
	critical: "bg-red-600",
};

const statusRing: Record<string, string> = {
	open: "ring-red-400",
	in_progress: "ring-amber-400",
	resolved: "ring-green-400",
	closed: "ring-gray-400",
};

export default function DefectPinDropper({
	imageUrl,
	pins,
	onPinDrop,
	onPinClick,
	isDropMode = false,
}: DefectPinDropperProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const [previewPin, setPreviewPin] = useState<{ x: number; y: number } | null>(
		null,
	);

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
		[isDropMode, onPinDrop],
	);

	const handleMouseMove = useCallback(
		(e: React.MouseEvent<HTMLDivElement>) => {
			if (!isDropMode || !containerRef.current) return;
			const rect = containerRef.current.getBoundingClientRect();
			const x = ((e.clientX - rect.left) / rect.width) * 100;
			const y = ((e.clientY - rect.top) / rect.height) * 100;
			setPreviewPin({ x, y });
		},
		[isDropMode],
	);

	return (
		<div
			ref={containerRef}
			className={cn(
				"relative select-none overflow-hidden rounded-lg border border-border",
				isDropMode && "cursor-crosshair",
			)}
			onClick={handleClick}
			onMouseMove={handleMouseMove}
			onMouseLeave={() => setPreviewPin(null)}
		>
			<img
				src={imageUrl}
				alt="Plan"
				className="block h-auto w-full"
				draggable={false}
			/>

			{/* Existing pins */}
			{pins.map((pin) => (
				<Tooltip key={pin.id}>
					<TooltipTrigger asChild>
						<button
							className={cn(
								"absolute z-10 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-lg ring-2 transition-transform hover:scale-125",
								priorityColors[pin.priority],
								statusRing[pin.status],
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
						<div className="mt-1 flex gap-1.5">
							<Badge variant="outline" className="px-1 py-0 text-[10px]">
								{pin.priority}
							</Badge>
							<Badge variant="outline" className="px-1 py-0 text-[10px]">
								{pin.status}
							</Badge>
						</div>
					</TooltipContent>
				</Tooltip>
			))}

			{/* Preview pin while in drop mode */}
			{isDropMode && previewPin && (
				<div
					className="pointer-events-none absolute z-20 h-6 w-6 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full bg-primary/60 ring-2 ring-primary"
					style={{ left: `${previewPin.x}%`, top: `${previewPin.y}%` }}
				/>
			)}

			{isDropMode && (
				<div className="absolute top-3 left-3 z-20">
					<Badge className="bg-primary text-primary-foreground text-xs shadow-md">
						📌 Click to place defect pin
					</Badge>
				</div>
			)}
		</div>
	);
}
