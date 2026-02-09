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
import type { UserData } from "@/app/(admin)/admin/types";

interface AdminUsersTabProps {
	users: UserData[];
}

export function AdminUsersTab({ users }: AdminUsersTabProps) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>All Users</CardTitle>
			</CardHeader>
			<CardContent>
				{users.length === 0 ? (
					<div className="py-8 text-center text-muted-foreground">
						No users found
					</div>
				) : (
					<>
						{/* Accordion view for small screens */}
						<div className="min-w-0 md:hidden">
							<Accordion type="single" collapsible className="w-full rounded-md border">
								{users.map((user) => (
									<AccordionItem key={user.id} value={user.id}>
										<AccordionTrigger className="min-w-0 px-4">
											<div className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left">
												<span className="truncate font-medium">
													{user.full_name}
												</span>
												<Badge
													variant={
														user.role === "builder" ? "default" : "secondary"
													}
													className="shrink-0"
												>
													{user.role}
												</Badge>
											</div>
										</AccordionTrigger>
										<AccordionContent className="px-4 pb-4">
											<div className="space-y-2 text-sm">
												<div>
													<span className="text-muted-foreground">Email:</span>{" "}
													<span className="wrap-break-word">{user.email}</span>
												</div>
												<div>
													<span className="text-muted-foreground">Phone:</span>{" "}
													{user.phone || "—"}
												</div>
												<div>
													<span className="text-muted-foreground">Company:</span>{" "}
													{user.company_name || "—"}
												</div>
												<div>
													<span className="text-muted-foreground">Joined:</span>{" "}
													{format(new Date(user.created_at), "dd MMM yyyy")}
												</div>
											</div>
										</AccordionContent>
									</AccordionItem>
								))}
							</Accordion>
						</div>

						{/* Table view for medium screens and up */}
						<div className="hidden overflow-x-auto rounded-md border md:block">
							<Table className="min-w-[700px]">
								<TableHeader>
									<TableRow>
										<TableHead className="min-w-[120px]">Name</TableHead>
										<TableHead className="min-w-[180px]">Email</TableHead>
										<TableHead className="min-w-[120px]">Phone</TableHead>
										<TableHead className="min-w-[150px]">Company</TableHead>
										<TableHead className="min-w-[100px]">User Type</TableHead>
										<TableHead className="min-w-[120px]">Joined</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{users.map((user) => (
										<TableRow key={user.id}>
											<TableCell className="font-medium">
												<div className="truncate">{user.full_name}</div>
											</TableCell>
											<TableCell>
												<div className="truncate">{user.email}</div>
											</TableCell>
											<TableCell>{user.phone || "-"}</TableCell>
											<TableCell>
												<div className="truncate">
													{user.company_name || "-"}
												</div>
											</TableCell>
											<TableCell>
												<Badge
													variant={
														user.role === "builder" ? "default" : "secondary"
													}
												>
													{user.role}
												</Badge>
											</TableCell>
											<TableCell>
												{format(new Date(user.created_at), "dd MMM yyyy")}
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
