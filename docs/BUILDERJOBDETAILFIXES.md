# Builder Job Detail Fixes

## Goal

Reduce request count, avoid duplicate fetching, and make the page use server-provided data properly.

## Priority 1 — Fix the main client query

### Problem

`BuilderJobDetailClient` receives `initialData`, but the page is still noisy. That usually means `useBuilderJobDetail` is refetching immediately.

### Fix

Update `useBuilderJobDetail` so it:

* uses `initialData`
* sets a real `staleTime`
* disables immediate refetch on mount/focus unless needed

### Target pattern

```ts
useQuery({
  queryKey: ["builder-job-detail", jobId],
  queryFn: () => fetchBuilderJobDetail(jobId),
  initialData,
  staleTime: 60_000,
  refetchOnMount: false,
  refetchOnWindowFocus: false,
})
```

---

## Priority 2 — Fix job history query

### Problem

`useJobHistory` gets `initialEntries`, but may still refetch immediately.

### Fix

Apply the same pattern:

* use `initialEntries`
* add `staleTime`
* disable unnecessary refetch on mount/focus

---

## Priority 3 — Remove duplicate auth/profile fetch in the client

### Problem

The server page already does auth + profile checks, but the client still calls:

```ts
const { profile } = useAuth();
```

That can create duplicate auth/profile requests.

### Fix

Pass the minimal profile object from the server page into `BuilderJobDetailClient`.

### Replace

```ts
const { profile } = useAuth();
```

with a prop.

---

## Priority 4 — Do not mount heavy tab content until active

### Problem

`documents`, `invoices`, and `job-history` may be mounting on first render even when the user is on `overview`.

### Fix

Track the active tab and only render heavy tab content when selected.

### Target pattern

```tsx
const [activeTab, setActiveTab] = useState("overview");

<Tabs value={activeTab} onValueChange={setActiveTab}>
```

Then conditionally render:

```tsx
{activeTab === "documents" && (
  <TabsContent value="documents">...</TabsContent>
)}
```

Do the same for:

* `invoices`
* `job-history`

---

## Priority 5 — Audit child components that likely fetch on mount

### High-risk components

Check these first:

* `JobDefectsSection`
* `StripeDisputesCard`
* `JobDocumentsSection`
* `JobDepository`
* `JobInvoicesTab`
* `ReviewPromptCard`
* `ShareableLinkGenerator`

### Fix

For each one, check whether it:

* fetches immediately on mount
* refetches on focus
* makes duplicate Supabase calls

Where possible:

* move core reads to the server
* keep only interactive actions in the client
* lazy load non-critical sections

---

## Priority 6 — Reduce duplicate DB reads in `page.tsx`

### Problem

The page checks the job once, then likely fetches it again inside `getCachedBuilderJobDetail`.

### Fix

If `getCachedBuilderJobDetail(jobId, profile.id)` already validates ownership and existence, remove the extra `jobs` query and make the cached function the single source of truth.

---

## Priority 7 — Split heavy sections with dynamic imports

### Good candidates

* `JobDocumentsSection`
* `JobInvoicesTab`
* `StripeDisputesCard`
* `JobDepository`

### Fix

Use `next/dynamic` for sections not needed on first render.

---

## Priority 8 — Simplify small client code issues

### Replace

```ts
router.push("/builder/jobs" as Parameters<typeof router.push>[0]);
```

with:

```ts
router.push("/builder/jobs");
```

---

## Best order to implement

1. Fix `useBuilderJobDetail`
2. Fix `useJobHistory`
3. Remove `useAuth` from the client
4. Lazy-mount non-active tabs
5. Audit child components with mount-time fetches
6. Remove duplicate server DB reads
7. Add dynamic imports where useful

---

## Expected result

After these changes, you should see:

* fewer browser requests
* lower finish time
* fewer Supabase edge requests
* fewer Vercel function invocations
* less duplicate fetching
