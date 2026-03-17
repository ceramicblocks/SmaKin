"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { MemoryChunk } from "@/lib/types/database";

const MAX_SMACKS = 10;

interface SmackModeProps {
  chunks: MemoryChunk[];
  onSmackDelete: (id: string) => Promise<unknown>;
  onExit: () => void;
}

export function SmackMode({ chunks, onSmackDelete, onExit }: SmackModeProps) {
  const [smackCount, setSmackCount] = useState(0);
  const [destroyedIds, setDestroyedIds] = useState<Set<string>>(new Set());
  const [repairing, setRepairing] = useState(false);

  const activeChunks = chunks.filter(
    (c) => c.status === "active" && !destroyedIds.has(c.id)
  );
  const atCap = smackCount >= MAX_SMACKS;

  const handleSmack = useCallback(
    async (id: string) => {
      if (atCap) return;
      setDestroyedIds((prev) => new Set(prev).add(id));
      setSmackCount((prev) => prev + 1);
      await onSmackDelete(id);
    },
    [atCap, onSmackDelete]
  );

  const handleExit = useCallback(() => {
    if (destroyedIds.size > 0) {
      setRepairing(true);
      setTimeout(() => {
        setRepairing(false);
        onExit();
      }, 2000);
    } else {
      onExit();
    }
  }, [destroyedIds.size, onExit]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-background flex flex-col"
    >
      {/* SmaKin repair overlay */}
      <AnimatePresence>
        {repairing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-60 flex items-center justify-center bg-background/90"
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center space-y-4"
            >
              <motion.div
                animate={{
                  boxShadow: [
                    "0 0 20px rgba(201, 168, 76, 0.3)",
                    "0 0 60px rgba(201, 168, 76, 0.6)",
                    "0 0 20px rgba(201, 168, 76, 0.3)",
                  ],
                }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                className="w-24 h-24 rounded-full bg-gold/20 flex items-center justify-center mx-auto"
              >
                <span className="text-3xl font-bold text-gold">SK</span>
              </motion.div>
              <p className="text-gold text-sm">
                Filling the cracks with gold...
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="px-6 py-4 border-b border-danger/20 flex items-center justify-between bg-danger-dim/5">
        <div>
          <h2 className="text-lg font-bold text-danger">Break Something</h2>
          <p className="text-xs text-muted">
            {smackCount}/{MAX_SMACKS} destroyed &middot;{" "}
            {activeChunks.length} remaining
          </p>
        </div>
        <button
          onClick={handleExit}
          className="px-4 py-2 text-sm bg-surface border border-border rounded-lg hover:bg-surface-hover transition-colors"
        >
          {destroyedIds.size > 0 ? "Repair & Exit" : "Exit"}
        </button>
      </div>

      {/* Chunk grid */}
      <div className="flex-1 overflow-y-auto p-6">
        {atCap && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center text-sm text-muted mb-6"
          >
            You&apos;ve hit the cap. Take a breath.
          </motion.p>
        )}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 max-w-3xl mx-auto">
          <AnimatePresence mode="popLayout">
            {activeChunks.map((chunk) => (
              <motion.button
                key={chunk.id}
                layout
                exit={{
                  scale: 0,
                  opacity: 0,
                  rotate: Math.random() * 30 - 15,
                  filter: "blur(8px)",
                  transition: { duration: 0.4 },
                }}
                onClick={() => handleSmack(chunk.id)}
                disabled={atCap}
                className={`relative p-4 rounded-xl border text-left transition-all ${
                  atCap
                    ? "border-border bg-surface opacity-50 cursor-not-allowed"
                    : "border-danger/30 bg-surface hover:bg-danger-dim/20 hover:border-danger/60 hover:scale-[1.02] active:scale-95 cursor-pointer"
                }`}
              >
                <span
                  className={`text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded ${
                    chunk.layer === "episodic"
                      ? "bg-episodic/20 text-episodic"
                      : chunk.layer === "semantic"
                      ? "bg-semantic/20 text-semantic"
                      : "bg-procedural/20 text-procedural"
                  }`}
                >
                  {chunk.layer}
                </span>
                <p className="text-xs text-foreground/80 mt-2 line-clamp-4">
                  {chunk.content}
                </p>
                <div className="mt-2 h-1 bg-border/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-danger/70 rounded-full"
                    style={{ width: `${chunk.weight * 100}%` }}
                  />
                </div>
              </motion.button>
            ))}
          </AnimatePresence>
        </div>

        {activeChunks.length === 0 && !repairing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-16 space-y-4"
          >
            <p className="text-muted text-sm">
              Everything is gone. I don&apos;t know who you are anymore.
            </p>
            <button
              onClick={handleExit}
              className="px-6 py-2 text-sm bg-gold text-background rounded-lg hover:bg-gold/90 transition-colors"
            >
              Start over
            </button>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
