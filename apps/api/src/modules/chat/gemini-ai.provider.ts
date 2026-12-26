import type { ChatMessageDto } from '@real-estate/shared';
import { env } from '../../config/env.js';
import type {
  AiContextBundle,
  AiProvider,
  AiReplyResult,
} from './ai-provider.interface.js';

export class GeminiAiProvider implements AiProvider {
  public readonly name = 'gemini';

  async generateReply(params: {
    history: ChatMessageDto[];
    userMessage: string;
    context: AiContextBundle;
  }): Promise<AiReplyResult> {
    if (!env.GEMINI_API_KEY) {
      return {
        provider: 'gemini-fallback',
        model: 'local-fallback',
        content: this.buildFallbackReply(params.userMessage, params.context),
      };
    }

    const systemInstruction = [
      `You are the AI real estate assistant for "${params.context.organizationName}" (default currency: ${params.context.currency}).`,
      'Answer concisely, accurately, and politely using ONLY the provided property and lease context.',
      'If a request requires human approval, legal advice, or data not present in the context, tell the user a team member can take over the conversation.',
      params.context.propertySummary
        ? `Property Context:\n${params.context.propertySummary}`
        : 'Property Context: General portfolio inquiry.',
      params.context.leaseSummary
        ? `Tenant Lease Context:\n${params.context.leaseSummary}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const contents = [
      ...params.history.slice(-10).map((msg) => ({
        role: msg.sender_type === 'ai' || msg.sender_type === 'staff' ? 'model' : 'user',
        parts: [{ text: msg.content }],
      })),
      {
        role: 'user',
        parts: [{ text: params.userMessage }],
      },
    ];

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      env.GEMINI_MODEL,
    )}:generateContent`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction }],
        },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 512,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      console.warn('[GeminiAiProvider] Upstream error:', response.status, errorText);
      return {
        provider: 'gemini-fallback',
        model: env.GEMINI_MODEL,
        content: this.buildFallbackReply(params.userMessage, params.context),
      };
    }

    const json = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const replyText =
      json.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('')
        .trim() || this.buildFallbackReply(params.userMessage, params.context);

    return {
      provider: this.name,
      model: env.GEMINI_MODEL,
      content: replyText,
    };
  }

  private buildFallbackReply(userMessage: string, context: AiContextBundle): string {
    const contextSnippet = context.propertySummary
      ? `Based on the listing details (${context.propertySummary.split('\n')[0]}), `
      : '';
    return `${contextSnippet}thank you for reaching out to ${context.organizationName}! Your message ("${userMessage.slice(
      0,
      80,
    )}") has been logged, and a property specialist will assist you shortly.`;
  }
}
