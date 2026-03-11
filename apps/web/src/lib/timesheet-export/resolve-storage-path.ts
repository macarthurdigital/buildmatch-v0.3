/**
 * Resolves a stored value (path or full Supabase storage URL) to bucket and path
 * for use with storage.createSignedUrl(). Used by timesheet export API routes.
 */
export function getStoragePathFromValue(
	pathOrUrl: string,
	defaultBucket: string,
): { bucket: string; path: string } {
	const trimmed = (pathOrUrl || "").trim();
	if (!trimmed) return { bucket: defaultBucket, path: "" };
	const urlMatch = trimmed.match(
		/\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/,
	);
	if (urlMatch) {
		return {
			bucket: urlMatch[1],
			path: decodeURIComponent(urlMatch[2]),
		};
	}
	if (trimmed.startsWith("http")) {
		return { bucket: defaultBucket, path: "" };
	}
	return {
		bucket: defaultBucket,
		path: decodeURIComponent(trimmed),
	};
}
