import type { Request, Response } from 'express';
import type {
  CreateConversationInput,
  SendChatMessageInput,
  ToggleAiInput,
} from '@real-estate/shared';
import { requireAuthContext } from '../../middleware/rbac.js';
import { ChatService } from './chat.service.js';

export class ChatController {
  constructor(private readonly service = new ChatService()) {}

  listConversations = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const conversations = await this.service.listConversations(auth);
    res.json({ success: true, data: conversations });
  };

  createConversation = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.createConversation(
      req.body as CreateConversationInput,
      req.auth,
    );
    res.status(201).json({ success: true, data: result });
  };

  getMessages = async (req: Request, res: Response): Promise<void> => {
    const visitorToken =
      typeof req.query.visitor_token === 'string'
        ? req.query.visitor_token
        : undefined;
    const result = await this.service.getMessages(
      String(req.params.id),
      req.auth,
      visitorToken,
    );
    res.json({ success: true, data: result });
  };

  sendMessage = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.sendMessage(
      String(req.params.id),
      req.body as SendChatMessageInput,
      req.auth,
    );
    res.status(201).json({ success: true, data: result });
  };

  toggleAi = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const { ai_enabled } = req.body as ToggleAiInput;
    const updated = await this.service.toggleAi(auth, String(req.params.id), ai_enabled);
    res.json({ success: true, data: updated });
  };
}
