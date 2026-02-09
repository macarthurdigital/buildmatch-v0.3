import { format } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

type StrikeRow = {
	id: string;
	profile_id: string;
	job_id: string | null;
	reason: string;
	notes: string | null;
	created_at: string;
	removed_at: string | null;
	profile?: { full_name: string; company_name: string | null; role: string };
	job?: { title: string };
};

export default function InactivityStrikesTab() {
	const { user } = useAuth();
	const [loading, setLoading] = useState(true);
	const [strikes, setStrikes] = useState<StrikeRow[]>([]);

	const load = async () => {
		setLoading(true);
		try {
			const { data, error } = await supabase
				.from("inactivity_strikes")
				.select(
					"*, profile:profiles(full_name, company_name, role), job:jobs(title)",
				)
				.is("removed_at", null)
				.order("created_at", { ascending: false })
				.limit(500);

			if (error) throw error;
			setStrikes((data as any) || []);
		} catch (e: any) {
			logger.error("Failed to load inactivity strikes", e);
			toast({
				title: "Error",
				description: e.message || "Failed to load strikes",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		load();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const counts = useMemo(() => {
		const map = new Map<string, number>();
		for (const s of strikes) {
			map.set(s.profile_id, (map.get(s.profile_id) || 0) + 1);
		}
		return map;
	}, [strikes]);

	const removeStrike = async (strikeId: string) => {
		try {
			const { error } = await supabase
				.from("inactivity_strikes")
				.update({
					removed_at: new Date().toISOString(),
					removed_by: user?.id || null,
				})
				.eq("id", strikeId);

			if (error) throw error;
			toast({ title: "Strike removed" });
			load();
		} catch (e: any) {
			toast({
				title: "Error",
				description: e.message || "Failed to remove strike",
				variant: "destructive",
			});
		}
	};

	return (
		<div className="space-y-4">
			<Card>
				<CardHeader>
					<CardTitle>Inactivity Strikes (3 strikes = review)</CardTitle>
				</CardHeader>
				<CardContent>
					{loading ? (
						<div className="text-muted-foreground text-sm">Loading…</div>
					) : strikes.length === 0 ? (
						<div className="text-muted-foreground text-sm">
							No active strikes.
						</div>
					) : (
						<>
							{/* Accordion view for small screens */}
							<div className="min-w-0 md:hidden">
								<Accordion type="single" collapsible className="w-full rounded-md border">
									{strikes.map((s) => {
										const count = counts.get(s.profile_id) || 0;
										return (
											<AccordionItem key={s.id} value={s.id}>
												<AccordionTrigger className="min-w-0 px-4">
													<div className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left">
														<span className="truncate font-medium">
															{s.profile?.full_name || s.profile_id}
														</span>
														<Badge
															variant={count >= 3 ? "destructive" : "outline"}
															className="shrink-0"
														>
															{count}
														</Badge>
													</div>
												</AccordionTrigger>
												<AccordionContent className="px-4 pb-4">
													<div className="space-y-2 text-sm">
														{s.profile?.company_name && (
															<div className="text-muted-foreground text-xs">
																{s.profile.company_name}
															</div>
														)}
														<div>
															<span className="text-muted-foreground">Role:</span>{" "}
															<Badge variant="secondary">
																{s.profile?.role || "—"}
															</Badge>
														</div>
														<div>
															<span className="text-muted-foreground">Job:</span>{" "}
															<span className="truncate">
																{s.job?.title || "—"}
															</span>
														</div>
														<div>
															<span className="text-muted-foreground">Created:</span>{" "}
															{format(new Date(s.created_at), "dd MMM yyyy")}
														</div>
														<div className="pt-2">
															<Button
																size="sm"
																variant="outline"
																onClick={() => removeStrike(s.id)}
															>
																Remove
															</Button>
														</div>
													</div>
												</AccordionContent>
											</AccordionItem>
										);
									})}
								</Accordion>
							</div>

							{/* Table view for medium screens and up */}
							<div className="hidden overflow-x-auto rounded-md border md:block">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>User</TableHead>
											<TableHead>Role</TableHead>
											<TableHead>Strike count</TableHead>
											<TableHead>Job</TableHead>
											<TableHead>Created</TableHead>
											<TableHead className="text-right">Actions</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{strikes.map((s) => {
											const count = counts.get(s.profile_id) || 0;
											return (
												<TableRow key={s.id}>
													<TableCell>
														<div className="font-medium">
															{s.profile?.full_name || s.profile_id}
														</div>
														{s.profile?.company_name ? (
															<div className="text-muted-foreground text-xs">
																{s.profile.company_name}
															</div>
														) : null}
													</TableCell>
													<TableCell>
														<Badge variant="secondary">
															{s.profile?.role || "—"}
														</Badge>
													</TableCell>
													<TableCell>
														<Badge variant={count >= 3 ? "destructive" : "outline"}>
															{count}
														</Badge>
													</TableCell>
													<TableCell className="max-w-[260px] truncate">
														{s.job?.title || "—"}
													</TableCell>
													<TableCell>
														{format(new Date(s.created_at), "dd MMM yyyy")}
													</TableCell>
													<TableCell className="text-right">
														<Button
															size="sm"
															variant="outline"
															onClick={() => removeStrike(s.id)}
														>
															Remove
														</Button>
													</TableCell>
												</TableRow>
											);
										})}
									</TableBody>
								</Table>
							</div>
						</>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
