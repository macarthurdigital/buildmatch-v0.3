import { useSignedUrlCached } from "@/hooks/useSignedUrlCached";

/**
 * Hook to generate signed URLs for private storage buckets.
 * Uses cached implementation (TanStack Query) to avoid re-signing on every mount.
 * @param storageUrl - The public URL from storage (contains bucket info)
 * @param expiresIn - Expiration time in seconds (default: 1 hour)
 */
export function useSignedUrl(
	storageUrl: string | null | undefined,
	expiresIn = 3600,
) {
	return useSignedUrlCached(storageUrl, expiresIn);
}

export { getSignedUrlsCached } from "@/hooks/useSignedUrlCached";

/**
 * Generate signed URLs for multiple storage URLs using the shared cache.
 * Uses the app's QueryClient so cache is shared with useSignedUrlCached.
 */
export async function getSignedUrls(
	storageUrls: string[],
	expiresIn = 3600,
): Promise<string[]> {
	const { queryClient } = await import("@/utils/trpc");
	const { getSignedUrlsCached } = await import("@/hooks/useSignedUrlCached");
	return getSignedUrlsCached(queryClient, storageUrls, expiresIn);
}
