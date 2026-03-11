"use client";
import { format } from "date-fns";
import { Calendar, FileText, MapPin, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

interface Tender {
	id: string;
	title: string;
	description: string | null;
	trade_types: TradeType[];
	is_multi_trade: boolean;
	status: string;
	deadline: string | null;
	created_at: string;
	project_id: string | null;
	project?: { name: string } | null;
	response_count?: number;
}

export default function BuilderTendersPage() {
	const { profile } = useAuth();
	const [tenders, setTenders] = useState<Tender[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (profile) fetchTenders();
	}, [profile]);

	const fetchTenders = async () => {
		if (!profile) return;
		try {
			const { data, error } = await supabase
				.from("tenders")
				.select("*, project:builder_projects!tenders_project_id_fkey(name)")
				.eq("builder_id", profile.id)
				.order("created_at", { ascending: false });

			if (error) throw error;

			const tenderIds = (data || []).map((t) => t.id);
			const responseCounts: Record<string, number> = {};
			if (tenderIds.length > 0) {
				const { data: responses } = await supabase
					.from("tender_responses")
					.select("tender_id")
					.in("tender_id", tenderIds);
				if (responses) {
					for (const r of responses) {
						responseCounts[r.tender_id] =
							(responseCounts[r.tender_id] || 0) + 1;
					}
				}
			}

			setTenders(
				(data || []).map((t) => ({
					...t,
					trade_types: (t.trade_types as TradeType[]) || [],
					response_count: responseCounts[t.id] || 0,
				})),
			);
		} catch (error) {
			logger.error("Error fetching tenders:", error);
		} finally {
			setLoading(false);
		}
	};

	const getStatusColor = (status: string) => {
		switch (status) {
			case "open":
				return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
			case "closed":
				return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400";
			case "awarded":
				return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
			default:
				return "bg-gray-100 text-gray-800";
		}
	};

	return (
		<div className="space-y-6">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<h1 className="font-bold text-2xl text-foreground">Tenders</h1>
					<p className="text-muted-foreground">
						Send plans to subcontractors for rough pricing
					</p>
				</div>
				<Link href="/builder/post-tender">
					<Button>
						<Plus className="mr-2 h-4 w-4" />
						Post a Tender
					</Button>
				</Link>
			</div>

			{loading ? (
				<div className="space-y-4">
					{[1, 2, 3].map((i) => (
						<div key={i} className="h-28 animate-pulse rounded-lg bg-muted" />
					))}
				</div>
			) : tenders.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<p className="mb-4 text-muted-foreground">No tenders posted yet</p>
						<Link href="/builder/post-tender">
							<Button>Post Your First Tender</Button>
						</Link>
					</CardContent>
				</Card>
			) : (
				<div className="space-y-4">
					{tenders.map((tender) => (
						<Link key={tender.id} href={`/builder/tenders/${tender.id}`}>
							<Card className="cursor-pointer transition-shadow hover:shadow-md">
								<CardContent className="p-6">
									<div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
										<div className="space-y-2">
											<div className="flex items-center gap-3">
												<h3 className="font-semibold text-foreground text-lg">
													{tender.title}
												</h3>
												<span
													className={`rounded-full px-2 py-1 font-medium text-xs ${getStatusColor(tender.status)}`}
												>
													{tender.status}
												</span>
											</div>
											<div className="flex flex-wrap items-center gap-4 text-muted-foreground text-sm">
												{tender.trade_types.length > 0 && (
													<span className="font-medium">
														{tender.is_multi_trade
															? "Multi-trade"
															: TRADE_TYPE_LABELS[tender.trade_types[0]] ||
																tender.trade_types[0]}
													</span>
												)}
												{tender.project && (
													<span className="inline-flex items-center gap-1">
														<MapPin className="h-3 w-3" />
														{tender.project.name}
													</span>
												)}
												{tender.deadline && (
													<span className="inline-flex items-center gap-1">
														<Calendar className="h-3 w-3" />
														Due{" "}
														{format(new Date(tender.deadline), "MMM d, yyyy")}
													</span>
												)}
												<span className="inline-flex items-center gap-1">
													<Users className="h-3 w-3" />
													{tender.response_count} response
													{tender.response_count !== 1 ? "s" : ""}
												</span>
											</div>
											{tender.description && (
												<p className="line-clamp-2 text-muted-foreground text-sm">
													{tender.description}
												</p>
											)}
										</div>
										<Button variant="outline" size="sm">
											View Details
										</Button>
									</div>
								</CardContent>
							</Card>
						</Link>
					))}
				</div>
			)}
		</div>
	);
}
