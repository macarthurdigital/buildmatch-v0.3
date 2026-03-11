import Link from "next/link";
import { notFound } from "next/navigation";

export default async function SubcontractorTenderDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	if (!id) notFound();
	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl text-foreground">Tender Details</h1>
				<p className="text-muted-foreground">Tender ID: {id}</p>
				<Link
					href="/subcontractor/tenders"
					className="mt-2 inline-block text-primary text-sm hover:underline"
				>
					← Back to Tenders
				</Link>
			</div>
		</div>
	);
}
