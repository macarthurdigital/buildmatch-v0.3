"use client";
import type { ReactNode } from "react";
import PortalLayout from "@/components/portal/PortalLayout";

export default function SubcontractorLayout({
	children,
}: {
	children: ReactNode;
}) {
	return <PortalLayout type="subcontractor">{children}</PortalLayout>;
}
