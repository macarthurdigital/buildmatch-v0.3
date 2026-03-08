import type { Metadata } from "next";

export const metadata: Metadata = {
	title: {
		template: "BuildMatch | %s",
		default: "BuildMatch",
	},
};

export default function AdminLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return <>{children}</>;
}
