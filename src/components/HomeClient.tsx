"use client";

import { useEffect, useState, useCallback } from "react";
import { useChat } from "ai/react";
import { AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { useMemory } from "@/lib/hooks/use-memory";
import { DEV_BYPASS_AUTH, DEV_USER_ID } from "@/lib/dev";
import { ChatMessages } from "@/components/chat/ChatMessages";
import { ChatInput } from "@/components/chat/ChatInput";
import { MemorySidebar } from "@/components/memory/MemorySidebar";
import { SmackMode } from "@/components/smack/SmackMode";
import { ConsolidationOverlay } from "@/components/consolidation/ConsolidationOverlay";
import type { Session } from "@/lib/types/database";

export default function HomeClient() {
  const [session, setSession] = useState<Session | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [showSmack, setShowSmack] = useState(false);
  const [showConsolidation, setShowConsolidation] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [user, setUser] = useState<{ id: string } | null>(null);

  const supabase = createClient();

  const {
    chunks,
    loading: chunksLoading,
    fetchChunks,
    fetchAllChunks,
    performAction,
  } = useMemory(session?.id ?? null);

  const { messages, isLoading, append, setMessages } = useChat({
    api: "/api/chat",
    body: { sessionId: session?.id },
    onFinish() {
      setTimeout(() => fetchChunks(), 1500);
    },
  });

  useEffect(() => {
    if (DEV_BYPASS_AUTH) {
      setUser({ id: DEV_USER_ID });
      return;
    }
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setUser({ id: user.id });
    });
  }, [supabase.auth]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/sessions")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setSessions(data);
      });
  }, [user]);

  const createSession = useCallback(async () => {
    const res = await fetch("/api/sessions", { method: "POST" });
    const data = await res.json();
    if (data.id) {
      setSession(data);
      setSessions((prev) => [data, ...prev]);
      setMessages([]);
    }
  }, [setMessages]);

  const loadSession = useCallback(
    async (s: Session) => {
      setSession(s);
      setMessages([]);
      // Could load messages from DB here, keeping simple for MVP
    },
    [setMessages]
  );

  const handleSend = useCallback(
    (content: string) => {
      if (!session) {
        fetch("/api/sessions", { method: "POST" })
          .then((r) => r.json())
          .then((data) => {
            if (data.id) {
              setSession(data);
              setSessions((prev) => [data, ...prev]);
              append({ role: "user", content });
            }
          });
      } else {
        append({ role: "user", content });
      }
    },
    [session, append]
  );

  const handleSmackDelete = useCallback(
    async (id: string) => {
      await performAction(id, "smack_delete");
    },
    [performAction]
  );

  const handleConsolidationConfirm = useCallback(() => {
    setShowConsolidation(false);
    setSession(null);
    setMessages([]);
    fetch("/api/sessions")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setSessions(data);
      });
  }, [setMessages]);

  const handleEndSession = useCallback(() => {
    if (session) {
      fetchChunks();
      setShowConsolidation(true);
    }
  }, [session, fetchChunks]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted text-sm">Loading...</p>
      </div>
    );
  }

  return (
    <div className="h-screen flex overflow-hidden">
      {/* Session list sidebar */}
      <div className="w-56 border-r border-border flex flex-col bg-surface/30 shrink-0">
        <div className="p-3 border-b border-border">
          <button
            onClick={createSession}
            className="w-full py-2 text-sm bg-gold text-background font-medium rounded-lg hover:bg-gold/90 transition-colors"
          >
            New session
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {sessions.map((s) => (
            <button
              key={s.id}
              onClick={() => loadSession(s)}
              className={`w-full text-left px-3 py-2.5 text-xs border-b border-border/50 transition-colors ${
                session?.id === s.id
                  ? "bg-surface-hover text-foreground"
                  : "text-muted hover:text-foreground hover:bg-surface"
              }`}
            >
              <span className="block truncate">
                {s.title || "Untitled session"}
              </span>
              <span className="block text-[10px] text-muted/70 mt-0.5">
                {new Date(s.created_at).toLocaleDateString()}
                {s.closed_at && " · closed"}
              </span>
            </button>
          ))}
        </div>
        <div className="p-3 border-t border-border space-y-1.5">
          {session && !session.closed_at && (
            <button
              onClick={handleEndSession}
              className="w-full py-1.5 text-[11px] text-muted hover:text-foreground border border-border rounded-lg transition-colors"
            >
              End session
            </button>
          )}
          <button
            onClick={() => {
              fetchAllChunks();
              setShowSmack(true);
            }}
            className="w-full py-1.5 text-[11px] text-danger hover:text-danger/80 border border-danger/30 rounded-lg transition-colors"
          >
            Break something
          </button>
          <button
            onClick={() => supabase.auth.signOut().then(() => window.location.reload())}
            className="w-full py-1.5 text-[11px] text-muted hover:text-foreground transition-colors"
          >
            Sign out
          </button>
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <div className="h-12 border-b border-border flex items-center justify-between px-4 shrink-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold">
              <span className="text-gold">Sma</span>Kin
            </h1>
            {session && (
              <span className="text-[10px] text-muted">
                {session.title || "Untitled"}
              </span>
            )}
          </div>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-xs text-muted hover:text-foreground transition-colors"
          >
            {sidebarOpen ? "Hide memory" : "Show memory"}
          </button>
        </div>

        <div className="flex-1 flex flex-col min-h-0">
          <ChatMessages messages={messages} />
          <ChatInput
            onSubmit={handleSend}
            isLoading={isLoading}
            disabled={session?.closed_at != null}
          />
        </div>
      </div>

      {/* Memory sidebar */}
      {sidebarOpen && (
        <MemorySidebar
          chunks={chunks}
          loading={chunksLoading}
          onFetch={fetchChunks}
          onAction={performAction}
          sessionId={session?.id ?? null}
        />
      )}

      {/* Smack mode */}
      <AnimatePresence>
        {showSmack && (
          <SmackMode
            chunks={chunks}
            onSmackDelete={handleSmackDelete}
            onExit={() => {
              setShowSmack(false);
              if (session) fetchChunks();
            }}
          />
        )}
      </AnimatePresence>

      {/* Consolidation overlay */}
      <AnimatePresence>
        {showConsolidation && session && (
          <ConsolidationOverlay
            chunks={chunks}
            sessionId={session.id}
            onAction={performAction}
            onConfirm={handleConsolidationConfirm}
            onCancel={() => setShowConsolidation(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
