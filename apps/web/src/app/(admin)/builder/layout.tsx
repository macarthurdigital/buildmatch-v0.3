import type { Metadata } from "next";
import BuilderLayoutClient from "./BuilderLayoutClient";

export const metadata: Metadata = {
	title: "Builder",
};

export default function BuilderLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return <BuilderLayoutClient>{children}</BuilderLayoutClient>;
}
