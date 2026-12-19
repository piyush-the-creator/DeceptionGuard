"use client";

import { useCallback, useEffect, useState } from "react";

interface FetchState<T> {
  url: string | null;
  data: T | null;
  error: string | null;
}

export function useFetchData<T>(url: string | null) {
  const [state, setState] = useState<FetchState<T>>({
    url: null,
    data: null,
    error: null,
  });
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => {
    setState((prev) => ({ ...prev, url: null, error: null }));
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!url) return;
    let active = true;

    fetch(url, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setState({
            url,
            data: null,
            error: json?.error?.message ?? "Failed to load data.",
          });
          return;
        }
        setState({
          url,
          data: json as T,
          error: null,
        });
      })
      .catch(() => {
        if (active) {
          setState({
            url,
            data: null,
            error: "Network error while loading data.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [url, tick]);

  const loading = Boolean(url) && state.url !== url;
  const data = state.url === url ? state.data : null;
  const error = state.url === url ? state.error : null;

  return { data, loading, error, reload };
}
