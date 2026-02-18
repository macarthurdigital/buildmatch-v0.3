"use client";

import { Calendar, FileText, Image } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { ProjectDocument } from "@/lib/projectTypes";

const typeConfig = {
	plan: { label: "Plans", icon: FileText },
	schedule: { label: "Schedules", icon: Calendar },
	photo: { label: "Photos", icon: Image },
} as const;

interface ProjectDocumentPickerProps {
	plans: ProjectDocument[];
	schedules: ProjectDocument[];
	photos: ProjectDocument[];
	selectedDocIds: Set<string>;
	onToggle: (docId: string) => void;
}

export default function ProjectDocumentPicker({
	plans,
	schedules,
	photos,
	selectedDocIds,
	onToggle,
}: ProjectDocumentPickerProps) {
	const groups: { type: "plan" | "schedule" | "photo"; docs: ProjectDocument[] }[] = [
		{ type: "plan", docs: plans },
		{ type: "schedule", docs: schedules },
		{ type: "photo", docs: photos },
	];

	return (
		<div className="space-y-4 rounded-lg border p-4">
			<Label className="text-base font-medium">Attach project documents to this job</Label>
			<p className="text-muted-foreground text-sm">
				Select plans, schedules, or photos to share with bidders on this job.
			</p>
			<div className="space-y-4">
				{groups.map(({ type, docs }) => {
					if (docs.length === 0) return null;
					const config = typeConfig[type];
					const Icon = config.icon;
					return (
						<div key={type} className="space-y-2">
							<div className="flex items-center gap-2 font-medium text-sm">
								<Icon className="h-4 w-4 text-muted-foreground" />
								{config.label}
							</div>
							<ul className="space-y-2 pl-6">
								{docs.map((doc) => (
									<li key={doc.id} className="flex items-center gap-3">
										<Checkbox
											id={`doc-${doc.id}`}
											checked={selectedDocIds.has(doc.id)}
											onCheckedChange={() => onToggle(doc.id)}
										/>
										<Label
											htmlFor={`doc-${doc.id}`}
											className="cursor-pointer font-normal text-sm"
										>
											{doc.name}
										</Label>
									</li>
								))}
							</ul>
						</div>
					);
				})}
			</div>
		</div>
	);
}
