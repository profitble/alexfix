import { NextRequest } from 'next/server';
import { supabase } from '@/lib/supabase';

interface MCPConversation {
  id: string;
  title: string;
  createdAt: number;
  messages: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
  }>;
}

// Get user identifier (in production, use auth)
function getUserId(req: NextRequest): string {
  // For now, use a default user ID
  // In production, extract from auth token/session
  return 'default-user';
}

const MAX_CONVERSATIONS = 10;

export async function GET(req: NextRequest) {
  try {
    const userId = getUserId(req);
    
    // Fetch conversations from Supabase, ordered by created_at descending
    const { data: conversations, error: convError } = await supabase
      .from('conversations')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(MAX_CONVERSATIONS);

    if (convError) {
      throw convError;
    }

    if (!conversations || conversations.length === 0) {
      return new Response(
        JSON.stringify({ conversations: [] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Fetch messages for all conversations
    const conversationIds = conversations.map(c => c.id);
    const { data: messages, error: msgError } = await supabase
      .from('messages')
      .select('*')
      .in('conversation_id', conversationIds)
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (msgError) {
      throw msgError;
    }

    // Group messages by conversation_id
    const messagesByConversation = new Map<string, Array<{
      id: string;
      role: "user" | "assistant";
      content: string;
    }>>();

    (messages || []).forEach(msg => {
      if (!messagesByConversation.has(msg.conversation_id)) {
        messagesByConversation.set(msg.conversation_id, []);
      }
      messagesByConversation.get(msg.conversation_id)!.push({
        id: msg.id,
        role: msg.role as "user" | "assistant",
        content: msg.content,
      });
    });

    // Build response with conversations and their messages
    const result: MCPConversation[] = conversations.map(conv => ({
      id: conv.id,
      title: conv.title,
      createdAt: new Date(conv.created_at).getTime(),
      messages: messagesByConversation.get(conv.id) || [],
    }));

    return new Response(
      JSON.stringify({ conversations: result }),
      { 
        status: 200, 
        headers: { 
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        } 
      }
    );
  } catch (error) {
    console.error('Failed to fetch conversations:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch conversations' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = getUserId(req);
    const { conversations } = await req.json() as { conversations: MCPConversation[] };

    if (!Array.isArray(conversations)) {
      return new Response(
        JSON.stringify({ error: 'Conversations must be an array' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Sort by createdAt descending and keep only the 10 most recent
    const sorted = conversations
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, MAX_CONVERSATIONS);

    // Get existing conversations for this user
    const { data: existingConvs } = await supabase
      .from('conversations')
      .select('id')
      .eq('user_id', userId);

    const existingIds = new Set((existingConvs || []).map(c => c.id));
    const newIds = new Set(sorted.map(c => c.id));

    // Delete conversations that are no longer in the list
    const idsToDelete = Array.from(existingIds).filter(id => !newIds.has(id));
    if (idsToDelete.length > 0) {
      await supabase
        .from('conversations')
        .delete()
        .eq('user_id', userId)
        .in('id', idsToDelete);
    }

    // Upsert conversations
    const conversationsToUpsert = sorted.map(conv => ({
      id: conv.id,
      title: conv.title,
      created_at: new Date(conv.createdAt).toISOString(),
      updated_at: new Date().toISOString(),
      user_id: userId,
    }));

    const { error: convError } = await supabase
      .from('conversations')
      .upsert(conversationsToUpsert, { onConflict: 'id' });

    if (convError) {
      throw convError;
    }

    // Upsert messages for all conversations
    const messagesToUpsert: Array<{
      id: string;
      conversation_id: string;
      role: string;
      content: string;
      created_at: string;
      user_id: string;
    }> = [];

    sorted.forEach(conv => {
      const convCreatedAt = new Date(conv.createdAt).getTime();
      conv.messages.forEach((msg, index) => {
        // Preserve message order by using conversation creation time + index offset
        // This ensures messages are ordered correctly when retrieved
        const messageTime = new Date(convCreatedAt + index * 1000);
        messagesToUpsert.push({
          id: msg.id,
          conversation_id: conv.id,
          role: msg.role,
          content: msg.content,
          created_at: messageTime.toISOString(),
          user_id: userId,
        });
      });
    });

    if (messagesToUpsert.length > 0) {
      // Delete old messages for conversations we're updating
      const conversationIdsToUpdate = sorted.map(c => c.id);
      await supabase
        .from('messages')
        .delete()
        .eq('user_id', userId)
        .in('conversation_id', conversationIdsToUpdate);

      // Insert new messages
      const { error: msgError } = await supabase
        .from('messages')
        .insert(messagesToUpsert);

      if (msgError) {
        throw msgError;
      }
    }

    return new Response(
      JSON.stringify({ conversations: sorted }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Failed to save conversations:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to save conversations' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const userId = getUserId(req);
    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get('id');

    if (!conversationId) {
      return new Response(
        JSON.stringify({ error: 'Conversation ID is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Delete conversation (messages will be cascade deleted)
    const { error } = await supabase
      .from('conversations')
      .delete()
      .eq('id', conversationId)
      .eq('user_id', userId);

    if (error) {
      throw error;
    }

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Failed to delete conversation:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to delete conversation' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
