"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { MemoryChunk } from "@/lib/types/database";
import { ChunkCard } from "@/components/memory/ChunkCard";

interface ConsolidationOverlayProps {
  chunks: MemoryChunk[];
  sessionId: string;
  onAction: (chunkId: string, action: string, extra?: Record<string, unknown>) => Promise<unknown>;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConsolidationOverlay({
  chunks,
  sessionId,
  onAction,
  onConfirm,
  onCancel,
}: ConsolidationOverlayProps) {
  const [consolidating, setConsolidating] = useState(false);

  const sessionChunks = chunks.filter(
    (c) => c.session_id === sessionId && c.status !== "replaced"
  );
  const activeCount = sessionChunks.filter((c) => c.status === "active").length;
  const promoteFlaggedCount = sessionChunks.filter(
    (c) => c.promote_flagged
  ).length;

  const handleConfirm = useCallback(async () => {
    setConsolidating(true);
    try {
      await fetch("/api/consolidate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      onConfirm();
    } catch {
      setConsolidating(false);
    }
  }, [sessionId, onConfirm]);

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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex flex-col"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            Session Complete
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Here&apos;s what I&apos;m carrying forward. Edit before we close.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onCancel}
            disabled={consolidating}
            className="px-4 py-2 text-sm text-muted hover:text-foreground border border-border rounded-lg transition-colors disabled:opacity-50"
          >
            Keep talking
          </button>
          <button
            onClick={handleConfirm}
            disabled={consolidating}
            className="px-4 py-2 text-sm bg-gold text-background font-medium rounded-lg hover:bg-gold/90 transition-colors disabled:opacity-50"
          >
            {consolidating ? (
              <span className="flex items-center gap-2">
                <span className="inline-block w-3 h-3 border-2 border-background/30 border-t-background rounded-full animate-spin" />
                Consolidating...
              </span>
            ) : (
              `Close session${promoteFlaggedCount > 0 ? ` (${promoteFlaggedCount} to promote)` : ""}`
            )}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="px-6 py-3 border-b border-border/50 flex gap-6">
        <div className="text-center">
          <p className="text-lg font-bold text-foreground">{activeCount}</p>
          <p className="text-[10px] text-muted">Active</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold text-gold">{promoteFlaggedCount}</p>
          <p className="text-[10px] text-muted">Flagged for promotion</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold text-danger">
            {sessionChunks.filter((c) => c.status === "deleted").length}
          </p>
          <p className="text-[10px] text-muted">Forgotten</p>
        </div>
      </div>

      {/* Chunk grid */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-2xl mx-auto space-y-2">
          <AnimatePresence mode="popLayout">
            {sessionChunks.map((chunk) => (
              <ChunkCard
                key={chunk.id}
                chunk={chunk}
                onDelete={handleDelete}
                onCancelDelete={handleCancelDelete}
                onConfirmDelete={handleConfirmDelete}
                onFlagPromote={handleFlagPromote}
                onUnflagPromote={handleUnflagPromote}
                onReplace={handleReplace}
              />
            ))}
          </AnimatePresence>
          {sessionChunks.length === 0 && (
            <p className="text-center text-sm text-muted py-8">
              No memories from this session.
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
