"use client";

import { format } from "date-fns";
import { ExternalLink, FileCheck, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

interface ContractDoc {
	id: string;
	document_name: string;
	document_url: string;
	assigned_at: string;
}

interface ContractsSectionProps {
	jobId: string;
}

export default function ContractsSection({ jobId }: ContractsSectionProps) {
	const [contracts, setContracts] = useState<ContractDoc[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		fetchContracts();
	}, [jobId]);

	const fetchContracts = async () => {
		try {
			const { data, error } = await supabase
				.from("job_document_assignments")
				.select("id, document_name, document_url, assigned_at")
				.eq("job_id", jobId)
				.eq("document_type", "contract")
				.order("assigned_at", { ascending: false });

			if (error) throw error;
			setContracts(data || []);
		} catch (error) {
			logger.error("Error fetching contracts:", error);
		} finally {
			setLoading(false);
		}
	};

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
			</div>
		);
	}

	return (
		<div className="space-y-6">
			<div>
				<h3 className="font-semibold text-lg">Contracts</h3>
				<p className="text-muted-foreground text-sm">
					Executed contracts and addendums for this job
				</p>
			</div>

			{contracts.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<FileCheck className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<h3 className="mb-2 font-medium text-lg">No Contracts</h3>
						<p className="text-muted-foreground">
							Contracts will appear here once a bid is accepted and the
							agreement is executed.
						</p>
					</CardContent>
				</Card>
			) : (
				<div className="space-y-2">
					{contracts.map((doc) => (
						<Card key={doc.id}>
							<CardContent className="p-4">
								<div className="flex items-center justify-between gap-3">
									<div className="flex min-w-0 items-center gap-3">
										<FileCheck className="h-5 w-5 shrink-0 text-teal-600 dark:text-teal-400" />
										<div className="min-w-0">
											<p className="truncate font-medium text-sm">
												{doc.document_name}
											</p>
											<p className="text-muted-foreground text-xs">
												Executed{" "}
												{format(new Date(doc.assigned_at), "MMM d, yyyy")}
											</p>
										</div>
									</div>
									<div className="flex items-center gap-2">
										<Badge variant="secondary" className="text-xs">
											Non-deletable
										</Badge>
										<Button
											variant="ghost"
											size="icon"
											className="h-8 w-8"
											asChild
										>
											<a
												href={doc.document_url}
												target="_blank"
												rel="noopener noreferrer"
											>
												<ExternalLink className="h-4 w-4" />
											</a>
										</Button>
									</div>
								</div>
							</CardContent>
						</Card>
					))}
				</div>
			)}
		</div>
	);
}
