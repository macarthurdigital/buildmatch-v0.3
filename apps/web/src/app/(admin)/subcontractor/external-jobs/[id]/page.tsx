import { notFound } from "next/navigation";
import ExternalJobDetailClient from "./ExternalJobDetailClient";

export default async function ExternalJobDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	if (!id) notFound();
	return <ExternalJobDetailClient id={id} />;
}
