import { Router } from 'express';
import {
  createSequenceSchema,
  enrollClientSchema,
  updateEnrollmentSchema,
  updateSequenceSchema,
  uuidSchema,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { BadRequestError, NotFoundError } from '../../common/errors.js';
import { createSupabaseUserClient, supabaseAdmin } from '../../config/supabase.js';
import { authenticate } from '../../middleware/auth.js';
import { requireAuthContext, requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';

export const sequencesRouter = Router();
sequencesRouter.use(authenticate);

sequencesRouter.get(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const { data, error } = await client
      .from('automation_sequences')
      .select('*')
      .eq('organization_id', auth.organizationId)
      .order('created_at', { ascending: false });

    if (error) throw new BadRequestError(error.message);
    res.json({ success: true, data: data ?? [] });
  }),
);

sequencesRouter.post(
  '/',
  requireRoles('owner', 'manager'),
  validate(createSequenceSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const body = req.body as z.infer<typeof createSequenceSchema>;

    const { data, error } = await client
      .from('automation_sequences')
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

sequencesRouter.patch(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateSequenceSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const body = req.body as z.infer<typeof updateSequenceSchema>;

    const { data, error } = await client
      .from('automation_sequences')
      .update(body)
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId)
      .select('*')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Sequence not found');
    res.json({ success: true, data });
  }),
);

sequencesRouter.delete(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const { error, count } = await supabaseAdmin
      .from('automation_sequences')
      .delete({ count: 'exact' })
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId);

    if (error) throw new BadRequestError(error.message);
    if (!count) throw new NotFoundError('Sequence not found');
    res.json({ success: true, data: { deleted: true } });
  }),
);

// Enrollments & Message Logs
sequencesRouter.get(
  '/enrollments',
  requireRoles('owner', 'manager', 'agent'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const { data, error } = await client
      .from('sequence_enrollments')
      .select('*, automation_sequences(id, name), clients(id, full_name, email)')
      .eq('organization_id', auth.organizationId)
      .order('updated_at', { ascending: false })
      .limit(100);

    if (error) throw new BadRequestError(error.message);
    res.json({ success: true, data: data ?? [] });
  }),
);

sequencesRouter.post(
  '/enrollments',
  requireRoles('owner', 'manager', 'agent'),
  validate(enrollClientSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const body = req.body as z.infer<typeof enrollClientSchema>;

    const { data: seq } = await supabaseAdmin
      .from('automation_sequences')
      .select('id, steps')
      .eq('id', body.sequence_id)
      .eq('organization_id', auth.organizationId)
      .maybeSingle();

    if (!seq) throw new NotFoundError('Automation sequence not found');

    const firstDelayHours = Number((seq.steps as Array<{ delay_hours?: number }>)[0]?.delay_hours ?? 0);
    const nextRunAt = new Date(Date.now() + firstDelayHours * 3600 * 1000).toISOString();

    const { data, error } = await supabaseAdmin
      .from('sequence_enrollments')
      .insert({
        organization_id: auth.organizationId,
        sequence_id: body.sequence_id,
        client_id: body.client_id,
        property_id: body.property_id ?? null,
        current_step: 0,
        next_run_at: nextRunAt,
        status: 'active',
      })
      .select('*, automation_sequences(id, name), clients(id, full_name, email)')
      .single();

    if (error) throw new BadRequestError(error.message);
    res.status(201).json({ success: true, data });
  }),
);

sequencesRouter.patch(
  '/enrollments/:id',
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateEnrollmentSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const body = req.body as z.infer<typeof updateEnrollmentSchema>;
    const { data, error } = await supabaseAdmin
      .from('sequence_enrollments')
      .update({ status: body.status })
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId)
      .select('*, automation_sequences(id, name), clients(id, full_name, email)')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Enrollment not found');
    res.json({ success: true, data });
  }),
);

sequencesRouter.get(
  '/messages',
  requireRoles('owner', 'manager', 'agent'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const { data, error } = await client
      .from('message_logs')
      .select('*, clients(id, full_name, email)')
      .eq('organization_id', auth.organizationId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw new BadRequestError(error.message);
    res.json({ success: true, data: data ?? [] });
  }),
);
