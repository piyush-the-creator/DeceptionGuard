"use client";

import { useCallback, useEffect, useState } from "react";

export function useFetchData<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(url));
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!url) return;
    let active = true;

    fetch(url)
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(json?.error?.message ?? "Failed to load data.");
          return;
        }
        setError(null);
        setData(json as T);
      })
      .catch(() => {
        if (active) {
          setError("Network error while loading data.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [url, tick]);

  return { data, loading, error, reload };
}
