"use client";

import { Briefcase } from "lucide-react";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import JobDepository from "@/components/jobs/JobDepository";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import type { AcceptedJobForDocuments } from "@/hooks/useAcceptedJobsForDocuments";

export interface SubcontractorDocumentsAccordionProps {
	jobs: AcceptedJobForDocuments[];
}

export function SubcontractorDocumentsAccordion({
	jobs,
}: SubcontractorDocumentsAccordionProps) {
	return (
		<Accordion type="single" collapsible className="min-w-0 w-full">
			{jobs.map((job) => (
				<AccordionItem key={job.id} value={job.id}>
					<AccordionTrigger className="min-h-[44px] py-4 hover:no-underline">
						<div className="flex min-w-0 flex-1 items-center gap-3 text-left">
							<Briefcase className="h-5 w-5 shrink-0 text-primary" />
							<div className="min-w-0 flex-1">
								<h3 className="truncate font-semibold">{job.title}</h3>
								<div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-muted-foreground text-xs">
									<span className="truncate">
										{TRADE_TYPE_LABELS[job.trade_type as keyof typeof TRADE_TYPE_LABELS] ??
											job.trade_type}
									</span>
									<span className="shrink-0">•</span>
									<span className="truncate">
										{job.company_name || job.builder_name}
									</span>
								</div>
							</div>
						</div>
					</AccordionTrigger>
					<AccordionContent className="min-w-0 overflow-hidden pb-4">
						<div className="min-w-0 overflow-hidden">
							<JobDepository jobId={job.id} ownerType="subcontractor" />
						</div>
					</AccordionContent>
				</AccordionItem>
			))}
		</Accordion>
	);
}
