import type {
  InviteTeamMemberInput,
  OrganizationDto,
  SelfUpdateProfileInput,
  TeamListQuery,
  UpdateOrganizationInput,
  UpdateTeamMemberInput,
  UserProfileDto,
} from '@real-estate/shared';
import { BadRequestError, ForbiddenError } from '../../common/errors.js';
import { createSupabaseUserClient } from '../../config/supabase.js';
import { decryptField, encryptField } from '../../lib/crypto.js';
import type { AuthContext } from '../../types/express.d.ts';
import { ProfilesRepository } from './profiles.repository.js';

export class ProfilesService {
  constructor(private readonly repo = new ProfilesRepository()) {}

  private decryptProfile(profile: UserProfileDto): UserProfileDto {
    return {
      ...profile,
      phone: decryptField(profile.phone),
    };
  }

  private decryptOrganization(org: OrganizationDto): OrganizationDto {
    return {
      ...org,
      contact_phone: decryptField(org.contact_phone),
    };
  }

  async getMe(auth: AuthContext) {
    const client = createSupabaseUserClient(auth.accessToken);
    const [profile, organization] = await Promise.all([
      this.repo.findProfileById(client, auth.userId),
      this.repo.findOrganizationById(client, auth.organizationId),
    ]);
    return {
      profile: this.decryptProfile(profile),
      organization: this.decryptOrganization(organization),
    };
  }

  async updateMe(auth: AuthContext, input: SelfUpdateProfileInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const existing = await this.repo.findProfileById(client, auth.userId);

    const payload: {
      full_name?: string;
      phone?: string | null;
      avatar_url?: string | null;
      notification_preferences?: Record<string, boolean>;
    } = {};

    if (input.full_name !== undefined) payload.full_name = input.full_name;
    if (input.phone !== undefined) payload.phone = encryptField(input.phone);
    if (input.avatar_url !== undefined) payload.avatar_url = input.avatar_url;
    if (input.notification_preferences !== undefined) {
      payload.notification_preferences = {
        ...existing.notification_preferences,
        ...input.notification_preferences,
      };
    }

    const updated = await this.repo.updateSelfProfile(client, auth.userId, payload);
    return this.decryptProfile(updated);
  }

  async getOrganization(auth: AuthContext) {
    const client = createSupabaseUserClient(auth.accessToken);
    const org = await this.repo.findOrganizationById(client, auth.organizationId);
    return this.decryptOrganization(org);
  }

  async updateOrganization(auth: AuthContext, input: UpdateOrganizationInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const existing = await this.repo.findOrganizationById(client, auth.organizationId);

    const payload: Record<string, unknown> = { ...input };
    if (input.contact_phone !== undefined) {
      payload.contact_phone = encryptField(input.contact_phone);
    }
    if (input.settings) {
      payload.settings = {
        billing: {
          ...existing.settings?.billing,
          ...input.settings.billing,
        },
        public_site: {
          ...existing.settings?.public_site,
          ...input.settings.public_site,
        },
      };
    }

    const updated = await this.repo.updateOrganization(
      client,
      auth.organizationId,
      payload,
    );
    return this.decryptOrganization(updated);
  }

  async listTeam(auth: AuthContext, query: TeamListQuery) {
    const client = createSupabaseUserClient(auth.accessToken);
    const result = await this.repo.listTeamProfiles(client, auth.organizationId, query);
    return {
      items: result.items.map((item) => this.decryptProfile(item)),
      total: result.total,
    };
  }

  async inviteTeamMember(auth: AuthContext, input: InviteTeamMemberInput) {
    if (auth.role === 'manager' && input.role === 'owner') {
      throw new ForbiddenError('Only an owner can invite another owner');
    }
    const created = await this.repo.createInvitedUserAndProfile({
      email: input.email,
      fullName: input.full_name,
      role: input.role,
      phone: input.phone ? encryptField(input.phone) : null,
      organizationId: auth.organizationId,
    });
    return this.decryptProfile(created);
  }

  async updateTeamMember(
    auth: AuthContext,
    targetUserId: string,
    input: UpdateTeamMemberInput,
  ) {
    const client = createSupabaseUserClient(auth.accessToken);
    const target = await this.repo.findProfileById(client, targetUserId);

    if (target.organization_id !== auth.organizationId) {
      throw new ForbiddenError('User belongs to another organization');
    }
    if (targetUserId === auth.userId && input.is_active === false) {
      throw new BadRequestError('You cannot deactivate your own account');
    }
    if (auth.role === 'manager') {
      if (target.role === 'owner') {
        throw new ForbiddenError('Managers cannot modify owner accounts');
      }
      if (input.role === 'owner') {
        throw new ForbiddenError('Only an owner can assign the owner role');
      }
    }

    const payload: Record<string, unknown> = { ...input };
    if (input.phone !== undefined) {
      payload.phone = encryptField(input.phone);
    }

    const updated = await this.repo.updateMemberProfile(
      auth.organizationId,
      targetUserId,
      payload,
    );
    return this.decryptProfile(updated);
  }

  async deactivateTeamMember(auth: AuthContext, targetUserId: string) {
    if (targetUserId === auth.userId) {
      throw new BadRequestError('You cannot deactivate your own account');
    }
    return this.updateTeamMember(auth, targetUserId, { is_active: false });
  }
}
