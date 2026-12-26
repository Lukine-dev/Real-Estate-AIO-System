import { useState, type FormEvent } from 'react';
import type { ConversationDto } from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Send, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useRealtimeChat } from '@/features/chat/useRealtimeChat';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { cn, formatDate } from '@/lib/utils';

export function DashboardChatPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const { data: conversations = [] } = useQuery({
    queryKey: ['staff-conversations'],
    queryFn: async () => (await apiClient.get<ConversationDto[]>('/chat/conversations')).data,
  });

  const activeId = selectedId ?? conversations[0]?.id ?? null;

  const { conversation, messages, typingUsers, sendMessage, setTyping } = useRealtimeChat({
    conversationId: activeId,
    displayName: profile?.full_name || 'Staff',
  });

  const toggleAiMutation = useMutation({
    mutationFn: (nextAiEnabled: boolean) =>
      apiClient.patch(`/chat/conversations/${activeId}/ai-toggle`, {
        ai_enabled: nextAiEnabled,
      }),
    onSuccess: async (_res, nextAiEnabled) => {
      await queryClient.invalidateQueries({ queryKey: ['staff-conversations'] });
      toast({
        title: nextAiEnabled ? 'AI assistant resumed' : 'Human takeover active',
        variant: 'info',
      });
    },
  });

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !activeId) return;
    const text = draft.trim();
    setDraft('');
    void setTyping(false);
    await sendMessage(text);
  };

  return (
    <div className="grid h-[calc(100vh-8rem)] gap-4 lg:grid-cols-3">
      <Card className="overflow-y-auto p-3.5">
        <h2 className="px-2 pb-3 font-display text-sm font-bold text-[#111318]">
          Live Conversations
        </h2>
        <div className="space-y-2">
          {conversations.length === 0 && (
            <p className="px-2 text-xs text-[#6B7280]">No conversations yet.</p>
          )}
          {conversations.map((conv) => (
            <button
              key={conv.id}
              type="button"
              onClick={() => setSelectedId(conv.id)}
              className={cn(
                'w-full rounded-2xl border p-3 text-left transition-colors',
                activeId === conv.id
                  ? 'border-[#111318] bg-[#F5EDE4]/60'
                  : 'border-[#ECEEF2] bg-white hover:bg-[#FAFAFB]',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-semibold text-[#111318]">
                  {conv.guest_name || `Tenant ${conv.participant_user_id?.slice(0, 6) ?? ''}`}
                </span>
                <Badge variant={conv.ai_enabled ? 'default' : 'success'}>
                  {conv.ai_enabled ? 'AI Active' : 'Human'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-[#6B7280]">
                {conv.channel.replace('_', ' ')} • {formatDate(conv.last_message_at)}
              </p>
            </button>
          ))}
        </div>
      </Card>

      <Card className="flex flex-col overflow-hidden lg:col-span-2">
        {!activeId ? (
          <div className="flex flex-1 items-center justify-center text-sm text-[#6B7280]">
            Select a conversation to view messages or take over from the AI assistant.
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-[#ECEEF2] px-5 py-3.5">
              <div>
                <p className="text-sm font-semibold text-[#111318]">
                  {conversation?.guest_name || 'Tenant Support Thread'}
                </p>
                <p className="text-xs text-[#6B7280]">
                  {conversation?.ai_enabled
                    ? 'AI assistant responds automatically to incoming messages'
                    : 'Human takeover active — AI replies paused'}
                </p>
              </div>
              <Button
                size="sm"
                variant={conversation?.ai_enabled ? 'outline' : 'default'}
                onClick={() => toggleAiMutation.mutate(!(conversation?.ai_enabled ?? true))}
                disabled={toggleAiMutation.isPending}
              >
                {conversation?.ai_enabled ? (
                  <>
                    <UserCheck className="h-4 w-4" />
                    <span>Take Over (Pause AI)</span>
                  </>
                ) : (
                  <>
                    <Bot className="h-4 w-4" />
                    <span>Re-enable AI</span>
                  </>
                )}
              </Button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8F9FB] p-5">
              {messages.map((msg) => {
                const isStaffOrAi = msg.sender_type === 'staff' || msg.sender_type === 'ai';
                return (
                  <div
                    key={msg.id}
                    className={cn(
                      'flex flex-col gap-1',
                      isStaffOrAi ? 'items-end' : 'items-start',
                    )}
                  >
                    <span className="text-[10px] uppercase text-[#6B7280]">
                      {msg.sender_type}
                    </span>
                    <div
                      className={cn(
                        'max-w-[75%] rounded-2xl px-4 py-2.5 text-sm',
                        msg.sender_type === 'staff'
                          ? 'bg-[#111318] text-white'
                          : msg.sender_type === 'ai'
                            ? 'border border-[#E5D5C3] bg-[#F5EDE4] text-[#111318]'
                            : 'border border-[#E8EAEE] bg-white text-[#111318]',
                      )}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              })}
              {typingUsers.length > 0 && (
                <p className="text-xs italic text-[#6B7280]">
                  {typingUsers.join(', ')} typing...
                </p>
              )}
            </div>

            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-[#ECEEF2] bg-white p-4"
            >
              <Input
                placeholder="Reply as team staff..."
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  void setTyping(e.target.value.length > 0);
                }}
              />
              <Button type="submit" disabled={!draft.trim()}>
                <Send className="h-4 w-4" />
                <span>Send</span>
              </Button>
            </form>
          </>
        )}
      </Card>
    </div>
  );
}
