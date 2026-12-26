import type { Request, Response } from 'express';
import type {
  InviteTeamMemberInput,
  SelfUpdateProfileInput,
  TeamListQuery,
  UpdateOrganizationInput,
  UpdateTeamMemberInput,
} from '@real-estate/shared';
import { requireAuthContext } from '../../middleware/rbac.js';
import { ProfilesService } from './profiles.service.js';

export class ProfilesController {
  constructor(private readonly service = new ProfilesService()) {}

  getMe = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const data = await this.service.getMe(auth);
    res.json({ success: true, data });
  };

  updateMe = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const profile = await this.service.updateMe(auth, req.body as SelfUpdateProfileInput);
    res.json({ success: true, data: profile });
  };

  getOrganization = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const org = await this.service.getOrganization(auth);
    res.json({ success: true, data: org });
  };

  updateOrganization = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const org = await this.service.updateOrganization(
      auth,
      req.body as UpdateOrganizationInput,
    );
    res.json({ success: true, data: org });
  };

  listTeam = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const query = req.query as unknown as TeamListQuery;
    const result = await this.service.listTeam(auth, query);
    res.json({
      success: true,
      data: result.items,
      meta: {
        page: Number(query.page ?? 1),
        limit: Number(query.limit ?? 50),
        total: result.total,
      },
    });
  };

  inviteTeamMember = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const member = await this.service.inviteTeamMember(
      auth,
      req.body as InviteTeamMemberInput,
    );
    res.status(201).json({ success: true, data: member });
  };

  updateTeamMember = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const member = await this.service.updateTeamMember(
      auth,
      String(req.params.userId),
      req.body as UpdateTeamMemberInput,
    );
    res.json({ success: true, data: member });
  };

  deactivateTeamMember = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const member = await this.service.deactivateTeamMember(auth, String(req.params.userId));
    res.json({ success: true, data: member });
  };
}
