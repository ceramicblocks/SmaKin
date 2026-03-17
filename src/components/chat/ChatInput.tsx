"use client";

import { useState, useRef, useEffect } from "react";

interface ChatInputProps {
  onSubmit: (message: string) => void;
  isLoading: boolean;
  disabled?: boolean;
}

export function ChatInput({ onSubmit, isLoading, disabled }: ChatInputProps) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height =
        Math.min(textareaRef.current.scrollHeight, 200) + "px";
    }
  }, [input]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || isLoading || disabled) return;
    onSubmit(input.trim());
    setInput("");
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border-t border-border px-4 py-3 flex gap-3 items-end"
    >
      <textarea
        ref={textareaRef}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Say something..."
        disabled={disabled}
        rows={1}
        className="flex-1 resize-none bg-surface border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-gold transition-colors disabled:opacity-50"
      />
      <button
        type="submit"
        disabled={!input.trim() || isLoading || disabled}
        className="h-[46px] px-5 bg-gold text-background font-medium text-sm rounded-xl hover:bg-gold/90 disabled:opacity-30 disabled:cursor-not-allowed transition-colors shrink-0"
      >
        {isLoading ? (
          <span className="inline-block w-4 h-4 border-2 border-background/30 border-t-background rounded-full animate-spin" />
        ) : (
          "Send"
        )}
      </button>
    </form>
  );
}
