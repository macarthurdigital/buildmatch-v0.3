# TypeError: jsonPayload is not iterable

**Issue ID:** 7305841206
**Project:** buildmatch
**Date:** 03/03/2026, 10:18:18 pm
## Issue Summary
TypeError: Non-iterable payload in WebSocket message decoding
**What's wrong:** Fatal **TypeError** on job detail page: **"jsonPayload is not iterable"**.
**In the trace:** Error occurs during **WebSocket message handling** within React's **NotificationBell** effect.
**Possible cause:** The error likely stems from receiving a **non-array/non-iterable** message payload over the WebSocket connection, possibly from a **Supabase Realtime** event.

## Tags

- **browser:** Firefox 147.0
- **browser.name:** Firefox
- **environment:** development
- **handled:** no
- **level:** error
- **mechanism:** auto.browser.global_handlers.onerror
- **os:** Windows >=10
- **os.name:** Windows
- **release:** f82d8b5fbc7e816093c6d5b1e9096376190e17f8
- **replayId:** e9f092b3e6fc4cd7b18b4eadb2354699
- **transaction:** /builder/jobs/:id
- **turbopack:** True
- **url:** http://localhost:3001/builder/jobs/1295e65f-40af-432f-b47a-b15d2bd0b685
- **user:** ip:2403:5819:6434:0:a831:e6b:c39d:632a

## Exception

### Exception 1
**Type:** TypeError
**Value:** jsonPayload is not iterable

#### Stacktrace

```
 decode in app:///_next/static/chunks/node_modules_367f4daa._.js [Line 7048] (In app)
 _onConnMessage in app:///_next/static/chunks/node_modules_367f4daa._.js [Line 8738] (In app)
 _setupConnectionHandlers/this.conn.onmessage in app:///_next/static/chunks/node_modules_367f4daa._.js [Line 8791] (In app)
 EventHandlerNonNull*_setupConnectionHandlers in app:///_next/static/chunks/node_modules_367f4daa._.js [Line 8791] (In app)
 connect in app:///_next/static/chunks/node_modules_367f4daa._.js [Line 8468] (In app)
 subscribe in app:///_next/static/chunks/node_modules_367f4daa._.js [Line 7827] (In app)
 NotificationBell.useEffect in app:///_next/static/chunks/apps_web_src_c0fed515._.js [Line 6399] (In app)
 react_stack_bottom_frame in app:///_next/static/chunks/node_modules_next_dist_compiled_react-dom_1e674e59._.js [Line 14877] (In app)
 runWithFiberInDEV in app:///_next/static/chunks/node_modules_next_dist_compiled_react-dom_1e674e59._.js [Line 966] (In app)
 commitHookEffectListMount in app:///_next/static/chunks/node_modules_next_dist_compiled_react-dom_1e674e59._.js [Line 7267] (In app)
 commitHookPassiveMountEffects in app:///_next/static/chunks/node_modules_next_dist_compiled_react-dom_1e674e59._.js [Line 7302] (In app)
 commitPassiveMountOnFiber in app:///_next/static/chunks/node_modules_next_dist_compiled_react-dom_1e674e59._.js [Line 8697] (In app)
 recursivelyTraversePassiveMountEffects in app:///_next/static/chunks/node_modules_next_dist_compiled_react-dom_1e674e59._.js [Line 8684] (In app)
 commitPassiveMountOnFiber in app:///_next/static/chunks/node_modules_next_dist_compiled_react-dom_1e674e59._.js [Line 8758] (In app)
 recursivelyTraversePassiveMountEffects in app:///_next/static/chunks/node_modules_next_dist_compiled_react-dom_1e674e59._.js [Line 8684] (In app)
 commitPassiveMountOnFiber in app:///_next/static/chunks/node_modules_next_dist_compiled_react-dom_1e674e59._.js [Line 8758] (In app)
```
