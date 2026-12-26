import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@real-estate/shared';
import { ForbiddenError, UnauthorizedError } from '../common/errors.js';
import { supabaseAdmin } from '../config/supabase.js';

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

async function resolveAuthContext(token: string) {
  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
  if (userError || !userData.user) {
    throw new UnauthorizedError('Invalid or expired authentication token');
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, email, organization_id, role, is_active')
    .eq('id', userData.user.id)
    .single();

  if (profileError || !profile) {
    throw new UnauthorizedError('User profile not provisioned');
  }

  if (!profile.is_active) {
    throw new ForbiddenError('User account is deactivated');
  }

  return {
    userId: profile.id as string,
    email: profile.email as string,
    organizationId: profile.organization_id as string,
    role: profile.role as UserRole,
    accessToken: token,
  };
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new UnauthorizedError('Missing Bearer token');
    }
    req.auth = await resolveAuthContext(token);
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (token) {
      req.auth = await resolveAuthContext(token);
    }
    next();
  } catch (err) {
    next(err);
  }
}
