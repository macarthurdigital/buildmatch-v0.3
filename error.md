# Error: CancelledError

**Issue ID:** 7310648600
**Project:** buildmatch
**Date:** 05/03/2026, 9:31:30 am
## Issue Summary
Dashboard Load Failure: CancelledError in Query Cache Removal
**What's wrong:** Encountered **CancelledError** during dashboard load in Next.js app.
**In the trace:** Trace shows navigation to **/builder/dashboard** preceded the error.
**Possible cause:** The **TanStack Query** cache removal logic might be triggering cancellation during state cleanup.

## Tags

- **browser:** Safari 17.3.1
- **browser.name:** Safari
- **device:** Mac
- **device.family:** Mac
- **environment:** vercel-production
- **handled:** no
- **level:** error
- **mechanism:** auto.browser.global_handlers.onunhandledrejection
- **os:** Mac OS X >=10.15.7
- **os.name:** Mac OS X
- **release:** 39abec416a22db4c5123579da007e6d49d3cefa4
- **replayId:** c815542d451548a48e1dbe113a11e729
- **transaction:** /builder/dashboard
- **turbopack:** True
- **url:** https://buildmatch-web-swart.vercel.app/builder/dashboard
- **user:** ip:49.181.72.235

## Exception

### Exception 1
**Type:** Error
**Value:** CancelledError

#### Stacktrace

```
 l in app:///_next/static/chunks/4420b5475d874cc7.js [Line 2] (In app)
 cancel in app:///_next/static/chunks/4420b5475d874cc7.js [Line 2] (In app)
 cancel in app:///_next/static/chunks/4420b5475d874cc7.js [Line 2] (In app)
 destroy in app:///_next/static/chunks/4420b5475d874cc7.js [Line 2] (In app)
 O.remove in node_modules/@tanstack/query-core/build/modern/queryCache.js [Line 42] (Not in app)
    }
  }
  remove(query) {
    const queryInMap = this.#queries.get(query.queryHash);
    if (queryInMap) {
      query.destroy();  <-- SUSPECT LINE
      if (queryInMap === query) {
        this.#queries.delete(query.queryHash);
      }
      this.notify({ type: "removed", query });
    }
 <anonymous> in node_modules/@tanstack/query-core/build/modern/queryClient.js [Line 123] (Not in app)
  }
  removeQueries(filters) {
    const queryCache = this.#queryCache;
    notifyManager.batch(() => {
      queryCache.findAll(filters).forEach((query) => {
        queryCache.remove(query);  <-- SUSPECT LINE
      });
    });
  }
  resetQueries(filters, options) {
    const queryCache = this.#queryCache;
 forEach in [native code] [Line null] (Not in app)
 <anonymous> in node_modules/@tanstack/query-core/build/modern/queryClient.js [Line 122] (Not in app)
    )?.state;
  }
  removeQueries(filters) {
    const queryCache = this.#queryCache;
    notifyManager.batch(() => {
      queryCache.findAll(filters).forEach((query) => {  <-- SUSPECT LINE
        queryCache.remove(query);
      });
    });
  }
  resetQueries(filters, options) {
 batch in app:///_next/static/chunks/4420b5475d874cc7.js [Line 2] (In app)
 C.removeQueries in node_modules/@tanstack/query-core/build/modern/queryClient.js [Line 121] (Not in app)
      options.queryHash
    )?.state;
  }
  removeQueries(filters) {
    const queryCache = this.#queryCache;
    notifyManager.batch(() => {  <-- SUSPECT LINE
      queryCache.findAll(filters).forEach((query) => {
        queryCache.remove(query);
      });
    });
  }
 Unknown function in app:///_next/static/chunks/4420b5475d874cc7.js [Line 2] (In app)
 i in node_modules/@supabase/auth-js/src/GoTrueClient.ts [Line 2754] (Not in app)
      }

      const errors: any[] = []
      const promises = Array.from(this.stateChangeEmitters.values()).map(async (x) => {
        try {
          await x.callback(event, session)  <-- SUSPECT LINE
        } catch (e: any) {
          errors.push(e)
        }
      })

 t9._notifyAllSubscribers in node_modules/@supabase/auth-js/src/GoTrueClient.ts [Line 2758] (Not in app)
        try {
          await x.callback(event, session)
        } catch (e: any) {
          errors.push(e)
        }
      })  <-- SUSPECT LINE

      await Promise.all(promises)

      if (errors.length > 0) {
        for (let i = 0; i < errors.length; i += 1) {
 map in [native code] [Line null] (Not in app)
 t9._notifyAllSubscribers in node_modules/@supabase/auth-js/src/GoTrueClient.ts [Line 2752] (Not in app)
      if (this.broadcastChannel && broadcast) {
        this.broadcastChannel.postMessage({ event, session })
      }

      const errors: any[] = []
      const promises = Array.from(this.stateChangeEmitters.values()).map(async (x) => {  <-- SUSPECT LINE
        try {
          await x.callback(event, session)
        } catch (e: any) {
          errors.push(e)
        }
 t9._saveSession in node_modules/@supabase/auth-js/src/GoTrueClient.ts [Line 2778] (Not in app)

  /**
   * set currentSession and currentUser
   * process to _startAutoRefreshToken if possible
   */
  private async _saveSession(session: Session) {  <-- SUSPECT LINE
    this._debug('#_saveSession()', session)
    // _saveSession is always called whenever a new session has been acquired
    // so we can safely suppress the warning returned by future getSession calls
    this.suppressGetSessionWarning = true
    await removeItemAsync(this.storage, `${this.storageKey}-code-verifier`)
```
