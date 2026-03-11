"use client";

import { cn } from "@/lib/utils";

const LOGO_GREEN = "#5da546";

interface LogoProps {
	className?: string;
	/** Width in pixels or Tailwind width class; height scales to preserve viewBox aspect. */
	width?: number;
	/** When true, B and Build are white in light mode and black in dark (e.g. for footer with inverted bg). */
	invert?: boolean;
	/** When true, B and Build are always white (e.g. on dark header). Ignores dark mode. */
	whiteText?: boolean;
}

/**
 * BuildMatch logo. The "B" and "Build" text are black in light mode and white in dark mode.
 * "Match" remains accent green. Use invert for use on inverted backgrounds (e.g. dark footer in light mode).
 */
export function Logo({
	className,
	width = 160,
	invert = false,
	whiteText = false,
}: LogoProps) {
	const height = width * (167 / 321.29);
	const fillClass = whiteText
		? "fill-white"
		: invert
			? "fill-white dark:fill-black"
			: "fill-black dark:fill-white";

	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 321.29 167"
			width={width}
			height={height}
			className={cn("shrink-0", className)}
			aria-label="BuildMatch"
		>
			<g>
				{/* B - black in light, white in dark (or inverted for dark bg in light mode) */}
				<path
					className={fillClass}
					d="m93.13,19.33v11.91l7.27,1.43v14.54h13.19s-.78-11.26,10.91-12.9,15.33,6.92,15.33,6.92c0,0-16.68-.29-16.61,13.97.07,14.26,16.97,11.83,16.97,11.83,0,0-1.64,8.2-14.12,8.13-12.48-.07-12.55-13.26-12.55-13.26h-13.05v15.19l-7.34,1.71v12.33h41.06s15.9-1.85,18.82-16.18c2.92-14.33-10.55-19.25-10.55-19.25l-5.77-1-.07-.71s15.19-2,13.4-18.82c-1.78-16.82-20.96-15.54-20.96-15.54l-35.93-.29Z"
				/>
				<g fill={LOGO_GREEN}>
					<path d="m145.37,91.12h25.29v-31.69s-3.81-9.04-16.36-23.26c0,0-.8,11.07-5.77,15.77v2.73s7.81,2.46,8.5,17.06c.7,14.6-11.66,17.81-11.66,17.81v1.59Z" />
					<path d="m145.37,19.33h25.29l18.36,28.52h.64l18.39-28.52h20.1v71.79h-17.47v-43.99l-18.39,29.51h-5.53l-18.63-29.3s-6.49-9.55-10.48-13.26c-3.99-3.71-12.51-14.4-12.28-14.76Z" />
				</g>
			</g>
			{/* Build (black/white) + Match (green) */}
			<text
				transform="translate(39.65 140.18)"
				style={{
					fontFamily: "Inter, ui-sans-serif, sans-serif",
					fontSize: "44.37px",
					fontWeight: 600,
					letterSpacing: "0em",
				}}
			>
				<tspan className={fillClass} x="0" y="0">
					Build
				</tspan>
				<tspan fill={LOGO_GREEN} x="107.34" y="0">
					Ma
				</tspan>
				<tspan fill={LOGO_GREEN} x="173.74" y="0">
					t
				</tspan>
				<tspan fill={LOGO_GREEN} x="188.97" y="0">
					ch
				</tspan>
			</text>
		</svg>
	);
}

interface LogoIconProps {
	className?: string;
	/** Size in pixels (square icon). */
	size?: number;
	/** When true, B is white in light mode and black in dark (e.g. for footer with inverted bg). */
	invert?: boolean;
}

/**
 * BuildMatch icon (B + M mark from BMBMLogo.svg). The "B" is black in light mode and white in dark mode.
 * "M" remains accent green. Use invert for use on inverted backgrounds.
 */
export function LogoIcon({
	className,
	size = 40,
	invert = false,
}: LogoIconProps) {
	const fillClass = invert
		? "fill-white dark:fill-black"
		: "fill-black dark:fill-white";

	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 120 120"
			width={size}
			height={size}
			className={cn("shrink-0", className)}
			aria-label="BuildMatch"
		>
			{/* B */}
			<path
				className={fillClass}
				d="m9,32.88v8.99l5.49,1.08v10.99h9.96s-.59-8.51,8.24-9.75,11.58,5.22,11.58,5.22c0,0-12.6-.22-12.55,10.56.05,10.77,12.82,8.94,12.82,8.94,0,0-1.24,6.19-10.66,6.14-9.42-.05-9.48-10.02-9.48-10.02h-9.86v11.47l-5.55,1.29v9.32h31.02s12.01-1.4,14.22-12.22c2.21-10.82-7.97-14.54-7.97-14.54l-4.36-.75-.05-.54s11.47-1.51,10.12-14.22c-1.35-12.71-15.83-11.74-15.83-11.74l-27.14-.22Z"
			/>
			{/* M */}
			<g fill={LOGO_GREEN}>
				<path d="m48.46,87.12h19.1v-23.94s-2.88-6.83-12.36-17.57c0,0-.61,8.36-4.36,11.92v2.06s5.9,1.86,6.42,12.88c.53,11.03-8.81,13.45-8.81,13.45v1.2Z" />
				<path d="m48.46,32.88h19.1l13.87,21.54h.48l13.89-21.54h15.19v54.23h-13.19v-33.23l-13.89,22.3h-4.18l-14.08-22.13s-4.9-7.22-7.92-10.02-9.45-10.88-9.28-11.15Z" />
			</g>
		</svg>
	);
}
