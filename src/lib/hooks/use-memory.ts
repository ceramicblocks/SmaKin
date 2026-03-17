"use client";

import { useState, useCallback } from "react";
import type { MemoryChunk } from "@/lib/types/database";

export function useMemory(sessionId: string | null) {
  const [chunks, setChunks] = useState<MemoryChunk[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchChunks = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    const params = new URLSearchParams();
    if (sessionId) params.set("sessionId", sessionId);
    const res = await fetch(`/api/memory?${params}`);
    if (res.ok) {
      const data = await res.json();
      setChunks(data);
    }
    setLoading(false);
  }, [sessionId]);

  const fetchAllChunks = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/memory");
    if (res.ok) {
      const data = await res.json();
      setChunks(data);
    }
    setLoading(false);
  }, []);

  const performAction = useCallback(
    async (chunkId: string, action: string, extra?: Record<string, unknown>) => {
      const res = await fetch(`/api/memory/${chunkId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });

      if (!res.ok) return null;
      const result = await res.json();

      setChunks((prev) => {
        if (action === "replace" && result.id) {
          return [result, ...prev.map((c) =>
            c.id === chunkId ? { ...c, status: "replaced" as const } : c
          )];
        }
        if (action === "start_delete") {
          return prev.map((c) =>
            c.id === chunkId
              ? { ...c, status: "pending_delete" as const, delete_countdown_start: new Date().toISOString() }
              : c
          );
        }
        if (action === "cancel_delete") {
          return prev.map((c) =>
            c.id === chunkId
              ? { ...c, status: "active" as const, delete_countdown_start: null }
              : c
          );
        }
        if (action === "confirm_delete" || action === "smack_delete") {
          return prev.map((c) =>
            c.id === chunkId
              ? { ...c, status: "deleted" as const, deleted_at: new Date().toISOString() }
              : c
          );
        }
        if (action === "flag_promote") {
          return prev.map((c) =>
            c.id === chunkId ? { ...c, promote_flagged: true } : c
          );
        }
        if (action === "unflag_promote") {
          return prev.map((c) =>
            c.id === chunkId ? { ...c, promote_flagged: false } : c
          );
        }
        return prev;
      });

      return result;
    },
    []
  );

  return { chunks, loading, fetchChunks, fetchAllChunks, performAction, setChunks };
}
