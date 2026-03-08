/**
 * Public site origin for metadata (canonical, metadataBase) and absolute URLs.
 * Priority: NEXT_PUBLIC_SITE_URL > SITE_URL > VERCEL_URL > default.
 */
export function getSiteOrigin(): string {
	const url =
		process.env.NEXT_PUBLIC_SITE_URL ??
		process.env.SITE_URL ??
		(process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ??
		"https://buildmatch.com.au";
	// Ensure origin only (no trailing path)
	try {
		return new URL(url).origin;
	} catch {
		return url;
	}
}
