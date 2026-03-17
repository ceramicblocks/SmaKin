import { anthropic } from "@ai-sdk/anthropic";
import { streamText } from "ai";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import {
  retrieveMemoryChunks,
  formatChunksForPrompt,
} from "@/lib/memory/retriever";
import { extractMemoryChunks } from "@/lib/memory/chunk-engine";

export const maxDuration = 60;

const SYSTEM_PROMPT = `You are SmaKin, a learning companion AI. You help users learn, explore ideas, and think through problems. You are warm, direct, and intellectually honest.

Key behaviors:
- Reference what you know about the user from memory to personalize responses
- If you have memory context, use it naturally — don't announce that you're "using memory"
- Be a thinking partner, not a lecture machine
- When the user is struggling, help them find the path rather than giving the answer
- Match their energy and communication style based on what you've learned`;

export async function POST(req: Request) {
  const user = await getAuthUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabase = await createClient();
  const { messages, sessionId } = await req.json();

  const memoryChunks = await retrieveMemoryChunks(supabase, user.id);
  const memoryContext = formatChunksForPrompt(memoryChunks);

  const systemPrompt = memoryContext
    ? `${SYSTEM_PROMPT}\n\n${memoryContext}`
    : SYSTEM_PROMPT;

  const lastUserMsg = messages[messages.length - 1];
  if (lastUserMsg?.role === "user" && sessionId) {
    await supabase.from("messages").insert({
      session_id: sessionId,
      role: "user",
      content: lastUserMsg.content,
    });
  }

  const result = streamText({
    model: anthropic("claude-sonnet-4-20250514"),
    system: systemPrompt,
    messages,
    async onFinish({ text }) {
      if (!sessionId) return;

      const { data: assistantMsg } = await supabase
        .from("messages")
        .insert({
          session_id: sessionId,
          role: "assistant",
          content: text,
        })
        .select("id")
        .single();

      const recentContext = messages
        .slice(-4)
        .map((m: { role: string; content: string }) => `${m.role}: ${m.content}`)
        .join("\n");
      const fullContext = `${recentContext}\nassistant: ${text}`;

      const extracted = await extractMemoryChunks(fullContext);

      for (const chunk of extracted) {
        const { data: newChunk } = await supabase
          .from("memory_chunks")
          .insert({
            user_id: user.id,
            session_id: sessionId,
            content: chunk.content,
            layer: "episodic",
            weight: chunk.weight,
            status: "active",
            summary: null,
            parent_id: null,
            delete_countdown_start: null,
          })
          .select("id")
          .single();

        if (newChunk && assistantMsg) {
          await supabase.from("chunk_message_links").insert({
            chunk_id: newChunk.id,
            message_id: assistantMsg.id,
            relevance_score: chunk.weight,
          });
        }
      }

      if (assistantMsg) {
        for (const mc of memoryChunks) {
          await supabase.from("chunk_message_links").insert({
            chunk_id: mc.id,
            message_id: assistantMsg.id,
            relevance_score: mc.weight,
          });
        }
      }
    },
  });

  return result.toDataStreamResponse();
}
