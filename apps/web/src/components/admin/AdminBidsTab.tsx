import { format } from "date-fns";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { BidData } from "@/app/(admin)/admin/types";
import { getBidTotalAmount } from "@/lib/bid-utils";

interface AdminBidsTabProps {
	bids: BidData[];
}

export function AdminBidsTab({ bids }: AdminBidsTabProps) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>All Bids</CardTitle>
			</CardHeader>
			<CardContent>
				{bids.length === 0 ? (
					<div className="py-8 text-center text-muted-foreground">
						No bids found
					</div>
				) : (
					<>
						{/* Accordion view for small screens */}
						<div className="min-w-0 md:hidden">
							<Accordion type="single" collapsible className="w-full rounded-md border">
								{bids.map((bid) => (
									<AccordionItem key={bid.id} value={bid.id}>
										<AccordionTrigger className="min-w-0 px-4">
											<div className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left">
												<span className="truncate font-medium">
													{bid.subcontractor_name}
												</span>
												<span className="shrink-0 font-medium">
													${getBidTotalAmount(bid).toLocaleString()}
												</span>
											</div>
										</AccordionTrigger>
										<AccordionContent className="px-4 pb-4">
											<div className="space-y-2 text-sm">
												<div>
													<span className="text-muted-foreground">Job:</span>{" "}
													<span className="wrap-break-word">{bid.job_title}</span>
												</div>
												<div>
													<span className="text-muted-foreground">Type:</span>{" "}
													<Badge variant="outline" className="capitalize">
														{bid.pricing_type}
													</Badge>
												</div>
												<div>
													<span className="text-muted-foreground">Status:</span>{" "}
													<Badge
														variant={
															bid.status === "pending"
																? "secondary"
																: bid.status === "accepted"
																	? "default"
																	: "outline"
														}
													>
														{bid.status}
													</Badge>
												</div>
												<div>
													<span className="text-muted-foreground">Submitted:</span>{" "}
													{format(new Date(bid.created_at), "dd MMM yyyy")}
												</div>
											</div>
										</AccordionContent>
									</AccordionItem>
								))}
							</Accordion>
						</div>

						{/* Table view for medium screens and up */}
						<div className="hidden overflow-x-auto rounded-md border md:block">
							<Table className="min-w-[800px]">
								<TableHeader>
									<TableRow>
										<TableHead className="min-w-[150px]">Subcontractor</TableHead>
										<TableHead className="min-w-[150px]">Job Title</TableHead>
										<TableHead className="min-w-[120px]">Bid Amount</TableHead>
										<TableHead className="min-w-[100px]">Type</TableHead>
										<TableHead className="min-w-[100px]">Status</TableHead>
										<TableHead className="min-w-[120px]">Submitted</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{bids.map((bid) => (
										<TableRow key={bid.id}>
											<TableCell className="font-medium">
												<div className="truncate">{bid.subcontractor_name}</div>
											</TableCell>
											<TableCell>
												<div className="truncate">{bid.job_title}</div>
											</TableCell>
											<TableCell>${getBidTotalAmount(bid).toLocaleString()}</TableCell>
											<TableCell>
												<Badge variant="outline" className="capitalize">
													{bid.pricing_type}
												</Badge>
											</TableCell>
											<TableCell>
												<Badge
													variant={
														bid.status === "pending"
															? "secondary"
															: bid.status === "accepted"
																? "default"
																: "outline"
													}
												>
													{bid.status}
												</Badge>
											</TableCell>
											<TableCell>
												{format(new Date(bid.created_at), "dd MMM yyyy")}
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>
					</>
				)}
			</CardContent>
		</Card>
	);
}
