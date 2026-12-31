import { Router } from 'express';
import {
  createVendorSchema,
  paginationQuerySchema,
  updateVendorSchema,
  uuidSchema,
  type VendorDto,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { BadRequestError, NotFoundError } from '../../common/errors.js';
import { createSupabaseUserClient, supabaseAdmin } from '../../config/supabase.js';
import { decryptField, encryptField } from '../../lib/crypto.js';
import { authenticate } from '../../middleware/auth.js';
import { requireAuthContext, requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';

function decryptVendor(row: VendorDto): VendorDto {
  return {
    ...row,
    email: decryptField(row.email),
    phone: decryptField(row.phone),
  };
}

export const vendorsRouter = Router();
vendorsRouter.use(authenticate);

vendorsRouter.get(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  validate(paginationQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const { search, page = 1, limit = 50 } = req.query as unknown as {
      search?: string;
      page?: number;
      limit?: number;
    };
    const offset = (Number(page) - 1) * Number(limit);

    let q = client
      .from('vendors')
      .select('*', { count: 'exact' })
      .eq('organization_id', auth.organizationId)
      .order('name', { ascending: true })
      .range(offset, offset + Number(limit) - 1);

    if (search) {
      q = q.or(`name.ilike.%${search}%,specialty.ilike.%${search}%`);
    }

    const { data, error, count } = await q;
    if (error) throw new BadRequestError(error.message);

    res.json({
      success: true,
      data: ((data ?? []) as VendorDto[]).map(decryptVendor),
      meta: { page: Number(page), limit: Number(limit), total: count ?? 0 },
    });
  }),
);

vendorsRouter.post(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  validate(createVendorSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const body = req.body as z.infer<typeof createVendorSchema>;

    const { data, error } = await client
      .from('vendors')
      .insert({
        organization_id: auth.organizationId,
        name: body.name,
        specialty: body.specialty,
        email: body.email !== undefined ? encryptField(body.email) : null,
        phone: body.phone !== undefined ? encryptField(body.phone) : null,
      })
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    res.status(201).json({ success: true, data: decryptVendor(data as VendorDto) });
  }),
);

vendorsRouter.patch(
  '/:id',
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateVendorSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const body = req.body as z.infer<typeof updateVendorSchema>;

    const updatePayload: Record<string, unknown> = {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.specialty !== undefined ? { specialty: body.specialty } : {}),
      ...(body.email !== undefined ? { email: encryptField(body.email) } : {}),
      ...(body.phone !== undefined ? { phone: encryptField(body.phone) } : {}),
    };

    const { data, error } = await client
      .from('vendors')
      .update(updatePayload)
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId)
      .select('*')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Vendor not found');
    res.json({ success: true, data: decryptVendor(data as VendorDto) });
  }),
);

vendorsRouter.delete(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const { error, count } = await supabaseAdmin
      .from('vendors')
      .delete({ count: 'exact' })
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId);

    if (error) throw new BadRequestError(error.message);
    if (!count) throw new NotFoundError('Vendor not found');
    res.json({ success: true, data: { deleted: true } });
  }),
);
