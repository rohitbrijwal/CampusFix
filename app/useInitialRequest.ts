"use client";

import { useEffect, useEffectEvent } from "react";

// Defer the first request until the mount is committed. A Strict Mode
// teardown or a fast tab change can cancel it before any network work.
export function useInitialRequest(request: () => Promise<unknown>, view = "") {
  const start = useEffectEvent(request);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void start();
    });
    return () => { cancelled = true; };
  }, [view]);
}
