import type { MemoryChunk } from "@/lib/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";

const TOKEN_BUDGET = 20000;
const CHARS_PER_TOKEN = 4;
const CHAR_BUDGET = TOKEN_BUDGET * CHARS_PER_TOKEN;

/**
 * Retrieves active memory chunks for a user using the two-phase strategy:
 * Phase 1: Load all chunks into context while they fit in the token budget.
 * Phase 2: pgvector similarity search (future — once a user exceeds threshold).
 *
 * Returns chunks ordered for injection: highest relevance at top and bottom,
 * lowest in the middle (mitigates "Lost in the Middle" degradation).
 */
export async function retrieveMemoryChunks(
  supabase: SupabaseClient,
  userId: string
): Promise<MemoryChunk[]> {
  const { data: chunks, error } = await supabase
    .from("memory_chunks")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("weight", { ascending: false })
    .order("created_at", { ascending: false });

  if (error || !chunks) return [];

  const typedChunks = chunks as MemoryChunk[];
  const totalChars = typedChunks.reduce((sum, c) => sum + c.content.length, 0);

  if (totalChars <= CHAR_BUDGET) {
    return orderForInjection(typedChunks);
  }

  let charCount = 0;
  const selected: MemoryChunk[] = [];
  for (const chunk of typedChunks) {
    if (charCount + chunk.content.length > CHAR_BUDGET) break;
    selected.push(chunk);
    charCount += chunk.content.length;
  }

  return orderForInjection(selected);
}

/**
 * Orders chunks so highest-relevance items are at the top and bottom
 * of the injected block, with lowest-relevance in the middle.
 */
function orderForInjection(chunks: MemoryChunk[]): MemoryChunk[] {
  if (chunks.length <= 2) return chunks;

  const sorted = [...chunks].sort((a, b) => b.weight - a.weight);
  const top: MemoryChunk[] = [];
  const bottom: MemoryChunk[] = [];

  for (let i = 0; i < sorted.length; i++) {
    if (i % 2 === 0) {
      top.push(sorted[i]);
    } else {
      bottom.unshift(sorted[i]);
    }
  }

  return [...top, ...bottom];
}

export function formatChunksForPrompt(chunks: MemoryChunk[]): string {
  if (chunks.length === 0) return "";

  const lines = chunks.map((c, i) => {
    const layerTag = c.layer.toUpperCase();
    const content = c.summary || c.content;
    return `[${layerTag} #${i + 1} | weight: ${c.weight.toFixed(2)}] ${content}`;
  });

  return [
    "<memory_context>",
    "The following are memory chunks about the user. Use them to personalize your response.",
    "",
    ...lines,
    "</memory_context>",
  ].join("\n");
}
