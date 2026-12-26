-- ============================================================================
-- 003_chat_and_ai.sql
-- Real-Time Chat & AI Assistant tables, indexes, RLS policies, and Realtime
-- ============================================================================

CREATE TABLE public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
  participant_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  guest_name TEXT,
  guest_email TEXT,
  visitor_token TEXT,
  channel TEXT NOT NULL DEFAULT 'tenant_support' CHECK (channel IN ('public_inquiry', 'tenant_support')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  ai_enabled BOOLEAN NOT NULL DEFAULT true,
  assigned_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_conversations_org_last_msg ON public.conversations (organization_id, last_message_at DESC);
CREATE INDEX idx_conversations_participant ON public.conversations (participant_user_id);
CREATE INDEX idx_conversations_property ON public.conversations (property_id);

CREATE TRIGGER trg_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('tenant', 'public_visitor', 'staff', 'ai')),
  content TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_chat_messages_conv_created ON public.chat_messages (conversation_id, created_at ASC);
CREATE INDEX idx_chat_messages_org ON public.chat_messages (organization_id);

-- Update parent conversation.last_message_at automatically on new message
CREATE OR REPLACE FUNCTION public.touch_conversation_last_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_at = NEW.created_at
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_chat_messages_touch_conversation
  AFTER INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.touch_conversation_last_message();

-- ----------------------------------------------------------------------------
-- Row-Level Security (RLS)
-- Note: Public visitor chats are created and relayed via apps/api (service_role)
-- with a signed/opaque visitor_token to prevent unauthenticated enumeration.
-- ----------------------------------------------------------------------------
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "conversations_select_participant_or_staff"
  ON public.conversations FOR SELECT
  TO authenticated
  USING (
    participant_user_id = auth.uid()
    OR (
      organization_id = public.current_user_org_id()
      AND public.current_user_role() IN ('owner', 'manager', 'agent')
    )
  );

CREATE POLICY "conversations_insert_tenant_or_staff"
  ON public.conversations FOR INSERT
  TO authenticated
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND (
      participant_user_id = auth.uid()
      OR public.current_user_role() IN ('owner', 'manager', 'agent')
    )
  );

CREATE POLICY "conversations_staff_update"
  ON public.conversations FOR UPDATE
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  )
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

CREATE POLICY "chat_messages_select_participant_or_staff"
  ON public.chat_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = chat_messages.conversation_id
        AND (
          c.participant_user_id = auth.uid()
          OR (
            c.organization_id = public.current_user_org_id()
            AND public.current_user_role() IN ('owner', 'manager', 'agent')
          )
        )
    )
  );

CREATE POLICY "chat_messages_insert_participant_or_staff"
  ON public.chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = chat_messages.conversation_id
        AND c.organization_id = chat_messages.organization_id
        AND (
          (c.participant_user_id = auth.uid() AND sender_type = 'tenant')
          OR (
            c.organization_id = public.current_user_org_id()
            AND public.current_user_role() IN ('owner', 'manager', 'agent')
            AND sender_type = 'staff'
          )
        )
    )
  );

-- ----------------------------------------------------------------------------
-- Enable Supabase Realtime Publication
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'conversations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
  END IF;
END;
$$;
