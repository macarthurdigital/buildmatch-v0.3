/**
 * Server-side cache configuration for builder job detail.
 *
 * Single source of truth for cache key prefix, TTL, and cache tags.
 * Update revalidateSeconds here when tuning cache duration.
 * Bump keyPrefix version (e.g. 'builder-job-detail-v2') when the
 * BuilderJobDetailInitialData payload shape changes to avoid stale cache.
 */
export const BUILDER_JOB_DETAIL_CACHE = {
	keyPrefix: "builder-job-detail",
	revalidateSeconds: 60,
	tags: (jobId: string) => [`builder-job-detail-${jobId}`],
} as const;
