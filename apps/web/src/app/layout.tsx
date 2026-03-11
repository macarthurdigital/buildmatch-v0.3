import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";

import { Geist, Geist_Mono } from "next/font/google";

import { getSiteOrigin } from "@/lib/site-url";
import "../index.css";
import Header from "@/components/header";
import Providers from "@/components/providers";

const geistSans = Geist({
	variable: "--font-geist-sans",
	subsets: ["latin"],
});

const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
});

const siteOrigin = getSiteOrigin();
const ogImageUrl =
	process.env.NEXT_PUBLIC_OG_IMAGE_URL ??
	"https://buildmatch.com.au/opengraph-image-p98pqg.png";

export const metadata: Metadata = {
	metadataBase: new URL(siteOrigin),
	title: "BuildMatch - Australia's Private Trade Network | Built by Tradies",
	description:
		"BuildMatch is a private community connecting Australia's best builders with quality trades. Built by tradies, for tradies. Join our network of vetted professionals.",
	authors: [{ name: "BuildMatch" }],
	keywords:
		"builders, tradies, subcontractors, construction, Australia, private network, trade community, quality trades",
	openGraph: {
		title: "BuildMatch - Australia's Private Trade Network",
		description:
			"A private community of Australia's best builders and quality trades. Built by tradies, for tradies.",
		type: "website",
		images: [{ url: ogImageUrl }],
	},
	twitter: {
		card: "summary_large_image",
		site: "@BuildMatch",
		images: [ogImageUrl],
	},
	alternates: {
		canonical: siteOrigin,
	},
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en" suppressHydrationWarning>
			<body
				className={`${geistSans.variable} ${geistMono.variable} antialiased`}
			>
				<Providers>
					<div className="grid grid-rows-[auto_1fr]">{children}</div>
					<Analytics />
				</Providers>
			</body>
		</html>
	);
}
