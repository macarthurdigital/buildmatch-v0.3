"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

interface SubcontractorProfileLinkProps {
	profileId: string;
	displayName: string;
	companyName?: string | null;
	className?: string;
	children?: React.ReactNode;
}

/**
 * Renders a link to the subcontractor profile page (builder context).
 * Use wherever a subcontractor name is shown in the builder section of the app.
 */
export function SubcontractorProfileLink({
	profileId,
	displayName,
	companyName,
	className,
	children,
}: SubcontractorProfileLinkProps) {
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
			href={`/builder/subcontractor/${profileId}` as any}
			className={cn(
				"text-foreground transition-colors hover:text-primary hover:underline",
				className,
			)}
		>
			{content}
		</Link>
	);
}
