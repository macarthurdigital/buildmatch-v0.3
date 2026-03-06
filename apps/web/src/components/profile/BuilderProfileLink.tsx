"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

interface BuilderProfileLinkProps {
	profileId: string;
	displayName: string;
	companyName?: string | null;
	className?: string;
	children?: React.ReactNode;
}

/**
 * Renders a link to the builder profile page (subcontractor context).
 * Use wherever a builder name is shown in the subcontractor section of the app.
 */
export function BuilderProfileLink({
	profileId,
	displayName,
	companyName,
	className,
	children,
}: BuilderProfileLinkProps) {
	const content = children ?? (
		<>
			<span className="font-medium">{displayName}</span>
			{companyName && (
				<span className="text-muted-foreground text-sm"> · {companyName}</span>
			)}
		</>
	);

	return (
		<Link
			href={`/subcontractor/builder/${profileId}` as any}
			className={cn(
				"text-foreground transition-colors hover:text-primary hover:underline",
				className,
			)}
		>
			{content}
		</Link>
	);
}
