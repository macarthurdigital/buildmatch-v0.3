import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
	title: string;
	description?: ReactNode;
	actions?: ReactNode;
	className?: string;
}

export default function PageHeader({
	title,
	description,
	actions,
	className,
}: PageHeaderProps) {
	return (
		<div
			className={cn(
				"flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between",
				className,
			)}
		>
		<div>
			<h1 className="text-foreground font-bold text-xl sm:text-2xl">{title}</h1>
			{description && (
				<div className="text-muted-foreground mt-1">{description}</div>
			)}
		</div>
		{actions && <div className="w-full shrink-0 sm:w-auto">{actions}</div>}
		</div>
	);
}
