# Caching Strategy

## Overview

Two layers of caching work together:

1. **Server cache** — Next.js `unstable_cache` per resource, keyed by ID, with a configurable TTL and cache tags for invalidation.
2. **Client cache** — TanStack Query (`useQuery`) seeded from the server payload (`initialData`) so the first render shows data instantly with no extra client fetch.

```
RSC page (server)
  └─ getCachedX()         ← Next.js unstable_cache (server TTL)
       └─ fetchX()        ← Supabase queries (server client)
            └─ initialData passed to client component
                  └─ useQuery({ initialData, queryFn: fetchXClient })
                        └─ TanStack cache (client TTL, gcTime)
                              └─ on mutation/realtime: invalidateQueries()
                                    └─ queryFn: fetchXClient re-runs
```

---

## Pattern: Adding a new cached resource

Every cached resource follows the same three-file pattern. Use the builder job detail implementation as the reference.

### 1. Server cache config

Create (or add to) a `cacheConfig.ts` next to the server fetcher:

```ts
// e.g. apps/web/src/app/(admin)/builder/jobs/[id]/cacheConfig.ts
export const BUILDER_JOB_DETAIL_CACHE = {
  keyPrefix: 'builder-job-detail',
  revalidateSeconds: 60,
  tags: (jobId: string) => [`builder-job-detail-${jobId}`],
} as const;
```

Use in `getCachedX`:

```ts
const cached = unstable_cache(fn, [CACHE.keyPrefix, id], {
  revalidate: CACHE.revalidateSeconds,
  tags: CACHE.tags(id),
});
```

**When to bump keyPrefix:** if the payload shape changes (e.g. you add new fields), append `-v2` so stale cache entries are ignored.

### 2. Client query key and options

Add a key factory to [`apps/web/src/lib/query-keys.ts`](../apps/web/src/lib/query-keys.ts):

```ts
export const builderKeys = {
  jobDetail: (jobId: string) => ['builder', 'job-detail', jobId] as const,
  // ... other keys
};
```

Create a query options module next to the feature:

```ts
// e.g. builderJobDetailQuery.ts
import { builderKeys } from '@/lib/query-keys';

export const BUILDER_JOB_DETAIL_QUERY = {
  key: builderKeys.jobDetail,
  staleTime: 60 * 1000,    // align with server revalidateSeconds
  gcTime: 5 * 60 * 1000,   // match app-wide default in utils/trpc.ts
} as const;
```

### 3. Client fetcher

Create a plain async function (no React hooks) that mirrors the server fetch:

```ts
// e.g. fetchBuilderJobDetailClient.ts
export async function fetchBuilderJobDetailClient(
  jobId: string,
  profileId: string,
): Promise<BuilderJobDetailInitialData> {
  // Supabase queries — same shape as server fetchBuilderJobDetail
}
```

### 4. Hook

Use `useQuery` as the single source of truth:

```ts
const query = useQuery({
  queryKey: BUILDER_JOB_DETAIL_QUERY.key(id),
  queryFn: () => fetchBuilderJobDetailClient(id!, profile!.id),
  initialData: passedInitialData,   // from RSC page
  enabled: !!id && !!profile,
  staleTime: BUILDER_JOB_DETAIL_QUERY.staleTime,
  gcTime:    BUILDER_JOB_DETAIL_QUERY.gcTime,
});
```

Derive all data from `query.data`. Keep UI state (dialogs, loading flags for mutations) in `useState`.

Invalidate after mutations or realtime events:

```ts
await queryClient.invalidateQueries({ queryKey: builderKeys.jobDetail(id) });
```

---

## Key naming conventions

| Scope | Pattern | Example |
|-------|---------|---------|
| Builder page-level | `["builder", resource, id]` | `["builder", "job-detail", jobId]` |
| Project | `["project", id, subResource]` | `["project", id, "jobs"]` |
| Subcontractor | `["subcontractor", resource, id]` | `["subcontractor", "jobDetail", jobId]` |
| Admin | `["admin", resource]` | `["admin", "profiles"]` |

Always use key factories from `lib/query-keys.ts`. Never write raw arrays in components.

---

## Reference implementation

| File | Purpose |
|------|---------|
| [`apps/web/src/app/(admin)/builder/jobs/[id]/cacheConfig.ts`](../apps/web/src/app/(admin)/builder/jobs/[id]/cacheConfig.ts) | Server cache key, TTL, tags |
| [`apps/web/src/app/(admin)/builder/jobs/[id]/builderJobDetailQuery.ts`](../apps/web/src/app/(admin)/builder/jobs/[id]/builderJobDetailQuery.ts) | Client query key factory + staleTime/gcTime |
| [`apps/web/src/app/(admin)/builder/jobs/[id]/fetchBuilderJobDetailClient.ts`](../apps/web/src/app/(admin)/builder/jobs/[id]/fetchBuilderJobDetailClient.ts) | Client-side async fetcher (`queryFn`) |
| [`apps/web/src/app/(admin)/builder/jobs/[id]/getBuilderJobDetail.ts`](../apps/web/src/app/(admin)/builder/jobs/[id]/getBuilderJobDetail.ts) | Server fetcher + `unstable_cache` wrapper |
| [`apps/web/src/app/(admin)/builder/jobs/[id]/useBuilderJobDetail.ts`](../apps/web/src/app/(admin)/builder/jobs/[id]/useBuilderJobDetail.ts) | Hook: `useQuery` source of truth + handlers |
| [`apps/web/src/lib/query-keys.ts`](../apps/web/src/lib/query-keys.ts) | All key factories |

---

## What not to cache

- **Auth, profile, and ownership checks** in RSC pages — security critical, run on every request.
- **API routes** that return user-specific or payment-sensitive data — keep dynamic.
- **RSC responses** at the edge — they include cookie-based auth, making per-user edge caching unsafe with standard config.
