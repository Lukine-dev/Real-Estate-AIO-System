import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '../config/supabase.js';
import { BadRequestError, ForbiddenError } from './errors.js';

export type PrivateBucket = 'lease-docs' | 'maintenance-attachments';
export type PublicBucket = 'org-logos' | 'avatars';

const PRIVATE_BUCKETS: ReadonlySet<string> = new Set(['lease-docs', 'maintenance-attachments']);

/**
 * Validates that a storage object path stays within the caller's organization prefix
 * to prevent cross-tenant path traversal before issuing signed URLs.
 */
export function assertOrgScopedStoragePath(objectPath: string, organizationId: string): string {
  const normalized = objectPath.replace(/^\/+/, '');
  if (!normalized || normalized.includes('..')) {
    throw new BadRequestError('Invalid storage path');
  }
  const [orgPrefix] = normalized.split('/');
  if (orgPrefix !== organizationId) {
    throw new ForbiddenError('Storage path does not belong to your organization');
  }
  return normalized;
}

/**
 * Generates a short-lived signed download URL for private Supabase Storage buckets
 * (`lease-docs` and `maintenance-attachments`).
 */
export async function createPrivateSignedReadUrl(
  bucket: PrivateBucket,
  objectPath: string,
  organizationId: string,
  expiresInSeconds = 300,
  client: SupabaseClient = supabaseAdmin,
): Promise<{ signedUrl: string; expiresIn: number }> {
  if (!PRIVATE_BUCKETS.has(bucket)) {
    throw new BadRequestError(`Unsupported private bucket: ${bucket}`);
  }

  const scopedPath = assertOrgScopedStoragePath(objectPath, organizationId);
  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrl(scopedPath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new BadRequestError(error?.message ?? 'Failed to generate signed URL');
  }

  return { signedUrl: data.signedUrl, expiresIn: expiresInSeconds };
}

/**
 * Generates a short-lived signed upload URL for direct browser-to-Supabase private uploads.
 */
export async function createPrivateSignedUploadUrl(
  bucket: PrivateBucket,
  objectPath: string,
  organizationId: string,
  client: SupabaseClient = supabaseAdmin,
): Promise<{ signedUrl: string; token: string; path: string }> {
  const scopedPath = assertOrgScopedStoragePath(objectPath, organizationId);
  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUploadUrl(scopedPath);

  if (error || !data) {
    throw new BadRequestError(error?.message ?? 'Failed to create signed upload URL');
  }

  return {
    signedUrl: data.signedUrl,
    token: data.token,
    path: data.path,
  };
}
