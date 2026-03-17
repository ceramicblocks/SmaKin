export type ChunkLayer = "episodic" | "semantic" | "procedural";
export type ChunkStatus =
  | "active"
  | "pending_delete"
  | "deleted"
  | "promoted"
  | "replaced";
export type MessageRole = "user" | "assistant";

export interface Session {
  id: string;
  user_id: string;
  title: string | null;
  created_at: string;
  closed_at: string | null;
}

export interface Message {
  id: string;
  session_id: string;
  role: MessageRole;
  content: string;
  created_at: string;
}

export interface MemoryChunk {
  id: string;
  user_id: string;
  session_id: string;
  content: string;
  summary: string | null;
  layer: ChunkLayer;
  weight: number;
  status: ChunkStatus;
  version: number;
  parent_id: string | null;
  delete_countdown_start: string | null;
  deleted_at: string | null;
  promote_flagged: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChunkMessageLink {
  id: string;
  chunk_id: string;
  message_id: string;
  relevance_score: number;
}

export interface Database {
  public: {
    Tables: {
      sessions: {
        Row: Session;
        Insert: Omit<Session, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Session>;
      };
      messages: {
        Row: Message;
        Insert: Omit<Message, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Message>;
      };
      memory_chunks: {
        Row: MemoryChunk;
        Insert: Omit<
          MemoryChunk,
          | "id"
          | "created_at"
          | "updated_at"
          | "version"
          | "deleted_at"
          | "promote_flagged"
        > & {
          id?: string;
          created_at?: string;
          updated_at?: string;
          version?: number;
          deleted_at?: string | null;
          promote_flagged?: boolean;
        };
        Update: Partial<MemoryChunk>;
      };
      chunk_message_links: {
        Row: ChunkMessageLink;
        Insert: Omit<ChunkMessageLink, "id"> & { id?: string };
        Update: Partial<ChunkMessageLink>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      chunk_layer: ChunkLayer;
      chunk_status: ChunkStatus;
      message_role: MessageRole;
    };
  };
}
