import { notFound } from "next/navigation";
import SubcontractorJobDetailClient from "./SubcontractorJobDetailClient";

export default async function SubcontractorJobDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	if (!id) notFound();
	return <SubcontractorJobDetailClient />;
}
