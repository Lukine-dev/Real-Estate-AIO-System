import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { BadRequestError } from '../../common/errors.js';
import {
  assertOrgScopedStoragePath,
  createPrivateSignedReadUrl,
  createPrivateSignedUploadUrl,
} from '../../common/storage.js';
import { createSupabaseUserClient, supabaseAdmin } from '../../config/supabase.js';
import { authenticate } from '../../middleware/auth.js';
import { requireAuthContext, requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';

const signedUrlRequestSchema = z.object({
  bucket: z.enum(['lease-docs', 'maintenance-attachments']),
  path: z.string().min(3).max(400),
  expires_in_seconds: z.coerce.number().int().min(60).max(3600).default(300),
});

const signedUploadSchema = z.object({
  bucket: z.enum(['lease-docs', 'maintenance-attachments']),
  path: z.string().min(3).max(400),
});

const propertyImageUploadSchema = z.object({
  path: z.string().min(3).max(400),
});

export const storageRouter = Router();

storageRouter.use(authenticate);

storageRouter.post(
  '/signed-read-url',
  validate(signedUrlRequestSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const { bucket, path, expires_in_seconds } = req.body as z.infer<
      typeof signedUrlRequestSchema
    >;
    const client = createSupabaseUserClient(auth.accessToken);
    const result = await createPrivateSignedReadUrl(
      bucket,
      path,
      auth.organizationId,
      expires_in_seconds,
      client,
    );
    res.json({ success: true, data: result });
  }),
);

storageRouter.post(
  '/signed-upload-url',
  validate(signedUploadSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const { bucket, path } = req.body as z.infer<typeof signedUploadSchema>;
    const client = createSupabaseUserClient(auth.accessToken);
    const result = await createPrivateSignedUploadUrl(
      bucket,
      path,
      auth.organizationId,
      client,
    );
    res.json({ success: true, data: result });
  }),
);

storageRouter.post(
  '/property-image-upload-url',
  requireRoles('owner', 'manager', 'agent'),
  validate(propertyImageUploadSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const { path } = req.body as z.infer<typeof propertyImageUploadSchema>;
    const scopedPath = assertOrgScopedStoragePath(path, auth.organizationId);

    const { data, error } = await supabaseAdmin.storage
      .from('property-images')
      .createSignedUploadUrl(scopedPath);

    if (error || !data) {
      throw new BadRequestError(error?.message ?? 'Failed to create property image upload URL');
    }

    const { data: pub } = supabaseAdmin.storage
      .from('property-images')
      .getPublicUrl(data.path);

    res.json({
      success: true,
      data: {
        signedUrl: data.signedUrl,
        token: data.token,
        path: data.path,
        publicUrl: pub.publicUrl,
      },
    });
  }),
);
