import type { Metadata } from "next";
import SubcontractorLayoutClient from "./SubcontractorLayoutClient";

export const metadata: Metadata = {
	title: "Subcontractor",
};

export default function SubcontractorLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return <SubcontractorLayoutClient>{children}</SubcontractorLayoutClient>;
}
