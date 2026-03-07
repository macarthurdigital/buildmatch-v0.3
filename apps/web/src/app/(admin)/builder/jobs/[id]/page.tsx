import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import { getCachedBuilderJobDetail } from "./getBuilderJobDetail";
import BuilderJobDetailClient from "./BuilderJobDetailClient";

export default async function BuilderJobDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id: jobId } = await params;
	const supabase = await createServerSupabaseClient();

	const {
		data: { user },
	} = await supabase.auth.getUser();

	if (!user) {
		redirect("/login");
	}

	const { data: profile } = await supabase
		.from("profiles")
		.select("id, role")
		.eq("user_id", user.id)
		.single();

	if (!profile || profile.role !== "builder") {
		redirect("/login");
	}

	const { data: job } = await supabase
		.from("jobs")
		.select("id, builder_id")
		.eq("id", jobId)
		.maybeSingle();

	if (!job || job.builder_id !== profile.id) {
		redirect("/builder/jobs");
	}

	const initialData = await getCachedBuilderJobDetail(jobId, profile.id);

	logger.debug("[BuilderJobDetailPage] passing initialData to client", {
		jobId,
		hasData: initialData?.job != null,
	});

	return <BuilderJobDetailClient jobId={jobId} initialData={initialData} />;
}
