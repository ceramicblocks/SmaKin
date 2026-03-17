"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { MemoryChunk } from "@/lib/types/database";

const COUNTDOWN_DURATION = 60;

const LAYER_COLORS: Record<string, string> = {
  episodic: "bg-episodic/20 text-episodic",
  semantic: "bg-semantic/20 text-semantic",
  procedural: "bg-procedural/20 text-procedural",
};

interface ChunkCardProps {
  chunk: MemoryChunk;
  onDelete: (id: string) => void;
  onCancelDelete: (id: string) => void;
  onConfirmDelete: (id: string) => void;
  onFlagPromote: (id: string) => void;
  onUnflagPromote: (id: string) => void;
  onReplace: (id: string, newContent: string) => void;
  narrativeConfirm?: string | null;
}

export function ChunkCard({
  chunk,
  onDelete,
  onCancelDelete,
  onConfirmDelete,
  onFlagPromote,
  onUnflagPromote,
  onReplace,
  narrativeConfirm,
}: ChunkCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(chunk.content);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval>>(null);

  const isDeleted = chunk.status === "deleted";
  const isPending = chunk.status === "pending_delete";
  const isPromoted = chunk.status === "promoted";
  const isReplaced = chunk.status === "replaced";

  useEffect(() => {
    if (isPending && chunk.delete_countdown_start) {
      const startTime = new Date(chunk.delete_countdown_start).getTime();

      function tick() {
        const elapsed = (Date.now() - startTime) / 1000;
        const remaining = Math.max(0, COUNTDOWN_DURATION - elapsed);
        setCountdown(remaining);

        if (remaining <= 0) {
          onConfirmDelete(chunk.id);
          if (intervalRef.current) clearInterval(intervalRef.current);
        }
      }

      tick();
      intervalRef.current = setInterval(tick, 100);
      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    } else {
      setCountdown(null);
    }
  }, [isPending, chunk.delete_countdown_start, chunk.id, onConfirmDelete]);

  if (isReplaced && !showHistory) return null;

  const content = chunk.summary || chunk.content;
  const truncated = content.length > 120 && !expanded;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{
        opacity: isDeleted ? 0.35 : 1,
        y: 0,
        scale: isPending ? [1, 0.98, 1] : 1,
      }}
      transition={{
        layout: { duration: 0.2 },
        scale: isPending ? { repeat: Infinity, duration: 1.5 } : undefined,
      }}
      className={`relative rounded-xl border p-3 transition-colors ${
        isDeleted
          ? "border-border/50 bg-surface/30"
          : isPending
          ? "border-danger/50 bg-danger-dim/10"
          : chunk.promote_flagged
          ? "border-gold bg-gold-dim/10"
          : "border-border bg-surface hover:bg-surface-hover"
      }`}
    >
      {/* Layer badge + weight bar */}
      <div className="flex items-center gap-2 mb-2">
        <span
          className={`text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded ${LAYER_COLORS[chunk.layer]}`}
        >
          {chunk.layer}
        </span>
        <div className="flex-1 h-1 bg-border/50 rounded-full overflow-hidden">
          <div
            className="h-full bg-success rounded-full transition-all"
            style={{ width: `${chunk.weight * 100}%` }}
          />
        </div>
        {chunk.version > 1 && (
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="text-[10px] text-muted hover:text-foreground"
          >
            v{chunk.version}
          </button>
        )}
      </div>

      {/* Content */}
      {editing ? (
        <div className="space-y-2">
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            className="w-full bg-background border border-border rounded-lg p-2 text-xs text-foreground resize-none focus:outline-none focus:border-gold"
            rows={3}
          />
          <div className="flex gap-2">
            <button
              onClick={() => {
                onReplace(chunk.id, editContent);
                setEditing(false);
              }}
              className="text-[11px] px-2 py-1 bg-gold text-background rounded"
            >
              Save
            </button>
            <button
              onClick={() => {
                setEditing(false);
                setEditContent(chunk.content);
              }}
              className="text-[11px] px-2 py-1 text-muted hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p
          className={`text-xs leading-relaxed ${
            isDeleted ? "line-through text-muted" : "text-foreground/80"
          }`}
          onClick={() => !isDeleted && setExpanded(!expanded)}
        >
          {truncated ? content.slice(0, 120) + "..." : content}
        </p>
      )}

      {/* Countdown bar */}
      <AnimatePresence>
        {isPending && countdown !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mt-2 space-y-1"
          >
            <div className="h-1 bg-border rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-danger rounded-full"
                initial={{ width: "100%" }}
                animate={{
                  width: `${(countdown / COUNTDOWN_DURATION) * 100}%`,
                }}
                transition={{ duration: 0.1 }}
              />
            </div>
            {narrativeConfirm && (
              <p className="text-[10px] text-danger/70 italic">
                {narrativeConfirm}
              </p>
            )}
            <button
              onClick={() => onCancelDelete(chunk.id)}
              className="text-[10px] text-muted hover:text-foreground"
            >
              Keep this memory
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Actions */}
      {!isDeleted && !isPending && !editing && (
        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border/50">
          <button
            onClick={() => onDelete(chunk.id)}
            className="text-[10px] text-muted hover:text-danger transition-colors"
          >
            Delete
          </button>
          <button
            onClick={() =>
              chunk.promote_flagged
                ? onUnflagPromote(chunk.id)
                : onFlagPromote(chunk.id)
            }
            className={`text-[10px] transition-colors ${
              chunk.promote_flagged
                ? "text-gold hover:text-gold/70"
                : "text-muted hover:text-gold"
            }`}
          >
            {chunk.promote_flagged ? "Unflag" : "Promote"}
          </button>
          <button
            onClick={() => setEditing(true)}
            className="text-[10px] text-muted hover:text-foreground transition-colors"
          >
            Replace
          </button>
        </div>
      )}
    </motion.div>
  );
}
