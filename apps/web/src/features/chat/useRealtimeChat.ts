import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessageDto, ConversationDto } from '@real-estate/shared';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { apiClient } from '@/lib/api';
import { supabase } from '@/lib/supabase';

interface UseRealtimeChatOptions {
  conversationId: string | null;
  visitorToken?: string | null;
  displayName: string;
}

export function useRealtimeChat({
  conversationId,
  visitorToken,
  displayName,
}: UseRealtimeChatOptions) {
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [conversation, setConversation] = useState<ConversationDto | null>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const fetchHistory = useCallback(async () => {
    if (!conversationId) return;
    setLoading(true);
    try {
      const qs = visitorToken ? `?visitor_token=${encodeURIComponent(visitorToken)}` : '';
      const res = await apiClient.get<{
        conversation: ConversationDto;
        messages: ChatMessageDto[];
      }>(`/chat/conversations/${conversationId}/messages${qs}`);
      setConversation(res.data.conversation);
      setMessages(res.data.messages);
    } finally {
      setLoading(false);
    }
  }, [conversationId, visitorToken]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    if (!conversationId) return;

    const channel = supabase.channel(`chat:${conversationId}`, {
      config: {
        presence: { key: displayName || 'guest' },
      },
    });

    channel
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const incoming = payload.new as ChatMessageDto;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
          );
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversations',
          filter: `id=eq.${conversationId}`,
        },
        (payload) => {
          setConversation(payload.new as ConversationDto);
        },
      )
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<{ name: string; typing?: boolean }>();
        const activeTypers = Object.values(state)
          .flat()
          .filter((entry) => entry.typing && entry.name !== displayName)
          .map((entry) => entry.name);
        setTypingUsers(Array.from(new Set(activeTypers)));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ name: displayName, typing: false });
        }
      });

    channelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [conversationId, displayName]);

  const setTyping = useCallback(
    async (typing: boolean) => {
      if (channelRef.current) {
        await channelRef.current.track({ name: displayName, typing });
      }
    },
    [displayName],
  );

  const sendMessage = useCallback(
    async (content: string) => {
      if (!conversationId) return;
      const res = await apiClient.post<{ messages: ChatMessageDto[] }>(
        `/chat/conversations/${conversationId}/messages`,
        {
          content,
          ...(visitorToken ? { visitor_token: visitorToken } : {}),
        },
      );
      // Merge locally in case visitor lacks RLS SELECT on Realtime broadcast
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const next = [...prev];
        for (const msg of res.data.messages) {
          if (!existingIds.has(msg.id)) next.push(msg);
        }
        return next;
      });
    },
    [conversationId, visitorToken],
  );

  return {
    conversation,
    messages,
    typingUsers,
    loading,
    sendMessage,
    setTyping,
    refreshHistory: fetchHistory,
  };
}
