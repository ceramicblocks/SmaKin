import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { batchPromoteChunks } from "@/lib/memory/chunk-engine";

export async function POST(req: Request) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createClient();
  const { sessionId } = await req.json();
  if (!sessionId)
    return NextResponse.json({ error: "sessionId required" }, { status: 400 });

  const { data: flagged } = await supabase
    .from("memory_chunks")
    .select("id, content")
    .eq("user_id", user.id)
    .eq("promote_flagged", true)
    .eq("status", "active");

  if (flagged && flagged.length > 0) {
    const summaries = await batchPromoteChunks(flagged);

    for (const { id, summary } of summaries) {
      await supabase
        .from("memory_chunks")
        .update({
          layer: "semantic",
          summary,
          status: "promoted",
          weight: Math.min(1.0, 0.8),
          promote_flagged: false,
        })
        .eq("id", id)
        .eq("user_id", user.id);
    }
  }

  const { data: sessionMessages } = await supabase
    .from("messages")
    .select("role, content")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true })
    .limit(50);

  if (sessionMessages && sessionMessages.length > 0) {
    const { generateText } = await import("ai");
    const { anthropic } = await import("@ai-sdk/anthropic");

    const conversationText = sessionMessages
      .map((m) => `${m.role}: ${m.content}`)
      .join("\n");

    const { text: sessionSummary } = await generateText({
      model: anthropic("claude-sonnet-4-20250514"),
      prompt: `Summarize this learning session in 2-3 sentences. Focus on what was discussed, what the user learned or struggled with, and any key decisions made.\n\n${conversationText}`,
    });

    await supabase.from("memory_chunks").insert({
      user_id: user.id,
      session_id: sessionId,
      content: sessionSummary,
      summary: null,
      layer: "semantic",
      weight: 0.7,
      status: "active",
      parent_id: null,
      delete_countdown_start: null,
    });
  }

  await supabase
    .from("sessions")
    .update({ closed_at: new Date().toISOString() })
    .eq("id", sessionId)
    .eq("user_id", user.id);

  return NextResponse.json({ success: true });
}
