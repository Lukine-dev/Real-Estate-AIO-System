import { env } from '../config/env.js';

export interface SendMailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface SendMailResult {
  delivered: boolean;
  provider: 'resend' | 'dev-log';
  messageId?: string;
}

/**
 * Replaces {{token}} placeholders safely across automated emails & document templates.
 */
export function renderMergeTokens(
  template: string,
  tokens: Record<string, string | number | null | undefined>,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const val = tokens[key];
    return val !== undefined && val !== null && String(val).trim() !== ''
      ? String(val)
      : `—`;
  });
}

/**
 * Pluggable email sender: dispatches via Resend when RESEND_API_KEY is configured,
 * and logs cleanly in dev/prototype environments without failing local workflows.
 */
export async function sendMail(input: SendMailInput): Promise<SendMailResult> {
  if (!env.RESEND_API_KEY) {
    console.info(
      `[Mailer:dev-log] To: ${input.to} | Subject: ${input.subject}\n${input.text.slice(0, 260)}`,
    );
    return { delivered: true, provider: 'dev-log' };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      console.warn('[Mailer:resend] Upstream error:', response.status, errBody);
      return { delivered: false, provider: 'resend' };
    }

    const json = (await response.json()) as { id?: string };
    return { delivered: true, provider: 'resend', messageId: json.id };
  } catch (err) {
    console.warn('[Mailer:resend] Network exception:', err);
    return { delivered: false, provider: 'resend' };
  }
}
