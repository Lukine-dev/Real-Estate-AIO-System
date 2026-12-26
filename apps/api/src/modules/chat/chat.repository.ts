import { randomUUID } from 'node:crypto';
import type { ChatMessageDto, ConversationDto } from '@real-estate/shared';
import { BadRequestError, NotFoundError } from '../../common/errors.js';
import { supabaseAdmin } from '../../config/supabase.js';
import type { AiContextBundle } from './ai-provider.interface.js';

export interface ConversationRecord extends ConversationDto {
  visitor_token: string | null;
}

export class ChatRepository {
  async listForStaff(organizationId: string): Promise<ConversationDto[]> {
    const { data, error } = await supabaseAdmin
      .from('conversations')
      .select(
        'id, organization_id, property_id, participant_user_id, guest_name, guest_email, channel, status, ai_enabled, assigned_staff_id, last_message_at, created_at, updated_at',
      )
      .eq('organization_id', organizationId)
      .order('last_message_at', { ascending: false });

    if (error) throw new BadRequestError(error.message);
    return (data ?? []) as ConversationDto[];
  }

  async listForTenant(organizationId: string, userId: string): Promise<ConversationDto[]> {
    const { data, error } = await supabaseAdmin
      .from('conversations')
      .select(
        'id, organization_id, property_id, participant_user_id, guest_name, guest_email, channel, status, ai_enabled, assigned_staff_id, last_message_at, created_at, updated_at',
      )
      .eq('organization_id', organizationId)
      .eq('participant_user_id', userId)
      .order('last_message_at', { ascending: false });

    if (error) throw new BadRequestError(error.message);
    return (data ?? []) as ConversationDto[];
  }

  async findConversationById(conversationId: string): Promise<ConversationRecord> {
    const { data, error } = await supabaseAdmin
      .from('conversations')
      .select('*')
      .eq('id', conversationId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Conversation not found');
    return data as ConversationRecord;
  }

  async createConversation(payload: {
    organization_id: string;
    property_id: string | null;
    participant_user_id: string | null;
    guest_name: string | null;
    guest_email: string | null;
    channel: 'public_inquiry' | 'tenant_support';
  }): Promise<ConversationRecord> {
    const visitorToken =
      payload.participant_user_id === null ? randomUUID().replace(/-/g, '') : null;

    const { data, error } = await supabaseAdmin
      .from('conversations')
      .insert({
        ...payload,
        visitor_token: visitorToken,
      })
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    return data as ConversationRecord;
  }

  async listMessages(conversationId: string): Promise<ChatMessageDto[]> {
    const { data, error } = await supabaseAdmin
      .from('chat_messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) throw new BadRequestError(error.message);
    return (data ?? []) as ChatMessageDto[];
  }

  async insertMessage(payload: {
    conversation_id: string;
    organization_id: string;
    sender_id: string | null;
    sender_type: 'tenant' | 'public_visitor' | 'staff' | 'ai';
    content: string;
    metadata?: Record<string, unknown>;
  }): Promise<ChatMessageDto> {
    const { data, error } = await supabaseAdmin
      .from('chat_messages')
      .insert({
        ...payload,
        metadata: payload.metadata ?? {},
      })
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    return data as ChatMessageDto;
  }

  async updateAiEnabled(
    conversationId: string,
    organizationId: string,
    aiEnabled: boolean,
    assignedStaffId?: string,
  ): Promise<ConversationDto> {
    const { data, error } = await supabaseAdmin
      .from('conversations')
      .update({
        ai_enabled: aiEnabled,
        ...(assignedStaffId && !aiEnabled ? { assigned_staff_id: assignedStaffId } : {}),
      })
      .eq('id', conversationId)
      .eq('organization_id', organizationId)
      .select(
        'id, organization_id, property_id, participant_user_id, guest_name, guest_email, channel, status, ai_enabled, assigned_staff_id, last_message_at, created_at, updated_at',
      )
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Conversation not found');
    return data as ConversationDto;
  }

  async loadAiContext(conversation: ConversationRecord): Promise<AiContextBundle> {
    const { data: org } = await supabaseAdmin
      .from('organizations')
      .select('name, currency')
      .eq('id', conversation.organization_id)
      .maybeSingle();

    let propertySummary: string | null = null;
    if (conversation.property_id) {
      const { data: prop } = await supabaseAdmin
        .from('properties')
        .select('title, property_type, listing_type, price, city, address_line1, bedrooms, bathrooms, area_sqft, amenities')
        .eq('id', conversation.property_id)
        .maybeSingle();

      if (prop) {
        propertySummary = [
          `${prop.title} (${prop.property_type}, for ${prop.listing_type})`,
          `Location: ${prop.address_line1}, ${prop.city}`,
          `Price: ${prop.price} ${org?.currency ?? 'USD'}`,
          `Specs: ${prop.bedrooms ?? '-'} bed, ${prop.bathrooms ?? '-'} bath, ${prop.area_sqft ?? '-'} sqft`,
          `Amenities: ${Array.isArray(prop.amenities) ? prop.amenities.join(', ') : 'None listed'}`,
        ].join('\n');
      }
    }

    let leaseSummary: string | null = null;
    if (conversation.participant_user_id) {
      const { data: leases } = await supabaseAdmin
        .from('leases')
        .select('status, start_date, end_date, monthly_rent, properties(title, city)')
        .eq('organization_id', conversation.organization_id)
        .eq('tenant_user_id', conversation.participant_user_id)
        .eq('status', 'active')
        .limit(3);

      if (leases && leases.length > 0) {
        leaseSummary = leases
          .map((lease) => {
            const prop = lease.properties as { title?: string; city?: string } | null;
            return `Active lease at ${prop?.title ?? 'Unit'} (${prop?.city ?? ''}): ${lease.start_date} to ${lease.end_date}, monthly rent ${lease.monthly_rent} ${org?.currency ?? 'USD'}`;
          })
          .join('\n');
      }
    }

    return {
      organizationName: org?.name ?? 'Real Estate Portfolio',
      currency: org?.currency ?? 'USD',
      propertySummary,
      leaseSummary,
    };
  }
}
