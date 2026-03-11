"use client";

import { Calendar, FileText, FolderOpen, Image } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import type { ProjectDocument } from "@/lib/projectTypes";

interface ProjectDocumentPickerProps {
	plans: ProjectDocument[];
	schedules: ProjectDocument[];
	photos: ProjectDocument[];
	selectedDocIds: Set<string>;
	onToggle: (docId: string) => void;
}

const typeIcons: Record<string, typeof FileText> = {
	plan: FileText,
	schedule: Calendar,
	photo: Image,
};

const typeLabels: Record<string, string> = {
	plan: "Plan",
	schedule: "Schedule",
	photo: "Photo",
};

export default function ProjectDocumentPicker({
	plans,
	schedules,
	photos,
	selectedDocIds,
	onToggle,
}: ProjectDocumentPickerProps) {
	const allDocs = [
		...plans.map((d) => ({ ...d, type: "plan" as const })),
		...schedules.map((d) => ({ ...d, type: "schedule" as const })),
		...photos.map((d) => ({ ...d, type: "photo" as const })),
	];

	if (allDocs.length === 0) return null;

	return (
		<Card>
			<CardHeader className="pb-3">
				<CardTitle className="flex items-center gap-2 text-base">
					<FolderOpen className="h-4 w-4" />
					Attach Project Documents
				</CardTitle>
				<CardDescription className="text-xs">
					Select documents from this project to make available in the job
				</CardDescription>
			</CardHeader>
			<CardContent>
				<div className="max-h-48 space-y-1.5 overflow-y-auto">
					{allDocs.map((doc) => {
						const Icon = typeIcons[doc.type] || FileText;
						return (
							<label
								key={doc.id}
								className="flex cursor-pointer items-center gap-3 rounded-lg border p-2 transition-colors hover:bg-muted/50"
							>
								<Checkbox
									checked={selectedDocIds.has(doc.id)}
									onCheckedChange={() => onToggle(doc.id)}
								/>
								<Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
								<span className="flex-1 truncate text-sm">{doc.name}</span>
								<Badge variant="outline" className="shrink-0 text-xs">
									{typeLabels[doc.type]}
								</Badge>
							</label>
						);
					})}
				</div>
				{selectedDocIds.size > 0 && (
					<p className="mt-2 text-muted-foreground text-xs">
						{selectedDocIds.size} document{selectedDocIds.size !== 1 ? "s" : ""}{" "}
						will be attached to this job
					</p>
				)}
			</CardContent>
		</Card>
	);
}
