"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

/** Load a path from the API; `pollMs` re-fetches while `keepPolling` returns true. */
export function useApi<T>(path: string, keepPolling?: (data: T) => boolean, pollMs = 2000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const next = await api<T>(path);
        if (!live) return;
        setData(next);
        setError(null);
        if (keepPolling?.(next)) timer = setTimeout(load, pollMs);
      } catch (err) {
        if (live) setError(err instanceof Error ? err.message : String(err));
      }
    }
    void load();
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // keepPolling is a module-level function in every caller.
  }, [path, pollMs, version]); // eslint-disable-line react-hooks/exhaustive-deps

  return { data, error, reload };
}
