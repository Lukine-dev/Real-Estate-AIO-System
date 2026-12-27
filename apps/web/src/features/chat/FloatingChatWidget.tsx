import { useState, type FormEvent } from 'react';
import type { ChatMessageDto, ConversationDto } from '@real-estate/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, MessageSquare, Send, User, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { DURATION_UI, EASE_EDITORIAL } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useRealtimeChat } from './useRealtimeChat';

interface FloatingChatWidgetProps {
  organizationId?: string;
  propertyId?: string;
  propertyTitle?: string;
}

export function FloatingChatWidget({
  organizationId,
  propertyId,
  propertyTitle,
}: FloatingChatWidgetProps) {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [visitorToken, setVisitorToken] = useState<string | null>(null);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveOrgId = organizationId ?? profile?.organization_id;
  const displayName = profile?.full_name || guestName || 'Visitor';

  const { conversation, messages, typingUsers, sendMessage, setTyping } = useRealtimeChat({
    conversationId,
    visitorToken,
    displayName,
  });

  if (!effectiveOrgId) {
    return null;
  }

  const handleStartOrSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setError(null);
    setSending(true);

    try {
      const content = draft.trim();
      setDraft('');
      void setTyping(false);

      if (!conversationId) {
        const res = await apiClient.post<{
          conversation: ConversationDto & { visitor_token?: string };
          messages: ChatMessageDto[];
        }>('/chat/conversations', {
          organization_id: effectiveOrgId,
          property_id: propertyId ?? null,
          channel: profile?.role === 'tenant' ? 'tenant_support' : 'public_inquiry',
          guest_name: profile ? undefined : guestName.trim() || 'Website Visitor',
          guest_email: profile ? undefined : guestEmail.trim() || undefined,
          initial_message: content,
        });

        setConversationId(res.data.conversation.id);
        if (res.data.conversation.visitor_token) {
          setVisitorToken(res.data.conversation.visitor_token);
        }
      } else {
        await sendMessage(content);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      <AnimatePresence mode="wait">
        {!open ? (
          <motion.div
            key="chat-trigger"
            initial={{ opacity: 0, scale: 0.94, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 6 }}
            transition={{ duration: DURATION_UI, ease: EASE_EDITORIAL }}
          >
            <Button
              size="lg"
              className="rounded-full border border-[#C6A255]/50 bg-[#0A0A0A] text-white shadow-[0_12px_32px_rgba(10,10,10,0.22)] hover:bg-[#1A1A1A]"
              onClick={() => setOpen(true)}
            >
              <MessageSquare className="h-4 w-4 text-[#C6A255]" />
              <span>{profile ? 'Support Chat' : 'Ask AI / Agent'}</span>
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="chat-panel"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: DURATION_UI, ease: EASE_EDITORIAL }}
            style={{ transformOrigin: 'bottom right' }}
            className="flex h-[480px] w-[360px] flex-col overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-[0_24px_60px_rgba(17,19,24,0.18)]"
          >
          <div className="flex items-center justify-between border-b border-[#C6A255]/30 bg-[#0A0A0A] px-4 py-3.5 text-white">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Bot className="h-4 w-4 text-[#C6A255]" />
                <span>{propertyTitle ? `Inquiry: ${propertyTitle}` : 'Portfolio Assistant'}</span>
              </div>
              <p className="text-xs text-slate-300">
                {conversation?.ai_enabled === false
                  ? 'Human specialist active'
                  : 'AI-assisted live chat'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8F9FB] p-4">
            {!conversationId && (
              <div className="rounded-2xl border border-[#E8EAEE] bg-white p-3 text-xs text-[#525866]">
                Ask about availability, pricing, lease terms, or schedule a viewing.
              </div>
            )}

            {!profile && !conversationId && (
              <div className="space-y-2">
                <Input
                  placeholder="Your name"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                />
                <Input
                  type="email"
                  placeholder="Email (optional)"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                />
              </div>
            )}

            {messages.map((msg) => {
              const isOwn =
                msg.sender_type === 'tenant' || msg.sender_type === 'public_visitor';
              return (
                <div
                  key={msg.id}
                  className={cn(
                    'flex flex-col gap-1',
                    isOwn ? 'items-end' : 'items-start',
                  )}
                >
                  <div className="flex items-center gap-1 text-[10px] text-[#6B7280]">
                    {msg.sender_type === 'ai' ? (
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                        AI Assistant
                      </Badge>
                    ) : msg.sender_type === 'staff' ? (
                      <Badge variant="success" className="px-1.5 py-0 text-[10px]">
                        Staff
                      </Badge>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3" /> You
                      </span>
                    )}
                  </div>
                  <div
                    className={cn(
                      'max-w-[85%] rounded-2xl px-3.5 py-2 text-sm',
                      isOwn
                        ? 'bg-[#111318] text-white'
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

            {error && <p className="text-xs text-[#DC2626]">{error}</p>}
          </div>

          <form
            onSubmit={handleStartOrSend}
            className="flex items-center gap-2 border-t border-[#ECEEF2] bg-white p-3"
          >
            <Input
              placeholder="Write a message..."
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                void setTyping(e.target.value.length > 0);
              }}
              disabled={sending}
            />
            <Button type="submit" size="icon" disabled={sending || !draft.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
