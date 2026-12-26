import type { ChatMessageDto } from '@real-estate/shared';

export interface AiContextBundle {
  organizationName: string;
  currency: string;
  propertySummary?: string | null;
  leaseSummary?: string | null;
}

export interface AiReplyResult {
  content: string;
  model: string;
  provider: string;
}

/**
 * Swappable AI provider interface for property/lease-grounded assistant replies.
 */
export interface AiProvider {
  readonly name: string;
  generateReply(params: {
    history: ChatMessageDto[];
    userMessage: string;
    context: AiContextBundle;
  }): Promise<AiReplyResult>;
}
