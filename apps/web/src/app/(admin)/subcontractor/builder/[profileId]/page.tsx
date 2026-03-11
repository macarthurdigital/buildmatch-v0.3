import Link from "next/link";
import { notFound } from "next/navigation";

export default async function BuilderPublicProfilePage({
	params,
}: {
	params: Promise<{ profileId: string }>;
}) {
	const { profileId } = await params;
	if (!profileId) notFound();
	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl text-foreground">Builder Profile</h1>
				<p className="text-muted-foreground">Profile ID: {profileId}</p>
				<Link
					href="/subcontractor/jobs"
					className="mt-2 inline-block text-primary text-sm hover:underline"
				>
					← Back to Available Jobs
				</Link>
			</div>
		</div>
	);
}
