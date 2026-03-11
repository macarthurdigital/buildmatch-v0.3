import Link from "next/link";
import { cn } from "@/lib/utils";

interface BuilderProfileLinkProps {
	profileId: string;
	displayName: string;
	companyName?: string | null;
	className?: string;
}

export function BuilderProfileLink({
	profileId,
	displayName,
	companyName,
	className,
}: BuilderProfileLinkProps) {
	return (
		<Link
			href={`/subcontractor/builder/${profileId}`}
			className={cn("hover:underline", className)}
		>
			{displayName}
			{companyName && (
				<span className="text-muted-foreground"> · {companyName}</span>
			)}
		</Link>
	);
}
