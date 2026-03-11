"use client";
import type { ReactNode } from "react";
import PortalLayout from "@/components/portal/PortalLayout";

export default function BuilderLayout({ children }: { children: ReactNode }) {
	return <PortalLayout type="builder">{children}</PortalLayout>;
}
