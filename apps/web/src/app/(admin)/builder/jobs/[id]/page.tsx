import React from "react";
import BuilderJobDetailClient from "./BuilderJobDetailClient";

export default function BuilderJobDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	return <BuilderJobDetailClient />;
}
