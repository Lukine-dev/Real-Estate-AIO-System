import { Router } from 'express';
import { uuidSchema } from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { BadRequestError, NotFoundError } from '../../common/errors.js';
import { supabaseAdmin } from '../../config/supabase.js';
import { authenticate } from '../../middleware/auth.js';
import { requireAuthContext } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

export async function createInAppNotification(params: {
  organizationId: string;
  userId?: string | null;
  title: string;
  message: string;
  linkPath?: string | null;
}): Promise<void> {
  await supabaseAdmin.from('notifications').insert({
    organization_id: params.organizationId,
    user_id: params.userId ?? null,
    title: params.title,
    message: params.message,
    link_path: params.linkPath ?? null,
    is_read: false,
  });
}

notificationsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const isStaff = auth.role !== 'tenant';

    let reqQuery = supabaseAdmin
      .from('notifications')
      .select('*')
      .eq('organization_id', auth.organizationId)
      .order('created_at', { ascending: false })
      .limit(40);

    if (isStaff) {
      reqQuery = reqQuery.or(`user_id.eq.${auth.userId},user_id.is.null`);
    } else {
      reqQuery = reqQuery.eq('user_id', auth.userId);
    }

    const { data, error } = await reqQuery;
    if (error) throw new BadRequestError(error.message);

    const items = data ?? [];
    const unreadCount = items.filter((n) => !n.is_read).length;

    res.json({
      success: true,
      data: items,
      meta: { total: items.length, unread: unreadCount },
    });
  }),
);

notificationsRouter.patch(
  '/:id/read',
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .update({ is_read: true })
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId)
      .select('*')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Notification not found');
    res.json({ success: true, data });
  }),
);

notificationsRouter.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    let q = supabaseAdmin
      .from('notifications')
      .update({ is_read: true })
      .eq('organization_id', auth.organizationId)
      .eq('is_read', false);

    if (auth.role === 'tenant') {
      q = q.eq('user_id', auth.userId);
    } else {
      q = q.or(`user_id.eq.${auth.userId},user_id.is.null`);
    }

    const { error } = await q;
    if (error) throw new BadRequestError(error.message);
    res.json({ success: true, data: { updated: true } });
  }),
);
