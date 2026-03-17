import { anthropic } from "@ai-sdk/anthropic";
import { generateObject } from "ai";
import { z } from "zod";

const chunkSchema = z.object({
  chunks: z.array(
    z.object({
      content: z.string().describe("The memory content to store"),
      weight: z
        .number()
        .min(0)
        .max(1)
        .describe("Importance/relevance score from 0.0 to 1.0"),
      category: z
        .enum(["fact", "preference", "insight", "emotional"])
        .describe("What type of memory this is"),
    })
  ).describe("0-3 candidate memory chunks extracted from this exchange"),
});

export type ExtractedChunk = z.infer<typeof chunkSchema>["chunks"][number];

const EXTRACTION_PROMPT = `You are a memory extraction engine for SmaKin, a learning companion.
Analyze the latest exchange and extract 0-3 memory chunks worth remembering about the user.

Rules:
- Only extract genuinely useful information, not conversational filler
- Facts: concrete info about the user (name, school, field, goals)
- Preferences: how they like to learn, communicate, think
- Insights: key realizations or understanding moments from the conversation
- Emotional: significant emotional states tied to topics (frustration, excitement, confusion)
- Weight 0.8-1.0: core identity facts, strong preferences
- Weight 0.5-0.7: useful context, moderate relevance
- Weight 0.2-0.4: minor details, low-signal observations
- Return an empty array if nothing worth remembering was said
- Never extract the AI's own statements as memories — only the user's`;

export async function extractMemoryChunks(
  conversationContext: string
): Promise<ExtractedChunk[]> {
  try {
    const result = await generateObject({
      model: anthropic("claude-sonnet-4-20250514"),
      schema: chunkSchema,
      prompt: `${EXTRACTION_PROMPT}\n\n<conversation>\n${conversationContext}\n</conversation>`,
    });

    const object = result.object as z.infer<typeof chunkSchema>;
    return object.chunks;
  } catch {
    return [];
  }
}

const CONSOLIDATION_PROMPT = `You are a memory consolidation engine for SmaKin.
You are given episodic memory chunks that the user has flagged for promotion to semantic memory.
Distill each into a concise, durable insight — the kind of knowledge that stays useful across many conversations.

Rules:
- Strip temporal/situational details, keep the transferable principle
- Be concise: one or two sentences max per chunk
- Preserve the user's voice where possible
- If a chunk is already semantic/abstract enough, just refine the phrasing`;

export async function batchPromoteChunks(
  chunks: { id: string; content: string }[]
): Promise<{ id: string; summary: string }[]> {
  if (chunks.length === 0) return [];

  const chunkList = chunks
    .map((c, i) => `[${i + 1}] (id: ${c.id}) ${c.content}`)
    .join("\n");

  const consolidationSchema = z.object({
    summaries: z.array(
      z.object({
        id: z.string(),
        summary: z.string(),
      })
    ),
  });

  try {
    const result = await generateObject({
      model: anthropic("claude-sonnet-4-20250514"),
      schema: consolidationSchema,
      prompt: `${CONSOLIDATION_PROMPT}\n\nChunks to distill:\n${chunkList}`,
    });

    const object = result.object as z.infer<typeof consolidationSchema>;
    return object.summaries;
  } catch {
    return [];
  }
}
