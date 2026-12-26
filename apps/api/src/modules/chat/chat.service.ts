import type {
  ChatMessageDto,
  CreateConversationInput,
  SendChatMessageInput,
} from '@real-estate/shared';
import { ForbiddenError, UnauthorizedError } from '../../common/errors.js';
import type { AuthContext } from '../../types/express.d.ts';
import type { AiProvider } from './ai-provider.interface.js';
import { ChatRepository, type ConversationRecord } from './chat.repository.js';
import { GeminiAiProvider } from './gemini-ai.provider.js';

export class ChatService {
  constructor(
    private readonly repo = new ChatRepository(),
    private readonly aiProvider: AiProvider = new GeminiAiProvider(),
  ) {}

  listConversations(auth: AuthContext) {
    if (auth.role === 'tenant') {
      return this.repo.listForTenant(auth.organizationId, auth.userId);
    }
    return this.repo.listForStaff(auth.organizationId);
  }

  private assertConversationAccess(
    conversation: ConversationRecord,
    auth?: AuthContext,
    visitorToken?: string,
  ) {
    if (auth) {
      if (conversation.organization_id !== auth.organizationId) {
        throw new ForbiddenError('Conversation belongs to another organization');
      }
      if (
        auth.role === 'tenant' &&
        conversation.participant_user_id !== auth.userId
      ) {
        throw new ForbiddenError('Cannot access another tenant conversation');
      }
      return;
    }

    if (
      conversation.channel === 'public_inquiry' &&
      conversation.visitor_token &&
      visitorToken === conversation.visitor_token
    ) {
      return;
    }

    throw new UnauthorizedError('Valid authentication or visitor_token required');
  }

  async createConversation(input: CreateConversationInput, auth?: AuthContext) {
    const isAuthenticated = Boolean(auth);
    const organizationId = auth ? auth.organizationId : input.organization_id;

    const conversation = await this.repo.createConversation({
      organization_id: organizationId,
      property_id: input.property_id ?? null,
      participant_user_id: isAuthenticated ? auth!.userId : null,
      guest_name: isAuthenticated ? null : (input.guest_name ?? 'Guest'),
      guest_email: isAuthenticated ? null : (input.guest_email ?? null),
      channel: isAuthenticated && auth!.role === 'tenant'
        ? 'tenant_support'
        : input.channel,
    });

    let messages: ChatMessageDto[] = [];
    if (input.initial_message) {
      const result = await this.sendMessage(
        conversation.id,
        {
          content: input.initial_message,
          visitor_token: conversation.visitor_token ?? undefined,
        },
        auth,
      );
      messages = result.messages;
    }

    return {
      conversation: {
        ...conversation,
        // Only return visitor_token to the public creator on creation
        visitor_token: isAuthenticated ? undefined : conversation.visitor_token,
      },
      messages,
    };
  }

  async getMessages(
    conversationId: string,
    auth?: AuthContext,
    visitorToken?: string,
  ) {
    const conversation = await this.repo.findConversationById(conversationId);
    this.assertConversationAccess(conversation, auth, visitorToken);
    const messages = await this.repo.listMessages(conversationId);
    return { conversation, messages };
  }

  async sendMessage(
    conversationId: string,
    input: SendChatMessageInput,
    auth?: AuthContext,
  ) {
    const conversation = await this.repo.findConversationById(conversationId);
    this.assertConversationAccess(conversation, auth, input.visitor_token);

    const senderType: 'tenant' | 'public_visitor' | 'staff' = auth
      ? auth.role === 'tenant'
        ? 'tenant'
        : 'staff'
      : 'public_visitor';

    const userMessage = await this.repo.insertMessage({
      conversation_id: conversation.id,
      organization_id: conversation.organization_id,
      sender_id: auth ? auth.userId : null,
      sender_type: senderType,
      content: input.content,
    });

    const createdMessages: ChatMessageDto[] = [userMessage];

    // Trigger AI assistant reply only when ai_enabled is true and human staff did not send the message
    if (conversation.ai_enabled && senderType !== 'staff') {
      const [history, context] = await Promise.all([
        this.repo.listMessages(conversation.id),
        this.repo.loadAiContext(conversation),
      ]);

      const aiReply = await this.aiProvider.generateReply({
        history: history.filter((m) => m.id !== userMessage.id),
        userMessage: input.content,
        context,
      });

      const aiMessage = await this.repo.insertMessage({
        conversation_id: conversation.id,
        organization_id: conversation.organization_id,
        sender_id: null,
        sender_type: 'ai',
        content: aiReply.content,
        metadata: {
          provider: aiReply.provider,
          model: aiReply.model,
        },
      });
      createdMessages.push(aiMessage);
    }

    return { messages: createdMessages };
  }

  toggleAi(auth: AuthContext, conversationId: string, aiEnabled: boolean) {
    return this.repo.updateAiEnabled(
      conversationId,
      auth.organizationId,
      aiEnabled,
      auth.userId,
    );
  }
}
