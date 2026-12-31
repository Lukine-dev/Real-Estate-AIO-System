import { Router } from 'express';
import {
  createTaskSchema,
  taskListQuerySchema,
  updateTaskSchema,
  upsertDealStageTemplateSchema,
  uuidSchema,
  type TaskListQuery,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { BadRequestError, NotFoundError } from '../../common/errors.js';
import { createSupabaseUserClient, supabaseAdmin } from '../../config/supabase.js';
import { authenticate } from '../../middleware/auth.js';
import { requireAuthContext, requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';

export const tasksRouter = Router();
tasksRouter.use(authenticate);

// Deal Stage Templates
tasksRouter.get(
  '/templates',
  requireRoles('owner', 'manager', 'agent'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const { data, error } = await client
      .from('deal_stage_templates')
      .select('*')
      .eq('organization_id', auth.organizationId)
      .order('trigger_stage', { ascending: true });

    if (error) throw new BadRequestError(error.message);
    res.json({ success: true, data: data ?? [] });
  }),
);

tasksRouter.put(
  '/templates',
  requireRoles('owner', 'manager'),
  validate(upsertDealStageTemplateSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const body = req.body as z.infer<typeof upsertDealStageTemplateSchema>;

    const { data, error } = await supabaseAdmin
      .from('deal_stage_templates')
      .upsert(
        {
          organization_id: auth.organizationId,
          trigger_stage: body.trigger_stage,
          tasks: body.tasks,
        },
        { onConflict: 'organization_id,trigger_stage' },
      )
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    res.json({ success: true, data });
  }),
);

// Transaction Tasks CRUD
tasksRouter.get(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  validate(taskListQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const query = req.query as unknown as TaskListQuery;
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 50);
    const offset = (page - 1) * limit;

    let q = client
      .from('tasks')
      .select('*', { count: 'exact' })
      .eq('organization_id', auth.organizationId)
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (query.status) q = q.eq('status', query.status);
    if (query.linked_type) q = q.eq('linked_type', query.linked_type);
    if (query.linked_id) q = q.eq('linked_id', query.linked_id);
    if (query.assigned_to) q = q.eq('assigned_to', query.assigned_to);
    if (query.search) {
      q = q.or(`title.ilike.%${query.search}%,description.ilike.%${query.search}%`);
    }

    const { data, error, count } = await q;
    if (error) throw new BadRequestError(error.message);

    res.json({
      success: true,
      data: data ?? [],
      meta: { page, limit, total: count ?? 0 },
    });
  }),
);

tasksRouter.post(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  validate(createTaskSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const body = req.body as z.infer<typeof createTaskSchema>;

    const { data, error } = await client
      .from('tasks')
      .insert({
        ...body,
        organization_id: auth.organizationId,
      })
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    res.status(201).json({ success: true, data });
  }),
);

tasksRouter.patch(
  '/:id',
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateTaskSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const body = req.body as z.infer<typeof updateTaskSchema>;

    const { data, error } = await client
      .from('tasks')
      .update(body)
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId)
      .select('*')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Task not found');
    res.json({ success: true, data });
  }),
);

tasksRouter.delete(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const { error, count } = await supabaseAdmin
      .from('tasks')
      .delete({ count: 'exact' })
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId);

    if (error) throw new BadRequestError(error.message);
    if (!count) throw new NotFoundError('Task not found');
    res.json({ success: true, data: { deleted: true } });
  }),
);
