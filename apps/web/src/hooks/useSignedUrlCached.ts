"use client";

import { useQuery, type useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const STORAGE_URL_REGEX = /\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/;

/** Buckets that are public: files are accessible via public URL without signing. */
const PUBLIC_BUCKETS = new Set(["project-documents"]);

/**
 * Creates a signed URL from a Supabase storage public URL.
 * For public buckets, returns the URL as-is (no sign needed; avoids 400 for users without RLS).
 */
async function createSignedUrlFromStorageUrl(
	storageUrl: string,
	expiresIn: number,
): Promise<string> {
	const urlParts = storageUrl.match(STORAGE_URL_REGEX);
	if (!urlParts) {
		return storageUrl;
	}
	const [, bucket, path] = urlParts;
	if (PUBLIC_BUCKETS.has(bucket)) {
		return storageUrl;
	}
	const { data, error } = await supabase.storage
		.from(bucket)
		.createSignedUrl(decodeURIComponent(path), expiresIn);
	if (error) throw error;
	return data?.signedUrl ?? storageUrl;
}

/**
 * Creates a signed URL from bucket and path (for when you don't have the full public URL).
 */
async function createSignedUrlFromBucketPath(
	bucket: string,
	path: string,
	expiresIn: number,
): Promise<string> {
	const { data, error } = await supabase.storage
		.from(bucket)
		.createSignedUrl(path, expiresIn);
	if (error) throw error;
	return data?.signedUrl ?? "#";
}

const DEFAULT_EXPIRES_IN = 3600;
const STALE_BUFFER_SEC = 60;
const GC_TIME_MS = 60 * 60 * 1000;

/**
 * Hook to get a signed URL with TanStack Query cache.
 * Same storage URL will not be re-signed until stale.
 */
export function useSignedUrlCached(
	storageUrl: string | null | undefined,
	expiresIn = DEFAULT_EXPIRES_IN,
) {
	const staleTimeMs = Math.max(0, (expiresIn - STALE_BUFFER_SEC) * 1000);

	const query = useQuery({
		queryKey: ["signedUrl", storageUrl ?? ""],
		queryFn: () => createSignedUrlFromStorageUrl(storageUrl!, expiresIn),
		enabled: !!storageUrl,
		staleTime: staleTimeMs,
		gcTime: GC_TIME_MS,
		retry: 1,
	});

	return {
		signedUrl: query.data ?? null,
		isLoading: query.isLoading,
		error: query.error as Error | null,
	};
}

/**
 * Fetches signed URLs for multiple storage URLs using the shared cache.
 * Use when you need multiple URLs (e.g. in a list) without per-URL hooks.
 */
export async function getSignedUrlsCached(
	queryClient: ReturnType<typeof useQueryClient>,
	storageUrls: string[],
	expiresIn = DEFAULT_EXPIRES_IN,
): Promise<string[]> {
	if (!storageUrls?.length) return [];
	const staleTimeMs = Math.max(0, (expiresIn - STALE_BUFFER_SEC) * 1000);
	const results = await Promise.all(
		storageUrls.map((url) =>
			queryClient.fetchQuery({
				queryKey: ["signedUrl", url],
				queryFn: () => createSignedUrlFromStorageUrl(url, expiresIn),
				staleTime: staleTimeMs,
				gcTime: GC_TIME_MS,
			}),
		),
	);
	return results;
}

/**
 * Fetches a signed URL for a bucket+path using the shared cache.
 * Use when you have bucket and path (e.g. ExternalDocumentsTab) rather than full public URL.
 */
export async function getSignedUrlForPath(
	queryClient: ReturnType<typeof useQueryClient>,
	bucket: string,
	path: string,
	expiresIn = DEFAULT_EXPIRES_IN,
): Promise<string> {
	const staleTimeMs = Math.max(0, (expiresIn - STALE_BUFFER_SEC) * 1000);
	return queryClient.fetchQuery({
		queryKey: ["signedUrl", bucket, path],
		queryFn: () => createSignedUrlFromBucketPath(bucket, path, expiresIn),
		staleTime: staleTimeMs,
		gcTime: GC_TIME_MS,
	});
}
