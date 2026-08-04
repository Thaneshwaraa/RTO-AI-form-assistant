"use client";

/**
 * useApplication — a small React-Hooks store for the active application id.
 *
 * We persist the current application id in localStorage so the user can move
 * between the Upload → Chat → Review → Generate pages without losing context.
 */

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Application } from "@/lib/types";

const STORAGE_KEY = "rto_application_id";

export function getStoredAppId(): number | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  return raw ? Number(raw) : null;
}

export function setStoredAppId(id: number) {
  window.localStorage.setItem(STORAGE_KEY, String(id));
}

export function clearStoredAppId() {
  window.localStorage.removeItem(STORAGE_KEY);
}

export function useApplication() {
  const [appId, setAppId] = useState<number | null>(null);
  const [application, setApplication] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load the stored id once on mount.
  useEffect(() => {
    const id = getStoredAppId();
    setAppId(id);
    if (!id) {
      setLoading(false);
      return;
    }
    api
      .getApplication(id)
      .then(setApplication)
      .catch(() => setError("Could not load your application."))
      .finally(() => setLoading(false));
  }, []);

  /** Create a fresh draft application and remember it. */
  const start = useCallback(async () => {
    setLoading(true);
    const app = await api.createApplication();
    setStoredAppId(app.id);
    setAppId(app.id);
    setApplication(app);
    setLoading(false);
    return app;
  }, []);

  /** Load the sample application (for demos). */
  const seed = useCallback(async () => {
    setLoading(true);
    const app = await api.seedSample();
    setStoredAppId(app.id);
    setAppId(app.id);
    setApplication(app);
    setLoading(false);
    return app;
  }, []);

  /** Re-fetch the current application from the backend. */
  const refresh = useCallback(async () => {
    if (!appId) return null;
    const app = await api.getApplication(appId);
    setApplication(app);
    return app;
  }, [appId]);

  /** Persist partial edits and update local state. */
  const save = useCallback(
    async (patch: Partial<Application>) => {
      if (!appId) throw new Error("No active application");
      const app = await api.updateApplication(appId, patch);
      setApplication(app);
      return app;
    },
    [appId]
  );

  return {
    appId,
    application,
    loading,
    error,
    start,
    seed,
    refresh,
    save,
    setApplication,
  };
}
