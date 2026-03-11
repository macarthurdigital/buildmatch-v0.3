import { Star } from "lucide-react";
import {
	BUILDER_AUTO_CATEGORIES,
	BUILDER_REVIEW_CATEGORIES,
	type ReviewCategory,
	SUBCONTRACTOR_REVIEW_CATEGORIES,
} from "@/lib/types";

interface ReviewCategoryDisplayProps {
	categories: ReviewCategory[];
	reviewerRole: "builder" | "subcontractor";
}

// Valid categories for each role
const VALID_BUILDER_CATEGORIES = [
	"site_readiness",
	"communication",
	"payment_on_time",
];
const VALID_SUBCONTRACTOR_CATEGORIES = [
	"job_quality",
	"cleanliness",
	"reliability_timeliness",
	"communication",
];

export default function ReviewCategoryDisplay({
	categories,
	reviewerRole,
}: ReviewCategoryDisplayProps) {
	const categoryLabels =
		reviewerRole === "builder"
			? SUBCONTRACTOR_REVIEW_CATEGORIES
			: { ...BUILDER_REVIEW_CATEGORIES, ...BUILDER_AUTO_CATEGORIES };

	// Legacy category mapping for backwards compatibility
	const legacyLabels: Record<string, string> = {
		site_readiness_communication: "Site Readiness / Communication",
	};

	// Filter to only valid categories for the reviewer role
	const validCategories =
		reviewerRole === "builder"
			? VALID_SUBCONTRACTOR_CATEGORIES
			: VALID_BUILDER_CATEGORIES;

	const filteredCategories = categories.filter(
		(cat) =>
			validCategories.includes(cat.category) || legacyLabels[cat.category],
	);

	return (
		<div className="grid grid-cols-2 gap-2">
			{filteredCategories.map((cat) => {
				const config = (categoryLabels as any)[cat.category];
				const label =
					config?.label || legacyLabels[cat.category] || cat.category;
				const isAutoCalculated =
					cat.category === "payment_on_time" &&
					reviewerRole === "subcontractor";

				return (
					<div
						key={cat.id}
						className={`flex items-center justify-between rounded-lg px-3 py-2 ${
							isAutoCalculated
								? "border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30"
								: "bg-muted/50"
						}`}
					>
						<span
							className={`text-sm ${isAutoCalculated ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}
						>
							{label}
							{isAutoCalculated && <span className="ml-1 text-xs">(auto)</span>}
						</span>
						<div className="flex items-center gap-1">
							<Star
								className={`h-3.5 w-3.5 ${isAutoCalculated ? "fill-emerald-500 text-emerald-500" : "fill-yellow-400 text-yellow-400"}`}
							/>
							<span className="font-medium text-sm">{cat.rating}</span>
						</div>
					</div>
				);
			})}
		</div>
	);
}
