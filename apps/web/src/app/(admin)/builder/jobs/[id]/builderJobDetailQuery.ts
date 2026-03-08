/**
 * Client-side TanStack Query options for builder job detail.
 *
 * Single source of truth for query key, staleTime, and gcTime.
 * staleTime is aligned with the server revalidateSeconds in cacheConfig.ts
 * so that client and server caches stay in sync.
 * gcTime matches the app-wide default in utils/trpc.ts.
 */
import { builderKeys } from "@/lib/query-keys";

export const BUILDER_JOB_DETAIL_QUERY = {
	/** Use as: BUILDER_JOB_DETAIL_QUERY.key(jobId) */
	key: builderKeys.jobDetail,
	/** 60s — matches server revalidateSeconds */
	staleTime: 60 * 1000,
	/** 5 min — matches app-wide gcTime default */
	gcTime: 5 * 60 * 1000,
} as const;
