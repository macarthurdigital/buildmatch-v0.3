import Link from "next/link";
import { notFound } from "next/navigation";

export default async function SubcontractorProjectDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	if (!id) notFound();
	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl text-foreground">Project Details</h1>
				<p className="text-muted-foreground">Project ID: {id}</p>
				<Link
					href="/subcontractor/projects"
					className="mt-2 inline-block text-primary text-sm hover:underline"
				>
					← Back to Projects
				</Link>
			</div>
		</div>
	);
}
