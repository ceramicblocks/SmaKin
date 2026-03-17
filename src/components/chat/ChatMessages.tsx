"use client";

import { useEffect, useRef } from "react";
import type { Message } from "ai";

export function ChatMessages({ messages }: { messages: Message[] }) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="text-2xl font-bold">
            <span className="text-gold">Sma</span>Kin
          </p>
          <p className="text-muted text-sm max-w-xs">
            Start a conversation. I&apos;ll remember what matters — and forget what you tell me to.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6">
      {messages.map((message) => (
        <div
          key={message.id}
          className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
        >
          <div
            className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
              message.role === "user"
                ? "bg-surface-hover text-foreground rounded-br-md"
                : "bg-surface text-foreground rounded-bl-md border border-border"
            }`}
          >
            {message.content}
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
