import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createClient();
  const { id } = await params;
  const body = await req.json();
  const { action } = body;

  switch (action) {
    case "start_delete": {
      const { error } = await supabase
        .from("memory_chunks")
        .update({
          status: "pending_delete",
          delete_countdown_start: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("user_id", user.id);

      if (error)
        return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "pending_delete" });
    }

    case "cancel_delete": {
      const { error } = await supabase
        .from("memory_chunks")
        .update({
          status: "active",
          delete_countdown_start: null,
        })
        .eq("id", id)
        .eq("user_id", user.id)
        .eq("status", "pending_delete");

      if (error)
        return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "active" });
    }

    case "confirm_delete": {
      const { error } = await supabase
        .from("memory_chunks")
        .update({
          status: "deleted",
          deleted_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("user_id", user.id);

      if (error)
        return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "deleted" });
    }

    case "smack_delete": {
      const { error } = await supabase
        .from("memory_chunks")
        .update({
          status: "deleted",
          deleted_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("user_id", user.id)
        .eq("status", "active");

      if (error)
        return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "deleted" });
    }

    case "flag_promote": {
      const { error } = await supabase
        .from("memory_chunks")
        .update({ promote_flagged: true })
        .eq("id", id)
        .eq("user_id", user.id);

      if (error)
        return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "flagged" });
    }

    case "unflag_promote": {
      const { error } = await supabase
        .from("memory_chunks")
        .update({ promote_flagged: false })
        .eq("id", id)
        .eq("user_id", user.id);

      if (error)
        return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "unflagged" });
    }

    case "replace": {
      const { newContent } = body;
      if (!newContent)
        return NextResponse.json(
          { error: "newContent is required" },
          { status: 400 }
        );

      const { data: current, error: fetchErr } = await supabase
        .from("memory_chunks")
        .select("*")
        .eq("id", id)
        .eq("user_id", user.id)
        .single();

      if (fetchErr || !current)
        return NextResponse.json({ error: "Chunk not found" }, { status: 404 });

      await supabase
        .from("memory_chunks")
        .update({ status: "replaced" })
        .eq("id", id);

      const { data: newChunk, error: insertErr } = await supabase
        .from("memory_chunks")
        .insert({
          user_id: user.id,
          session_id: current.session_id,
          content: newContent,
          summary: null,
          layer: current.layer,
          weight: current.weight,
          status: "active",
          version: current.version + 1,
          parent_id: current.id,
          promote_flagged: current.promote_flagged,
          delete_countdown_start: null,
        })
        .select("*")
        .single();

      if (insertErr)
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      return NextResponse.json(newChunk);
    }

    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
}
