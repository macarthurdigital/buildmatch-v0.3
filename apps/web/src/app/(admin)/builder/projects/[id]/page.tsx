import ProjectDetailClient from "./ProjectDetailClient";

export default function ProjectDetailPage({
	params: _params,
}: {
	params: Promise<{ id: string }>;
}) {
	return <ProjectDetailClient />;
}
