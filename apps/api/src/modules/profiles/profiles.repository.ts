import type {
  OrganizationDto,
  TeamListQuery,
  UserProfileDto,
} from '@real-estate/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { BadRequestError, NotFoundError } from '../../common/errors.js';
import { supabaseAdmin } from '../../config/supabase.js';

export class ProfilesRepository {
  async findProfileById(client: SupabaseClient, userId: string): Promise<UserProfileDto> {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Profile not found');
    return data as UserProfileDto;
  }

  async updateSelfProfile(
    client: SupabaseClient,
    userId: string,
    payload: {
      full_name?: string;
      phone?: string | null;
      avatar_url?: string | null;
      notification_preferences?: Record<string, boolean>;
    },
  ): Promise<UserProfileDto> {
    const { data, error } = await client
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select('*')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Profile not found');
    return data as UserProfileDto;
  }

  async findOrganizationById(
    client: SupabaseClient,
    organizationId: string,
  ): Promise<OrganizationDto> {
    const { data, error } = await client
      .from('organizations')
      .select('*')
      .eq('id', organizationId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Organization not found');
    return data as OrganizationDto;
  }

  async updateOrganization(
    client: SupabaseClient,
    organizationId: string,
    payload: Record<string, unknown>,
  ): Promise<OrganizationDto> {
    const { data, error } = await client
      .from('organizations')
      .update(payload)
      .eq('id', organizationId)
      .select('*')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Organization not found');
    return data as OrganizationDto;
  }

  async listTeamProfiles(
    client: SupabaseClient,
    organizationId: string,
    query: TeamListQuery,
  ): Promise<{ items: UserProfileDto[]; total: number }> {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 50);
    const offset = (page - 1) * limit;

    let req = client
      .from('profiles')
      .select('*', { count: 'exact' })
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: true })
      .range(offset, offset + limit - 1);

    if (query.role) req = req.eq('role', query.role);
    if (query.is_active !== undefined) req = req.eq('is_active', query.is_active);
    if (query.search) {
      req = req.or(`full_name.ilike.%${query.search}%,email.ilike.%${query.search}%`);
    }

    const { data, error, count } = await req;
    if (error) throw new BadRequestError(error.message);
    return { items: (data ?? []) as UserProfileDto[], total: count ?? 0 };
  }

  async createInvitedUserAndProfile(params: {
    email: string;
    fullName: string;
    role: UserProfileDto['role'];
    phone: string | null;
    organizationId: string;
  }): Promise<UserProfileDto> {
    const { data: invited, error: inviteError } =
      await supabaseAdmin.auth.admin.inviteUserByEmail(params.email, {
        data: {
          full_name: params.fullName,
          organization_id: params.organizationId,
          role: params.role,
        },
      });

    if (inviteError || !invited.user) {
      throw new BadRequestError(inviteError?.message ?? 'Failed to invite team member');
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .upsert({
        id: invited.user.id,
        organization_id: params.organizationId,
        role: params.role,
        full_name: params.fullName,
        email: params.email,
        phone: params.phone,
        is_active: true,
      })
      .select('*')
      .single();

    if (profileError) throw new BadRequestError(profileError.message);
    return profile as UserProfileDto;
  }

  async updateMemberProfile(
    organizationId: string,
    userId: string,
    payload: Record<string, unknown>,
  ): Promise<UserProfileDto> {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .eq('organization_id', organizationId)
      .select('*')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Team member not found');
    return data as UserProfileDto;
  }
}
