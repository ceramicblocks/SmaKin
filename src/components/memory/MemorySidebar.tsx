"use client";

import { useEffect, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import type { MemoryChunk } from "@/lib/types/database";
import { ChunkCard } from "./ChunkCard";

const NARRATIVE_CONFIRMS = [
  "I won't remember this. Are you certain?",
  "This will be gone. No coming back.",
  "Once it's gone, I'll never know it was there.",
  "Are you sure? This is part of what I know about you.",
  "Deleting this changes who I think you are.",
];

function getNarrativeConfirm(): string {
  return NARRATIVE_CONFIRMS[Math.floor(Math.random() * NARRATIVE_CONFIRMS.length)];
}

interface MemorySidebarProps {
  chunks: MemoryChunk[];
  loading: boolean;
  onFetch: () => void;
  onAction: (chunkId: string, action: string, extra?: Record<string, unknown>) => Promise<unknown>;
  sessionId: string | null;
}

export function MemorySidebar({
  chunks,
  loading,
  onFetch,
  onAction,
  sessionId,
}: MemorySidebarProps) {
  useEffect(() => {
    if (sessionId) onFetch();
  }, [sessionId, onFetch]);

  const visibleChunks = chunks.filter(
    (c) => c.status !== "replaced"
  );

  const activeCount = chunks.filter((c) => c.status === "active").length;
  const deletedCount = chunks.filter((c) => c.status === "deleted").length;

  const handleDelete = useCallback(
    (id: string) => onAction(id, "start_delete"),
    [onAction]
  );
  const handleCancelDelete = useCallback(
    (id: string) => onAction(id, "cancel_delete"),
    [onAction]
  );
  const handleConfirmDelete = useCallback(
    (id: string) => onAction(id, "confirm_delete"),
    [onAction]
  );
  const handleFlagPromote = useCallback(
    (id: string) => onAction(id, "flag_promote"),
    [onAction]
  );
  const handleUnflagPromote = useCallback(
    (id: string) => onAction(id, "unflag_promote"),
    [onAction]
  );
  const handleReplace = useCallback(
    (id: string, newContent: string) =>
      onAction(id, "replace", { newContent }),
    [onAction]
  );

  return (
    <div className="w-80 border-l border-border flex flex-col h-full bg-background">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border">
        <h2 className="text-sm font-semibold text-foreground">Memory</h2>
        <p className="text-[10px] text-muted mt-0.5">
          {activeCount} active &middot; {deletedCount} forgotten
        </p>
      </div>

      {/* Chunk list */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loading && visibleChunks.length === 0 && (
          <p className="text-xs text-muted text-center py-8">
            Loading memories...
          </p>
        )}
        {!loading && visibleChunks.length === 0 && (
          <p className="text-xs text-muted text-center py-8">
            No memories yet. Start a conversation and I&apos;ll begin remembering.
          </p>
        )}
        <AnimatePresence mode="popLayout">
          {visibleChunks.map((chunk) => (
            <ChunkCard
              key={chunk.id}
              chunk={chunk}
              onDelete={handleDelete}
              onCancelDelete={handleCancelDelete}
              onConfirmDelete={handleConfirmDelete}
              onFlagPromote={handleFlagPromote}
              onUnflagPromote={handleUnflagPromote}
              onReplace={handleReplace}
              narrativeConfirm={
                chunk.status === "pending_delete"
                  ? getNarrativeConfirm()
                  : null
              }
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
